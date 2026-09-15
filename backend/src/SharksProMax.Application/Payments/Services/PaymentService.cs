using SharksProMax.Application.Admin.Interfaces;
using SharksProMax.Application.Common.Events;
using SharksProMax.Application.Common.PhoneNumbers;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Application.Payments.DTOs;
using SharksProMax.Application.Payments.Events;
using SharksProMax.Application.Payments.Interfaces;
using SharksProMax.Domain.Entities;
using Microsoft.Extensions.Caching.Memory;

namespace SharksProMax.Application.Payments.Services;

public class PaymentService
{
    private readonly IFplService _fplService;
    private readonly IPaystackService _paystackService;
    private readonly IPaymentRepository _paymentRepository;
    private readonly IEventPublisher _eventPublisher;
    private readonly IPhoneNumberFormatter _phoneNumberFormatter;
    private readonly IMemoryCache _cache;
    private readonly IAdminCacheService _adminCacheService;

    private const string GameweekSummariesCacheKey =
        "gameweek-summaries";

    public PaymentService(
        IFplService fplService,
        IPaystackService paystackService,
        IPaymentRepository paymentRepository,
        IEventPublisher eventPublisher,
        IPhoneNumberFormatter phoneNumberFormatter,
        IMemoryCache cache,
        IAdminCacheService adminCacheService)
    {
        _fplService = fplService;
        _paystackService = paystackService;
        _paymentRepository = paymentRepository;
        _eventPublisher = eventPublisher;
        _phoneNumberFormatter = phoneNumberFormatter;
        _cache = cache;
        _adminCacheService = adminCacheService;
    }

    public async Task<PaystackInitializationResult> InitializePaymentAsync(
        InitializePaymentRequest request,
        CancellationToken cancellationToken = default)
    {
        var entryStatus = await _fplService.GetEntryStatusAsync(
            cancellationToken);

        if (!entryStatus.IsOpen)
        {
            throw new InvalidOperationException(
                entryStatus.Message);
        }

        if (entryStatus.GameweekId is null)
        {
            throw new InvalidOperationException(
                "No gameweek is currently available for entry.");
        }

        var manager = await _fplService.GetLeagueManagerByEntryIdAsync(
            request.FplEntryId,
            cancellationToken);

        if (manager is null)
        {
            throw new InvalidOperationException(
                "The selected FPL manager was not found in the Sharks Pro Max league.");
        }

        var gameweek = entryStatus.GameweekId.Value;

        var reference = $"SP-{Guid.NewGuid():N}";

        const int entryFee = 500;
        const int processingFee = 18;
        const int customerCharge = entryFee + processingFee;
        const string currency = "GHS";

        var result = await _paystackService.InitializeTransactionAsync(
            request.Email,
            customerCharge,
            reference,
            cancellationToken);

        var formattedPhoneNumber =
            _phoneNumberFormatter.FormatToE164(
                request.CustomerPhone);

        var payment = new Payment
        {
            Id = Guid.NewGuid(),
            Gameweek = gameweek,

            FplEntryId = manager.EntryId,
            FplTeamName = manager.TeamName,

            Name = manager.ManagerName,
            Email = request.Email,
            CustomerPhone = formattedPhoneNumber,
            Amount = entryFee,
            Currency = currency,
            Status = "pending",
            Reference = result.Reference,
            CreatedAt = DateTimeOffset.UtcNow
        };

        await _paymentRepository.AddAsync(
            payment,
            cancellationToken);

        return result;
    }

    public async Task ConfirmPaymentAsync(
        string reference,
        CancellationToken cancellationToken = default)
    {
        Console.WriteLine(
            $"Webhook reference: {reference}");

        // Ask Paystack for the authoritative payment status rather
        // than trusting the webhook alone.
        var verification =
            await _paystackService.VerifyTransactionAsync(
                reference,
                cancellationToken);

        Console.WriteLine(
            $"Paystack status: {verification.Status}");

        Console.WriteLine(
            $"Paystack reference: {verification.Reference}");

        var payment =
            await _paymentRepository.GetByReferenceAsync(
                reference,
                cancellationToken);

        if (payment is null)
        {
            Console.WriteLine(
                $"Payment not found for Paystack reference: {reference}");

            return;
        }

        // Webhooks can be delivered more than once. If this payment
        // has already been confirmed, there is nothing left to update.
        if (payment.Status == "success")
        {
            Console.WriteLine(
                $"Payment {payment.Reference} has already been confirmed.");

            return;
        }

        Console.WriteLine(
            $"Payment found: {payment.Id}");

        Console.WriteLine(
            $"Old status: {payment.Status}");

        // Update the local payment record using Paystack's
        // verified transaction information.
        payment.Status = verification.Status;
        payment.PaystackId = verification.PaystackId;
        payment.PaymentChannel = verification.Channel;
        payment.PaidAt = verification.PaidAt;

        await _paymentRepository.UpdateAsync(
            payment,
            cancellationToken);

        Console.WriteLine(
            $"New status: {payment.Status}");

        // Only successful payments should affect the admin payment
        // overview and trigger the payment-confirmed event.
        if (verification.Status != "success")
        {
            return;
        }

        // The public gameweek summaries depend on payment data.
        // Invalidate them because the successful payment changed
        // the underlying database state.
        _cache.Remove(
            GameweekSummariesCacheKey);

        // The admin payment overview is cached separately for each
        // gameweek. Invalidate only the affected gameweek rather
        // than clearing every admin overview cache entry.
        _adminCacheService.InvalidatePaymentOverview(
            payment.Gameweek);

        // Publish the event only after the payment has successfully
        // been persisted. Consumers such as the SMS handler can now
        // safely treat this payment as confirmed.
        var paymentConfirmedEvent =
            new PaymentConfirmedEvent(
                payment.Id,
                payment.Name,
                payment.FplTeamName,
                payment.CustomerPhone,
                payment.Amount,
                payment.Gameweek,
                payment.Reference);

        await _eventPublisher.PublishAsync(
            paymentConfirmedEvent,
            cancellationToken);
    }

    public async Task<IReadOnlyList<PaymentSummaryDto>> GetPaymentsAsync(
        int? gameweek = null,
        CancellationToken cancellationToken = default)
    {
        var payments = await _paymentRepository.GetAsync(
            gameweek,
            cancellationToken);

        return payments
            .Select(payment => new PaymentSummaryDto
            {
                Name = payment.Name,
                FplTeamName = payment.FplTeamName,
                Gameweek = payment.Gameweek,
                Amount = payment.Amount,
                Currency = payment.Currency,
                Status = payment.Status,
                PaymentChannel = payment.PaymentChannel,
                PaidAt = payment.PaidAt
            })
            .ToList();
    }

    public async Task<Payment?> GetPaymentByReferenceAsync(
        string reference,
        CancellationToken cancellationToken = default)
    {
        return await _paymentRepository.GetByReferenceAsync(
            reference,
            cancellationToken);
    }

    public async Task<IReadOnlyList<GameweekSummaryDto>>
        GetGameweekSummariesAsync(
            CancellationToken cancellationToken = default)
    {
        // Reuse the cached summaries when available because this
        // information is displayed frequently by the admin UI.
        if (_cache.TryGetValue(
            GameweekSummariesCacheKey,
            out IReadOnlyList<GameweekSummaryDto>? cachedSummaries)
            && cachedSummaries is not null)
        {
            return cachedSummaries;
        }

        // These three operations are independent, so execute them
        // concurrently to reduce the total response time.
        var gameweeksTask =
            _fplService.GetGameweeksAsync(
                cancellationToken);

        var currentGameweekTask =
            _fplService.GetCurrentGameweekAsync(
                cancellationToken);

        var paymentSummariesTask =
            _paymentRepository.GetGameweekPaymentSummariesAsync(
                cancellationToken);

        await Task.WhenAll(
            gameweeksTask,
            currentGameweekTask,
            paymentSummariesTask);

        var gameweeks =
            await gameweeksTask;

        var currentGameweek =
            await currentGameweekTask;

        var paymentSummaries =
            await paymentSummariesTask;

        var summaries = gameweeks
            .Select(gameweek =>
            {
                var paymentSummary =
                    paymentSummaries.FirstOrDefault(
                        summary =>
                            summary.Gameweek == gameweek.Id);

                return new GameweekSummaryDto
                {
                    Id = gameweek.Id,
                    Name = gameweek.Name,

                    EntryCount =
                        paymentSummary?.EntryCount ?? 0,

                    CollectedMinorUnits =
                        paymentSummary?.CollectedMinorUnits ?? 0,

                    IsCurrent =
                        gameweek.Id == currentGameweek.Id
                };
            })
            .ToList();

        // Five minutes is long enough to avoid repeatedly rebuilding
        // the summaries, while successful payments explicitly clear
        // this cache so the next request receives fresh data.
        _cache.Set(
            GameweekSummariesCacheKey,
            summaries,
            TimeSpan.FromMinutes(5));

        return summaries;
    }
}