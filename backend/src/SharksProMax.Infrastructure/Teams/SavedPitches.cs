using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Teams;

// What we saved, in the same shape as FPL's own answer.
public record SavedPitch(
    IReadOnlyDictionary<int, FplPicksResponse> Teams,
    IPlayerSource Players,
    DateTimeOffset? SavedAt);

// Reads saved pitches. It never asks FPL for anything.
public class SavedPitches
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly AppDbContext _database;

    public SavedPitches(AppDbContext database)
    {
        _database = database;
    }

    public static string WriteMatches(IReadOnlyList<TeamPlayerMatchDto> matches) =>
        JsonSerializer.Serialize(matches, Json);

    // The newest gameweek with a saved pitch, for when FPL is down.
    public async Task<(string Season, int Gameweek)?> GetNewestAsync(
        CancellationToken cancellationToken)
    {
        var newest = await _database.SavedTeams
            .OrderByDescending(team => team.Season)
            .ThenByDescending(team => team.Gameweek)
            .Select(team => new { team.Season, team.Gameweek })
            .FirstOrDefaultAsync(cancellationToken);

        return newest is null ? null : (newest.Season, newest.Gameweek);
    }

    // Null when even one of the teams is not saved. Asking for no teams at all
    // is fine: that is somebody who had no team in that gameweek.
    public async Task<SavedPitch?> FindAsync(
        string season,
        int gameweek,
        IReadOnlyCollection<int> entryIds,
        CancellationToken cancellationToken)
    {
        var teams = await _database.SavedTeams
            .AsNoTracking()
            .Include(team => team.Picks)
            .Include(team => team.Participant)
            .Where(team => team.Season == season
                && team.Gameweek == gameweek
                && entryIds.Contains(team.Participant.FplEntryId))
            .ToListAsync(cancellationToken);

        if (teams.Count != entryIds.Distinct().Count())
        {
            return null;
        }

        var playerIds = teams
            .SelectMany(team => team.Picks)
            .Select(pick => pick.PlayerId)
            .Distinct()
            .ToList();

        var players = await _database.SavedPlayers
            .AsNoTracking()
            .Where(player => player.Season == season
                && player.Gameweek == gameweek
                && playerIds.Contains(player.PlayerId))
            .ToDictionaryAsync(player => player.PlayerId, cancellationToken);

        return new SavedPitch(
            teams.ToDictionary(team => team.Participant.FplEntryId, ToFplShape),
            new SavedPlayerSource(players),
            teams.Count > 0 ? teams.Min(team => team.SavedAt) : null);
    }

    private static FplPicksResponse ToFplShape(SavedTeam team) => new()
    {
        ActiveChip = team.Chip,
        History = new FplPicksHistory { EventTransfersCost = team.TransferCost },
        Picks = team.Picks
            .Select(pick => new FplPick
            {
                PlayerId = pick.PlayerId,
                Position = pick.Position,
                Multiplier = pick.Multiplier,
                IsCaptain = pick.IsCaptain,
                IsViceCaptain = pick.IsViceCaptain
            })
            .ToList(),
        AutomaticSubs = team.Picks
            .Where(pick => pick.CameInForId is not null)
            .Select(pick => new FplAutomaticSub
            {
                InId = pick.PlayerId,
                OutId = pick.CameInForId!.Value
            })
            .ToList()
    };

    private sealed class SavedPlayerSource(Dictionary<int, SavedPlayer> players) : IPlayerSource
    {
        public bool HasAll(List<FplPick> picks) =>
            picks.Count == 15 && picks.All(pick => players.ContainsKey(pick.PlayerId));

        public TeamPlayerDto Map(FplPick pick, int times)
        {
            var player = players.GetValueOrDefault(pick.PlayerId);

            return new TeamPlayerDto
            {
                Id = pick.PlayerId,
                Name = player?.Name ?? "Unknown player",
                Club = player?.Club ?? "",
                ClubCode = player?.ClubCode ?? "",
                Role = player?.Role ?? 0,
                Position = pick.Position,
                IsCaptain = pick.IsCaptain,
                IsViceCaptain = pick.IsViceCaptain,
                Times = times,
                Points = player?.Points ?? 0,
                Matches = player is null
                    ? []
                    : JsonSerializer.Deserialize<List<TeamPlayerMatchDto>>(player.Matches, Json)!
            };
        }
    }
}
