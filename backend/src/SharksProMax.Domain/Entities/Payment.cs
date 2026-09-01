namespace SharksProMax.Domain.Entities;

public class Payment
{
    public Guid Id { get; set; }

    public int Gameweek { get; set; }

    public int FplEntryId { get; set; }

    public string Name { get; set; } = null!;

    public string FplTeamName { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string CustomerPhone { get; set; } = null!;

    public string? PaymentChannel { get; set; }

    public int Amount { get; set; }

    public string Currency { get; set; } = "GHS";

    public string Status { get; set; } = null!;

    public string Reference { get; set; } = null!;

    public long? PaystackId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? PaidAt { get; set; }
}