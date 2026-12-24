using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Persistence;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Infrastructure.Teams;

// Makes our own copy of the teams of a finished gameweek. ResultSaver calls
// this right after it saved the scores, and makes sure only one runs at a time.
public class PitchSaver
{
    private readonly AppDbContext _database;
    private readonly FplApi _fplApi;
    private readonly TimeProvider _clock;
    private readonly ILogger<PitchSaver> _logger;

    public PitchSaver(
        AppDbContext database, FplApi fplApi, TimeProvider clock, ILogger<PitchSaver> logger)
    {
        _database = database;
        _fplApi = fplApi;
        _clock = clock;
        _logger = logger;
    }

    // Saves the teams that are missing. A team that is already saved never
    // changes here, so it is safe to run this again.
    public async Task SaveMissingAsync(
        SeasonInfo season, int gameweek, CancellationToken cancellationToken)
    {
        var savedIds = await _database.SavedTeams
            .Where(team => team.Season == season.Season && team.Gameweek == gameweek)
            .Select(team => team.ParticipantId)
            .ToHashSetAsync(cancellationToken);

        // Someone without a team that gameweek has nothing to save.
        var missing = (await _database.GameweekResults
            .Include(result => result.Participant)
            .Where(result => result.Season == season.Season
                && result.Gameweek == gameweek
                && result.Played)
            .ToListAsync(cancellationToken))
            .Where(result => !savedIds.Contains(result.ParticipantId))
            .ToList();

        if (missing.Count == 0)
        {
            return;
        }

        var (teams, players) = await BuildAsync(season, gameweek, missing, cancellationToken);

        await using var transaction = await SaveLock.BeginAsync(_database, gameweek, cancellationToken);

        // Another copy of the API can have saved it while we asked FPL.
        var ids = teams.Select(team => team.ParticipantId).ToList();

        if (await _database.SavedTeams.AnyAsync(
                team => team.Season == season.Season
                    && team.Gameweek == gameweek
                    && ids.Contains(team.ParticipantId),
                cancellationToken))
        {
            return;
        }

        var known = await _database.SavedPlayers
            .Where(player => player.Season == season.Season && player.Gameweek == gameweek)
            .ToDictionaryAsync(player => player.PlayerId, cancellationToken);

        // FPL corrected a player after we saved him. Mixing old and new numbers
        // would be wrong, so an admin has to save the whole gameweek again.
        if (players.Any(player =>
                known.TryGetValue(player.PlayerId, out var old) && old.Points != player.Points))
        {
            _logger.LogWarning("Gameweek {Gameweek} was corrected by FPL. Its pitches are not saved", gameweek);
            return;
        }

        _database.SavedTeams.AddRange(teams);
        _database.SavedPlayers.AddRange(players.Where(player => !known.ContainsKey(player.PlayerId)));

        // All together, or nothing.
        await _database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    // The teams that belong to these results. A team that does not add up to
    // its saved score is left out: we never save a pitch that does not match.
    public async Task<(List<SavedTeam> Teams, List<SavedPlayer> Players)> BuildAsync(
        SeasonInfo season,
        int gameweek,
        IReadOnlyCollection<GameweekResult> results,
        CancellationToken cancellationToken)
    {
        var bootstrap = await _fplApi.GetBootstrapAsync(cancellationToken);
        var fixtures = await _fplApi.GetFixturesAsync(gameweek, cancellationToken);
        var live = await _fplApi.GetLiveAsync(gameweek, isFinal: true);
        var source = new PlayerFinder(bootstrap, fixtures, live);
        var found = new ConcurrentBag<SavedTeam>();

        // FplHealth lets only 4 of these talk to FPL at once.
        await Parallel.ForEachAsync(results, cancellationToken, async (result, _) =>
        {
            FplPicksResponse team;

            try
            {
                team = await _fplApi.GetPicksAsync(result.Participant.FplEntryId, gameweek, season);
            }
            catch (FplUnavailableException)
            {
                // Left out now, and tried again the next time.
                return;
            }

            if (source.HasAll(team.Picks) && TeamMath.GetScore(team, source) == result.SharksPoints)
            {
                found.Add(ToSavedTeam(season.Season, gameweek, result.ParticipantId, team));
            }
            else
            {
                _logger.LogWarning(
                    "The pitch of entry {EntryId} in gameweek {Gameweek} does not match its score, so it is not saved",
                    result.Participant.FplEntryId, gameweek);
            }
        });

        var players = found
            .SelectMany(team => team.Picks)
            .Select(pick => pick.PlayerId)
            .Distinct()
            .Select(id => ToSavedPlayer(season.Season, gameweek, id, source))
            .ToList();

        return (found.ToList(), players);
    }

    private SavedTeam ToSavedTeam(
        string season, int gameweek, Guid participantId, FplPicksResponse team) => new()
        {
            Id = Guid.NewGuid(),
            Season = season,
            Gameweek = gameweek,
            ParticipantId = participantId,
            Chip = team.ActiveChip,
            TransferCost = team.History?.EventTransfersCost ?? 0,
            SavedAt = _clock.GetUtcNow(),
            Picks = team.Picks
                .Select(pick => new SavedPick
                {
                    Position = pick.Position,
                    PlayerId = pick.PlayerId,
                    IsCaptain = pick.IsCaptain,
                    IsViceCaptain = pick.IsViceCaptain,
                    Multiplier = pick.Multiplier,
                    CameInForId = team.AutomaticSubs
                        .FirstOrDefault(sub => sub.InId == pick.PlayerId)?.OutId
                })
                .ToList()
        };

    private static SavedPlayer ToSavedPlayer(
        string season, int gameweek, int playerId, IPlayerSource source)
    {
        var player = source.Map(new FplPick { PlayerId = playerId }, times: 1);

        return new SavedPlayer
        {
            Season = season,
            Gameweek = gameweek,
            PlayerId = playerId,
            Name = player.Name,
            Club = player.Club,
            ClubCode = player.ClubCode,
            Role = player.Role,
            Points = player.Points,
            Matches = SavedPitches.WriteMatches(player.Matches)
        };
    }
}
