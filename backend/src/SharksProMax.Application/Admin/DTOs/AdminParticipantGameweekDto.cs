namespace SharksProMax.Application.Admin.DTOs;

public class AdminParticipantGameweekDto
{
    public int Gameweek { get; set; }

    public bool Paid { get; set; }

    public decimal Amount { get; set; }

    public string Currency { get; set; } = string.Empty;

    public string PaymentChannel { get; set; } = string.Empty;

    public string Reference { get; set; } = string.Empty;

    public DateTimeOffset? PaidAt { get; set; }
}