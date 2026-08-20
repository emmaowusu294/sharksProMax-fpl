namespace SharksProMax.Application.Payments.DTOs;

public class PaymentSummaryDto
{
    public string Name { get; set; } = null!;
    public string FplTeamName { get; set; } = null!;
    public int Gameweek { get; set; }
    public int Amount { get; set; }
    public string Currency { get; set; } = null!;
    public string Status { get; set; } = null!;
    public string? PaymentChannel { get; set; }
    public DateTimeOffset? PaidAt { get; set; }
}