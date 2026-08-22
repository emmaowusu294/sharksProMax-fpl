namespace SharksProMax.Application.Payments.Events;

public record PaymentConfirmedEvent(
    Guid PaymentId,
    string Name,
    string FplTeamName,
    string PhoneNumber,
    int Amount,
    int Gameweek,
    string Reference);