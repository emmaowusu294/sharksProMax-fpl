using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Stories;

// Everything we saved about this season, in one answer for the season stories.
// We put it together once for each new saved gameweek and then remember it, so
// visitors cost no extra work. It only reads. It never changes the database.
public class SeasonMemory
{
    public const string VersionKey = "season-memory-version";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly TimeSpan OneMinute = TimeSpan.FromMinutes(1);

    private readonly AppDbContext _database;
    private readonly FplApi _fplApi;
    private readonly FplScoreReader _reader;
    private readonly FplCache _cache;
    private readonly SeasonStorySettings _settings;
    private readonly ILogger<SeasonMemory> _logger;

    public SeasonMemory(
        AppDbContext database,
        FplApi fplApi,
        FplScoreReader reader,
        FplCache cache,
        SeasonStorySettings settings,
        ILogger<SeasonMemory> logger)
    {
        _database = database;
        _fplApi = fplApi;
        _reader = reader;
        _cache = cache;
        _settings = settings;
        _logger = logger;
    }

    private sealed record Newest(SeasonMemoryVersionDto? Version);

    // Null when the stories are switched off, or when nothing is saved yet.
    public async Task<SeasonMemoryVersionDto?> GetVersionAsync()
    {
        if (!_settings.IsOn)
        {
            return null;
        }

        // No cancellation: the others may be waiting for the same answer.
        return (await _cache.GetAsync(
            VersionKey, FindVersionAsync, _ => OneMinute)).Version;
    }

    public async Task<SeasonMemoryDto?> GetAsync()
    {
        if (await GetVersionAsync() is not { } version)
        {
            return null;
        }

        return await _cache.GetAsync(
            $"season-memory-{version.Version}",
            () => BuildAsync(version),
            // Something from FPL is missing, so try again soon.
            memory => memory.Chips.Count == 0 ? TimeSpan.FromMinutes(5) : TimeSpan.FromDays(7));
    }

    private async Task<Newest> FindVersionAsync()
    {
        var newest = await _database.SavedTeams
            .GroupBy(team => team.Season)
            .Select(group => new
            {
                Season = group.Key,
                Gameweek = group.Max(team => team.Gameweek),
                Count = group.Count(),
                SavedAt = group.Max(team => team.SavedAt)
            })
            .OrderByDescending(group => group.Season)
            .FirstOrDefaultAsync();

        // In the summer the last season stays in the database. Those stories are over.
        var season = await _reader.TryGetSeasonAsync(CancellationToken.None);

        if (newest is null || (season is not null && season.Season != newest.Season))
        {
            return new Newest(null);
        }

        return new Newest(new SeasonMemoryVersionDto
        {
            Season = newest.Season,
            GameweekId = newest.Gameweek,
            Version = $"{newest.Gameweek}-{newest.Count}-{newest.SavedAt.ToUnixTimeSeconds()}"
        });
    }

    private async Task<SeasonMemoryDto> BuildAsync(SeasonMemoryVersionDto version)
    {
        var teams = await _database.SavedTeams
            .AsNoTracking()
            .Where(team => team.Season == version.Season)
            .Select(team => new
            {
                team.Gameweek,
                team.Participant.FplEntryId,
                team.Chip,
                Picks = team.Picks.OrderBy(pick => pick.Position).ToList()
            })
            .ToListAsync();

        var players = await _database.SavedPlayers
            .AsNoTracking()
            .Where(player => player.Season == version.Season)
            .ToListAsync();

        var newest = players.Where(player => player.Gameweek == version.GameweekId);
        var (chips, ignored) = await AskFplAsync(
            version.GameweekId, newest.Select(player => player.PlayerId).ToHashSet());

        return new SeasonMemoryDto
        {
            Season = version.Season,
            Version = version.Version,
            Chips = chips,
            Ignored = ignored,
            Weeks = teams
                .GroupBy(team => team.Gameweek)
                .OrderBy(week => week.Key)
                .Select(week => new MemoryWeekDto
                {
                    GameweekId = week.Key,
                    Players = players
                        .Where(player => player.Gameweek == week.Key)
                        .OrderBy(player => player.PlayerId)
                        .Select(player => MapPlayer(
                            player.PlayerId, player.Name, player.Club, player.Role, player.Points,
                            JsonSerializer.Deserialize<List<TeamPlayerMatchDto>>(player.Matches, Json)!))
                        .ToList(),
                    Teams = week
                        .OrderBy(team => team.FplEntryId)
                        .Select(team => new MemoryTeamDto
                        {
                            EntryId = team.FplEntryId,
                            Chip = team.Chip,
                            Picks = team.Picks
                                .Select(pick => new[]
                                {
                                    pick.PlayerId, pick.Position, pick.Multiplier,
                                    pick.IsCaptain ? 1 : pick.IsViceCaptain ? 2 : 0,
                                    pick.CameInForId ?? 0
                                })
                                .ToList()
                        })
                        .ToList()
                })
                .ToList()
        };
    }

    private static MemoryPlayerDto MapPlayer(
        int id, string name, string club, int role, int points, List<TeamPlayerMatchDto> matches) => new()
        {
            Id = id,
            Name = name,
            Club = club,
            Role = role,
            Points = points,
            Stats = matches
                .SelectMany(match => match.Reasons)
                .GroupBy(reason => reason.Name)
                .ToDictionary(group => group.Key, group => group.Sum(reason => reason.Count)),
            Matches = matches
                .Select(match => new MemoryMatchDto(
                    match.Home, match.Away, match.KickoffTime, match.Reasons.Sum(reason => reason.Points)))
                .ToList()
        };

    // Two small facts that are not in our database. Both come out of the shared
    // FPL cache, and without them there are only a few stories less.
    private async Task<(List<ChipWindowDto>, MemoryPlayerDto?)> AskFplAsync(int gameweek, HashSet<int> owned)
    {
        try
        {
            var bootstrap = await _fplApi.GetBootstrapAsync();
            var chips = bootstrap.Chips
                .Select(chip => new ChipWindowDto(chip.Name, chip.FirstGameweek, chip.LastGameweek))
                .ToList();

            var live = await _fplApi.GetLiveAsync(gameweek, isFinal: true);
            var best = live.Players
                .Where(player => !owned.Contains(player.Id))
                .OrderByDescending(player => player.Stats.TotalPoints)
                .FirstOrDefault();
            var player = bootstrap.Elements.FirstOrDefault(item => item.Id == best?.Id);
            var club = bootstrap.Teams.FirstOrDefault(item => item.Id == player?.Team);

            return (chips, player is null || club is null
                ? null
                : new MemoryPlayerDto
                {
                    Id = player.Id,
                    Name = player.WebName,
                    Club = club.Name,
                    Role = player.Role,
                    Points = best!.Stats.TotalPoints
                });
        }
        catch (FplUnavailableException exception)
        {
            _logger.LogWarning(exception, "FPL is down, so a few season stories are left out");
            return ([], null);
        }
    }
}
