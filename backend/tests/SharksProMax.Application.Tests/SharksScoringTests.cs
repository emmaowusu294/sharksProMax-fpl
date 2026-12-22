using SharksProMax.Application.Scoring;

namespace SharksProMax.Application.Tests;

// Each test uses small made-up numbers, so you can check them in your head.
public class SharksScoringTests
{
    // 15 players. The captain is number 1 with 12 points and counts twice.
    // The bench (12 to 15) has 1 + 2 + 3 + 4 = 10 points.
    private static List<PickedPlayer> Team(int tripledPosition = 0, bool benchPlays = false) =>
        Enumerable.Range(1, 15)
            .Select(position => new PickedPlayer(
                position,
                Multiplier: position == tripledPosition ? 3
                    : position >= 12 ? (benchPlays ? 1 : 0)
                    : position == 1 && tripledPosition == 0 ? 2
                    : 1,
                Points: position switch
                {
                    1 => 12,
                    2 => 7,
                    >= 12 => position - 11,
                    _ => 2
                }))
            .ToList();

    private static SharksScore Score(
        int points,
        int cost = 0,
        string? chip = null,
        List<PickedPlayer>? picks = null,
        bool isFinal = true) =>
        SharksScoring.Calculate(points, cost, chip, picks, isFinal);

    [Fact]
    public void Rolled_over_free_transfers_cost_nothing()
    {
        // The manager made 3 transfers, but FPL says the cost was 0.
        Assert.Equal(60, Score(60, cost: 0).SharksPoints);
    }

    [Fact]
    public void Paid_transfers_take_points_off()
    {
        Assert.Equal(52, Score(60, cost: 8).SharksPoints);
    }

    [Fact]
    public void Triple_captain_takes_the_captains_points_off_once()
    {
        var score = Score(92, chip: "3xc", picks: Team(tripledPosition: 1));

        Assert.Equal(12, score.TripleCaptainExtra);
        Assert.Equal(80, score.SharksPoints);
    }

    [Fact]
    public void Triple_captain_uses_the_vice_captain_if_they_took_over()
    {
        // Player 2 is the vice-captain with 7 points and has the multiplier of 3.
        var score = Score(70, chip: "3xc", picks: Team(tripledPosition: 2));

        Assert.Equal(7, score.TripleCaptainExtra);
        Assert.Equal(63, score.SharksPoints);
    }

    [Fact]
    public void Triple_captain_with_negative_points_gives_points_back()
    {
        // A captain on -1 counted as -3. With 2x it is -2, so the score goes up by 1.
        var picks = new List<PickedPlayer> { new(1, 3, -1) };

        Assert.Equal(31, Score(30, chip: "3xc", picks: picks).SharksPoints);
    }

    [Fact]
    public void Bench_boost_takes_the_four_bench_players_off()
    {
        var score = Score(80, chip: "bboost", picks: Team(benchPlays: true));

        Assert.Equal(10, score.BenchBoostPoints);
        Assert.Equal(70, score.SharksPoints);
    }

    [Theory]
    [InlineData("wildcard")]
    [InlineData("freehit")]
    public void Wildcard_and_free_hit_change_nothing(string chip)
    {
        Assert.False(SharksScoring.NeedsPicks(chip));
        Assert.Equal(66, Score(66, chip: chip).SharksPoints);
    }

    [Fact]
    public void Triple_captain_and_paid_transfer_together()
    {
        // The example from our rules: 92 - 12 - 4 = 76.
        var score = Score(92, cost: 4, chip: "3xc", picks: Team(tripledPosition: 1));

        Assert.Equal(76, score.SharksPoints);
    }

    [Fact]
    public void Ties_share_a_rank_and_the_next_rank_is_skipped()
    {
        int?[] points = [80, 80, 70, null];

        var ranks = points.Select(p => SharksScoring.GetRank(p, points));

        Assert.Equal([1, 1, 3, null], ranks);
    }

    [Fact]
    public void Season_total_adds_the_sharks_points_of_every_week()
    {
        SharksScore[] weeks =
        [
            Score(60),
            Score(60, cost: 4),
            Score(92, chip: "3xc", picks: Team(tripledPosition: 1))
        ];

        Assert.Equal(60 + 56 + 80, SharksScoring.GetSeasonTotal(weeks));
    }

    [Fact]
    public void Season_total_is_unknown_if_one_week_is_unknown()
    {
        SharksScore[] weeks = [Score(60), Score(92, chip: "3xc", picks: null)];

        Assert.Null(SharksScoring.GetSeasonTotal(weeks));
    }

    [Fact]
    public void Score_is_provisional_until_fpl_says_final()
    {
        Assert.True(Score(60, isFinal: false).IsProvisional);
        Assert.False(Score(60, isFinal: true).IsProvisional);
    }

    [Fact]
    public void Missing_picks_mean_unknown_and_never_a_guess()
    {
        var score = Score(92, chip: "3xc", picks: null);

        Assert.Equal(92, score.FplPoints);
        Assert.Null(score.TripleCaptainExtra);
        Assert.Null(score.SharksPoints);
        Assert.True(score.IsProvisional);
    }

    [Fact]
    public void Missing_points_for_one_bench_player_mean_unknown()
    {
        var picks = Team(benchPlays: true);
        picks[13] = picks[13] with { Points = null };

        Assert.Null(Score(80, chip: "bboost", picks: picks).SharksPoints);
    }
}
