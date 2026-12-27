using SharksProMax.Application.Scoring;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Results;

// One member in one gameweek. The score comes from our database if we saved it,
// or from FPL if we did not. Every leaderboard is made from these.
public record MemberWeek(
    SharksParticipant Member,
    int Gameweek,
    SharksScore Score,
    string? Chip,
    string? CaptainName,
    string? Note,
    bool CountsAsZero,
    DateTimeOffset? UpdatedAt)
{
    private static readonly SharksScore Zero = new(0, 0, 0, 0, 0, IsProvisional: false);

    public static MemberWeek NotJoinedYet(SharksParticipant member, int gameweek) =>
        new(member, gameweek, Zero, null, null,
            $"Joined in gameweek {member.JoinedGameweek}. This week counts as 0.",
            CountsAsZero: true, null);

    // They started fresh later. The score stays true, but it does not count in
    // the season any more.
    public static MemberWeek BeforeNewStart(SharksParticipant member, GameweekResult saved) =>
        From(member, saved) with
        {
            Note = $"From before the new start in gameweek {member.JoinedGameweek}. It counts as 0 in the season.",
            CountsAsZero = true
        };

    // In a finished month, a gameweek that did not count for this team.
    public static MemberWeek NotCounted(SharksParticipant member, int gameweek) =>
        new(member, gameweek, Zero, null, null, null, CountsAsZero: true, null);

    public static MemberWeek NoTeamYet(
        SharksParticipant member, int gameweek, DateTimeOffset? updatedAt) =>
        new(member, gameweek, Zero, null, null,
            "No FPL team yet. This week counts as 0.",
            CountsAsZero: true, updatedAt);

    public static MemberWeek Unknown(SharksParticipant member, int gameweek) =>
        new(member, gameweek,
            new SharksScore(null, null, null, null, null, IsProvisional: true),
            null, null, null, CountsAsZero: false, null);

    public static MemberWeek From(SharksParticipant member, GameweekResult saved) =>
        saved.Played
            ? new(member, saved.Gameweek,
                new SharksScore(
                    saved.FplPoints,
                    saved.TransferCost,
                    saved.TripleCaptainExtra,
                    saved.BenchBoostPoints,
                    saved.SharksPoints,
                    IsProvisional: false),
                saved.ChipUsed, saved.CaptainName, null,
                CountsAsZero: false, saved.SavedAt)
            : NoTeamYet(member, saved.Gameweek, saved.SavedAt);
}
