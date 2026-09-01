namespace SharksProMax.Application.Payments.DTOs;

public class PaymentGameweekSummaryDto
{
    public int Gameweek { get; set; }

    public int EntryCount { get; set; }

    public int CollectedMinorUnits { get; set; }
}