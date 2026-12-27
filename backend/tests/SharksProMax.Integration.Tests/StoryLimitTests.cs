using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Notifications;

namespace SharksProMax.Integration.Tests;

// The limits for stories, and the lock on a message. No database is needed.
public class StoryLimitTests
{
    private static readonly DateTimeOffset Noon = new(2026, 9, 5, 12, 0, 0, TimeSpan.Zero);
    private static readonly StoryDay Match = new(StoryMoment.Live, true, 5);

    private static List<StoryOffer> Offers(params string[] types) =>
        [.. types.Select((type, index) => new StoryOffer($"5:{type}:1", type, type, "", 95 - index))];

    private static PushSent Sent(string kind, double minutesAgo) =>
        new() { Message = $"{kind}{minutesAgo}", Kind = kind, SentAt = Noon.AddMinutes(-minutesAgo) };

    private static List<string> Choose(StoryDay day, string choice, List<StoryOffer> offers, params PushSent[] sent) =>
        [.. StoryLimits.Choose(offers, offer => offer.Id, choice, sent, day, Noon).Select(offer => offer.Type)];

    [Fact]
    public void Two_big_things_at_once_are_one_message() =>
        Assert.Equal(["a", "b"], Choose(Match, StoryChoice.All, Offers("a", "b", "c")));

    [Fact]
    public void Forty_five_minutes_apart_and_never_the_same_type()
    {
        Assert.Empty(Choose(Match, StoryChoice.All, Offers("b"), Sent("story:a", 40)));
        // The checks are never exactly 45 minutes apart.
        Assert.Equal(["b"], Choose(Match, StoryChoice.All, Offers("b"), Sent("story:a", 44.9)));
        Assert.Equal(["b"], Choose(Match, StoryChoice.All, Offers("a", "b"), Sent("story:a", 45)));
        // Yesterday does not count.
        Assert.Equal(["a"], Choose(Match, StoryChoice.All, Offers("a"), Sent("story:a", 60 * 20)));
    }

    [Fact]
    public void News_about_me_waits_only_fifteen_minutes()
    {
        List<StoryOffer> both = [new("5:mine:1", "mine", "", "", 80, Mine: true), new("5:other:1", "other", "", "", 95)];
        Assert.Empty(Choose(Match, StoryChoice.All, both, Sent("story:a", 10)));
        Assert.Equal(["mine"], Choose(Match, StoryChoice.All, both, Sent("story:a", 14.9)));
        Assert.Equal(["mine", "other"], Choose(Match, StoryChoice.All, both, Sent("story:a", 45)));
        // It counts like all others.
        Assert.Empty(Choose(Match, StoryChoice.All, both, [.. Enumerable.Range(1, 5).Select(i => Sent($"story:{i}", i * 60))]));
    }

    [Fact]
    public void Each_rival_once_and_all_new_ones_in_one_message()
    {
        List<StoryOffer> rivals = [.. new[] { "2", "3" }.Select(id =>
            new StoryOffer($"5:my-passed:2026-09-05-{id}", "my-passed", "", "", 88, true, $"Team {id}"))];
        Assert.Equal(["my-passed", "my-passed"], Choose(Match, StoryChoice.All, rivals));

        // Team 2 was in an earlier message, and team 3 is new.
        var sent = new PushSent { Message = rivals[0].Id, Kind = "story:my-passed", SentAt = Noon.AddMinutes(-20) };
        Assert.Equal("Team 3", Assert.Single(StoryLimits.Choose(rivals, offer => offer.Id, StoryChoice.All, [sent], Match, Noon)).Rival);
    }

    [Fact]
    public void A_new_leader_and_the_old_one_falling_are_one_event()
    {
        Assert.Equal(["lead-change", "b"], Choose(Match, StoryChoice.All, Offers("lead-change", "fallen-leader", "b")));
        Assert.Empty(Choose(Match, StoryChoice.All, Offers("fallen-leader"), Sent("story:lead-change", 120)));
    }

    [Fact]
    public void An_older_gameweek_is_old_news()
    {
        var day = new StoryDay(StoryMoment.Slot, false, 2, Noon, Gameweek: 6);
        Assert.Empty(Choose(day, StoryChoice.All, Offers("a")));
        Assert.Equal(["a"], Choose(day with { Gameweek = 5 }, StoryChoice.All, Offers("a")));
    }

    [Fact]
    public void Five_on_a_match_day_and_one_after_the_last_match()
    {
        PushSent[] five = [.. Enumerable.Range(1, 5).Select(i => Sent($"story:{i}", i * 60))];
        Assert.Empty(Choose(Match, StoryChoice.All, Offers("a"), five));
        Assert.Equal(["a"], Choose(Match with { Moment = StoryMoment.Wrap }, StoryChoice.All, Offers("a", "b"), five));
        Assert.Empty(Choose(Match with { Moment = StoryMoment.Wrap }, StoryChoice.All, Offers("b"), Sent("wrap:a", 60)));
    }

    [Fact]
    public void Three_on_a_deadline_day_and_one_for_each_time()
    {
        var day = new StoryDay(StoryMoment.Slot, false, 3, Noon);
        Assert.Equal(["a"], Choose(day, StoryChoice.All, Offers("a", "b"), Sent("story:x", 180)));
        Assert.Empty(Choose(day, StoryChoice.All, Offers("a"), Sent("story:x", 0)));
        Assert.Empty(Choose(day, StoryChoice.All, Offers("a"), Sent("story:x", 180), Sent("story:y", 240), Sent("story:z", 120)));
    }

    [Fact]
    public void Just_the_best_is_one_a_day_and_off_is_none()
    {
        // On a match day only after the last match, on other days at the first quiet time.
        var wrap = Match with { Moment = StoryMoment.Wrap };
        var quiet = new StoryDay(StoryMoment.Slot, false, 2, Noon);
        Assert.Equal(["a"], Choose(wrap, StoryChoice.Best, [new("1", "a", "", "", 92), new("2", "b", "", "", 91)]));
        Assert.Equal(["a"], Choose(quiet, StoryChoice.Best, Offers("a", "b")));
        Assert.Empty(Choose(Match, StoryChoice.Best, Offers("a")));
        Assert.Empty(Choose(wrap, StoryChoice.Best, Offers("a"), Sent("story:x", 300)));

        // Not strong enough is nothing at all.
        Assert.Empty(Choose(wrap, StoryChoice.Best, [new("2", "b", "", "", 89)]));
        Assert.Empty(Choose(quiet, StoryChoice.Best, [new("2", "b", "", "", 89)]));
        Assert.Empty(Choose(Match, StoryChoice.Off, Offers("a")));
    }

    // The example of RFC 8291, appendix A.
    [Fact]
    public void A_message_is_locked_exactly_as_the_standard_says()
    {
        using var ours = ECDiffieHellman.Create(new ECParameters
        {
            Curve = ECCurve.NamedCurves.nistP256,
            D = Base64Url.DecodeFromChars("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")
        });
        var locked = PushEncryption.Lock(
            Encoding.UTF8.GetBytes("When I grow up, I want to be a watermelon"),
            Base64Url.DecodeFromChars("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"),
            Base64Url.DecodeFromChars("BTBZMqHH6r4Tts7J_aSIgg"),
            ours,
            Base64Url.DecodeFromChars("DGv6ra1nlYgDCS1FRnbzlw"));

        Assert.Equal(
            "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
            Base64Url.EncodeToString(locked));
    }

    [Theory]
    [InlineData("Red City", "Red City")]
    [InlineData("Half \uD83D emoji", "Half  emoji")]
    [InlineData("Turn\u202Earound", "Turnaround")]
    [InlineData("\u0007", "A team")]
    public void Names_are_clean(string name, string clean) => Assert.Equal(clean, PushTexts.Name(name));

    [Fact]
    public void Long_names_are_cut() => Assert.Equal(32, PushTexts.Name(new string('a', 90)).Length);

    [Fact]
    public void Time_left_is_in_words()
    {
        Assert.Equal("3 hours", PushTexts.TimeLeft(TimeSpan.FromHours(3)));
        Assert.Equal("2 hours 50 minutes", PushTexts.TimeLeft(TimeSpan.FromMinutes(170)));
        Assert.Equal("1 hour", PushTexts.TimeLeft(TimeSpan.FromMinutes(60)));
    }
}
