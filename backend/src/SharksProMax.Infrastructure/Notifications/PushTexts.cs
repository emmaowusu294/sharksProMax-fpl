using System.Globalization;
using System.Text;

namespace SharksProMax.Infrastructure.Notifications;

// Small helpers for the words of a message. The fact always comes first.
public static class PushTexts
{
    private const int LongestName = 32;

    // FPL sometimes cuts a name in the middle of an emoji, and a few people use
    // invisible characters that turn a line around. Those are taken out.
    public static string Name(string name)
    {
        var clean = string.Concat(name.EnumerateRunes().Where(IsNormal)).Trim();
        var letters = new StringInfo(clean);

        return clean.Length == 0 ? "A team"
            : letters.LengthInTextElements <= LongestName ? clean
            : letters.SubstringByTextElements(0, LongestName - 1).TrimEnd() + "…";
    }

    // "Red City", "Red City and Rovers", or "Red City, Rovers and United"
    public static string Names(IReadOnlyList<string> names) =>
        names.Count < 2 ? string.Concat(names) : $"{string.Join(", ", names.SkipLast(1))} and {names[^1]}";

    public static string Points(int points) => points is 1 or -1 ? $"{points} point" : $"{points} points";

    // "3 hours", or "2 hours 50 minutes"
    public static string TimeLeft(TimeSpan left)
    {
        var minutes = (int)Math.Round(left.TotalMinutes);
        var (hours, rest) = (minutes / 60, minutes % 60);

        return string.Join(" ", new[] { Count(hours, "hour"), Count(rest, "minute") }.Where(text => text != ""));
    }

    private static string Count(int number, string word) =>
        number == 0 ? "" : $"{number} {word}{(number == 1 ? "" : "s")}";

    // Half emojis turn into U+FFFD while we read, the well-known black diamond.
    private static bool IsNormal(Rune letter) =>
        letter.Value is not (0xFFFD or (>= 0x202A and <= 0x202E) or (>= 0x2066 and <= 0x2069))
        && Rune.GetUnicodeCategory(letter) is not (UnicodeCategory.Control or UnicodeCategory.PrivateUse);
}
