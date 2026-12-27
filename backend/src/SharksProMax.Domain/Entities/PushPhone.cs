namespace SharksProMax.Domain.Entities;

// One phone that said yes to notifications. We keep only what we need to reach
// it, and what its owner chose. Turning notifications off deletes the row.
public class PushPhone
{
    public Guid Id { get; set; }

    // The address of this phone at Google, Apple, Mozilla or Microsoft. Whoever
    // knows it can reach the phone, so it is never logged or sent to a page.
    public string Endpoint { get; set; } = "";

    // Two keys the phone made. Only that phone can read what we lock with them.
    public string PublicKey { get; set; } = "";

    public string Secret { get; set; } = "";

    // "This is me" on that phone. Null when nobody is picked.
    public int? FplEntryId { get; set; }

    // Notifications were turned on while logged in as admin.
    public bool IsAdmin { get; set; }

    public bool WantsDeadline { get; set; } = true;

    public bool WantsYoureIn { get; set; } = true;

    public bool WantsTeamsOpen { get; set; } = true;

    public bool WantsFirstPlace { get; set; } = true;

    public bool WantsWinner { get; set; } = true;

    public bool WantsAdminNews { get; set; } = true;

    // One of the words in StoryChoice.
    public string Stories { get; set; } = StoryChoice.All;
}

public static class StoryChoice
{
    public const string All = "all";
    public const string Best = "best";
    public const string Off = "off";

    public static bool IsKnown(string? word) => word is All or Best or Off;
}
