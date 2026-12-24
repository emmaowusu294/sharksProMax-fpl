using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Results;

// A player or a team that has other points at FPL now than in our saved copy.
public record CorrectionLine(string Name, int Saved, int Now);

public record Correction(int GameweekId, IReadOnlyList<CorrectionLine> Lines);

// FPL sometimes corrects a gameweek after it was final. We never change saved
// scores by ourselves, because that can change a winner. We only tell the admin.
public class CorrectionFinder
{
    // One look at FPL costs about 50 calls, so everybody shares it for an hour.
    private static readonly TimeSpan KeepFor = TimeSpan.FromHours(1);
    private const string Key = "fpl-corrections";

    private readonly AppDbContext _database;
    private readonly FplApi _fplApi;
    private readonly FplScoreReader _reader;
    private readonly IMemoryCache _cache;

    public CorrectionFinder(
        AppDbContext database, FplApi fplApi, FplScoreReader reader, IMemoryCache cache)
    {
        _database = database;
        _fplApi = fplApi;
        _reader = reader;
        _cache = cache;
    }

    public void Forget() => _cache.Remove(Key);

    public async Task<IReadOnlyList<Correction>> FindAsync(CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(Key, out IReadOnlyList<Correction>? kept) && kept is not null)
        {
            return kept;
        }

        var season = await _reader.GetSeasonAsync(cancellationToken);
        var lines = new ConcurrentBag<(int Gameweek, CorrectionLine Line)>();

        var players = await _database.SavedPlayers
            .Where(player => player.Season == season.Season)
            .Select(player => new { player.Gameweek, player.PlayerId, player.Name, player.Points })
            .ToListAsync(cancellationToken);

        // FPL removes a gameweek from its list of final ones while it works on it.
        var gameweeks = players
            .Where(player => season.FinalGameweeks.Contains(player.Gameweek))
            .GroupBy(player => player.Gameweek);

        await Parallel.ForEachAsync(gameweeks, cancellationToken, async (saved, _) =>
        {
            var now = FplScoreReader.GetPoints(await _fplApi.GetFreshLiveAsync(saved.Key));

            foreach (var player in saved)
            {
                if (now.TryGetValue(player.PlayerId, out var points) && points != player.Points)
                {
                    lines.Add((saved.Key, new CorrectionLine(player.Name, player.Points, points)));
                }
            }
        });

        // The points and the transfer costs of the teams, for all gameweeks at once.
        var results = await _database.GameweekResults
            .Where(result => result.Season == season.Season && result.Played)
            .Select(result => new
            {
                result.Gameweek,
                result.Participant.FplEntryId,
                result.Participant.TeamName,
                Points = result.FplPoints - result.TransferCost
            })
            .ToListAsync(cancellationToken);

        await Parallel.ForEachAsync(results.GroupBy(result => result.FplEntryId), cancellationToken, async (team, _) =>
        {
            FplManagerHistoryResponse history;

            try
            {
                history = await _fplApi.GetHistoryAsync(team.Key, season.LastFinalGameweek);
            }
            catch (FplUnavailableException exception) when (FplApi.IsNotFound(exception.InnerException))
            {
                // This team deleted its FPL account. The others still count.
                return;
            }

            var now = history.Current.ToDictionary(
                week => week.Event, week => week.Points - week.EventTransfersCost);

            foreach (var week in team)
            {
                if (season.FinalGameweeks.Contains(week.Gameweek)
                    && now.TryGetValue(week.Gameweek, out var points)
                    && points != week.Points)
                {
                    lines.Add((week.Gameweek, new CorrectionLine(week.TeamName, week.Points, points)));
                }
            }
        });

        IReadOnlyList<Correction> answer = lines
            .GroupBy(item => item.Gameweek)
            .OrderByDescending(group => group.Key)
            .Select(group => new Correction(
                group.Key,
                group.Select(item => item.Line).OrderBy(line => line.Name).ToList()))
            .ToList();

        return _cache.Set(Key, answer, KeepFor);
    }
}
