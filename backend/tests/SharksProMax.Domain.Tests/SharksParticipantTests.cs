using SharksProMax.Domain.Entities;

namespace SharksProMax.Domain.Tests;

public class SharksParticipantTests
{
    [Theory]
    [InlineData("2026/27", 17, false)] // the week before they joined
    [InlineData("2026/27", 18, true)]  // the week they joined
    [InlineData("2026/27", 38, true)]
    [InlineData("2025/26", 38, false)] // last season
    [InlineData("2027/28", 1, true)]   // next season
    public void Weeks_count_from_the_gameweek_they_joined(
        string season, int gameweek, bool expected)
    {
        var member = new SharksParticipant
        {
            JoinedSeason = "2026/27",
            JoinedGameweek = 18
        };

        Assert.Equal(expected, member.HasJoinedBy(season, gameweek));
    }

    [Fact]
    public void Someone_who_was_never_approved_has_not_joined()
    {
        Assert.False(new SharksParticipant().HasJoinedBy("2026/27", 38));
    }
}
