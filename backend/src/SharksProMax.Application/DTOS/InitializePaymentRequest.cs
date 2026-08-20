namespace SharksProMax.Application.Payments.DTOs;

public class InitializePaymentRequest
{
    public string Name { get; set; } = null!;

    public string FplTeamName { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string CustomerPhone { get; set; } = null!;
}