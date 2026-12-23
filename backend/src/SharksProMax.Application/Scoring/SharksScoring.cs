namespace SharksProMax.Application.Scoring;

// One player in a manager's team for one gameweek.
// Position is 1 to 15. Positions 12 to 15 are the bench.
// Multiplier is how many times FPL counted the player: 0, 1, 2 or 3.
// Points is null when we could not find the player's points.
public record PickedPlayer(int Position, int Multiplier, int? Points);

// The result for one manager in one gameweek.
// A null number means "we do not know yet". We never guess it.
public record SharksScore(
    int? FplPoints,
    int? TransferCost,
    int? TripleCaptainExtra,
    int? BenchBoostPoints,
    int? SharksPoints,
    bool IsProvisional);

// All our scoring rules live here. No database and no web calls,
// so it is easy to read and easy to test.
//
// Sharks points = FPL points - transfer cost
//                 - Triple Captain extra - Bench Boost points
public static class SharksScoring
{
    // These are the names FPL uses for the chips.
    public const string TripleCaptain = "3xc";
    public const string BenchBoost = "bboost";

    // Only these two chips change the score, so only these need the picks.
    // Wildcard and Free Hit change nothing.
    public static bool NeedsPicks(string? chip) =>
        chip is TripleCaptain or BenchBoost;

    public static SharksScore Calculate(
        int? fplPoints,
        int? transferCost,
        string? chip,
        IReadOnlyList<PickedPlayer>? picks,
        bool isFinal)
    {
        // No chip means nothing to take off, which is a real 0, not a guess.
        var tripleCaptainExtra =
            chip == TripleCaptain ? GetTripleCaptainExtra(picks) : 0;

        var benchBoostPoints =
            chip == BenchBoost ? GetBenchPoints(picks) : 0;

        // In C#, if any of these is null the answer is null too.
        // That is what we want: no score until we know every part.
        var sharksPoints =
            fplPoints - transferCost - tripleCaptainExtra - benchBoostPoints;

        return new SharksScore(
            fplPoints,
            transferCost,
            tripleCaptainExtra,
            benchBoostPoints,
            sharksPoints,
            IsProvisional: !isFinal || sharksPoints is null);
    }

    // Season points = all weekly Sharks points added together.
    // If one week is unknown, the season total is unknown.
    public static int? GetSeasonTotal(IEnumerable<SharksScore> weeks)
    {
        int? total = 0;

        foreach (var week in weeks)
        {
            total += week.SharksPoints;
        }

        return total;
    }

    // Equal points share a rank, and the next rank is skipped: 1, 1, 3.
    // The rank is 1 plus the number of people with more points.
    // Someone without a score yet has no rank.
    public static int? GetRank(int? points, IEnumerable<int?> everyonesPoints) =>
        points is null
            ? null
            : 1 + everyonesPoints.Count(other => other > points);

    // Triple Captain counts a player 3 times. We want 2 times,
    // so we take the player's points off once.
    // We look for the multiplier of 3 instead of the captain's name,
    // because the vice-captain takes over when the captain does not play.
    private static int? GetTripleCaptainExtra(IReadOnlyList<PickedPlayer>? picks)
    {
        var tripled = picks?.Where(player => player.Multiplier == 3).ToList();

        // Exactly one player should be tripled. Anything else means the data
        // is incomplete, so we say "unknown".
        return tripled is { Count: 1 } ? tripled[0].Points : null;
    }

    private static int? GetBenchPoints(IReadOnlyList<PickedPlayer>? picks)
    {
        var bench = picks?
            .Where(player => player.Position is >= 12 and <= 15)
            .ToList();

        // We need all 4 bench players, each with known points.
        if (bench is not { Count: 4 } || bench.Any(player => player.Points is null))
        {
            return null;
        }

        return bench.Sum(player => player.Points);
    }
}
