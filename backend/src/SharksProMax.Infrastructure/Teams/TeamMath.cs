using SharksProMax.Application.Scoring;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Teams;

// How the players of a pitch add up. Showing and saving both use this.
public static class TeamMath
{
    private const int FirstBenchPosition = 12;

    // Our two rules: a Triple Captain counts twice, and the bench never counts.
    public static int CountTimes(FplPick pick, string? chip) =>
        chip == SharksScoring.BenchBoost && pick.Position >= FirstBenchPosition
            ? 0
            : Math.Min(pick.Multiplier, 2);

    public static int GetScore(FplPicksResponse team, IPlayerSource players) =>
        team.Picks.Sum(pick => players.Map(pick, 1).Points * CountTimes(pick, team.ActiveChip))
        - (team.History?.EventTransfersCost ?? 0);
}
