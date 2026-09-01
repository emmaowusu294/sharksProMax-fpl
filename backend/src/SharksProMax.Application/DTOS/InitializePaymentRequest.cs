public class InitializePaymentRequest
{

    public int FplEntryId { get; set; }

    public string Email { get; set; } = null!;

    public string CustomerPhone { get; set; } = null!;
}