namespace SharksProMax.Domain.Entities;

// One message that went to one phone. We write this down BEFORE we send, and a
// phone can have each message only once. So nothing ever goes twice, also when
// the API restarts or two copies of it run.
public class PushSent
{
    public Guid PhoneId { get; set; }

    // The name of the message, such as "deadline:2026/27:19".
    public string Message { get; set; } = "";

    // What sort of message, such as "winner" or "story:lead-change".
    public string Kind { get; set; } = "";

    // The team of the phone at that moment. A phone that turns notifications off
    // and on again gets a new number, and this tells us what it had already.
    public int? FplEntryId { get; set; }

    // Messages that were joined into one have the same time.
    public DateTimeOffset SentAt { get; set; }
}
