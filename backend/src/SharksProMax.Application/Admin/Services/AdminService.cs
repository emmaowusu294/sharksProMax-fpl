using Microsoft.Extensions.Caching.Memory;
using SharksProMax.Application.Admin.DTOs;
using SharksProMax.Application.Admin.Interfaces;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Payments.Interfaces;

namespace SharksProMax.Application.Admin.Services;

public class AdminService : IAdminService
{
    private readonly IFplService _fplService;
    private readonly IPaymentRepository _paymentRepository;
    private readonly IMemoryCache _cache;

    public AdminService(
        IFplService fplService,
        IPaymentRepository paymentRepository,
        IMemoryCache cache)
    {
        _fplService = fplService;
        _paymentRepository = paymentRepository;
        _cache = cache;
    }

    public async Task<AdminPaymentOverviewDto>
        GetParticipantPaymentOverviewAsync(
            int gameweekId,
            CancellationToken cancellationToken = default)
    {
        // The payment overview is requested frequently from the admin
        // dashboard. Cache it so repeated refreshes do not repeatedly
        // query PostgreSQL and the FPL API.
        var cacheKey = $"admin:payment-overview:{gameweekId}";

        var overview = await _cache.GetOrCreateAsync(
            cacheKey,
            async entry =>
            {
                // Five minutes gives us a useful reduction in repeated
                // database/API calls while remaining short enough for
                // dashboard data to stay reasonably fresh.
                //
                // The cache is explicitly invalidated when a payment
                // is successfully confirmed.
                entry.AbsoluteExpirationRelativeToNow =
                    TimeSpan.FromMinutes(5);

                return await BuildParticipantPaymentOverviewAsync(
                    gameweekId,
                    cancellationToken);
            });

        return overview!;
    }

    private async Task<AdminPaymentOverviewDto>
        BuildParticipantPaymentOverviewAsync(
            int gameweekId,
            CancellationToken cancellationToken)
    {
        // Gameweek information changes infrequently, so cache it
        // instead of requesting the complete FPL gameweek list every
        // time the admin dashboard is opened or refreshed.
        var gameweeks = await _cache.GetOrCreateAsync(
            "admin:fpl:gameweeks",
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow =
                    TimeSpan.FromMinutes(10);

                return await _fplService.GetGameweeksAsync(
                    cancellationToken);
            });

        var gameweek = gameweeks?.FirstOrDefault(
            gw => gw.Id == gameweekId);

        if (gameweek is null)
        {
            throw new KeyNotFoundException(
                $"Gameweek {gameweekId} was not found.");
        }

        // League membership does not normally change frequently.
        // Caching it prevents every admin overview request from
        // making another FPL league API request.
        var managersTask = _cache.GetOrCreateAsync(
            "admin:fpl:league-managers",
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow =
                    TimeSpan.FromMinutes(2);

                return await _fplService.GetLeagueManagersAsync(
                    cancellationToken);
            });

        // Payment data must remain fresh because a participant can
        // successfully pay at any time. This query is already optimized
        // to retrieve only successful payments up to the requested
        // gameweek rather than loading every payment record.
        var paymentsTask =
            _paymentRepository.GetSuccessfulPaymentsUpToGameweekAsync(
                gameweekId,
                cancellationToken);

        // Managers come from the FPL API/cache while payments come
        // from PostgreSQL. Neither operation depends on the other,
        // so let them execute concurrently.
        await Task.WhenAll(
            managersTask,
            paymentsTask);

        var managers = await managersTask;
        var payments = await paymentsTask;

        // Group payments once by FPL Entry ID so we do not repeatedly
        // scan the complete payment collection for every manager.
        var paymentsByManager = payments
            .GroupBy(payment => payment.FplEntryId)
            .ToDictionary(
                group => group.Key,
                group => group
                    .OrderBy(payment => payment.Gameweek)
                    .ToList());

        var participants =
            new List<AdminParticipantPaymentDto>();

        foreach (var manager in managers)
        {
            // FPL Entry ID is the stable identifier we use to associate
            // a manager with their Sharks Pro Max payments.
            //
            // Names and FPL team names are not guaranteed to be unique.
            paymentsByManager.TryGetValue(
                manager.EntryId,
                out var managerPayments);

            managerPayments ??= [];

            // A manager with no successful payment has never participated
            // in Sharks Pro Max. They remain visible because the admin
            // needs to know who is currently unpaid.
            if (managerPayments.Count == 0)
            {
                participants.Add(
                    new AdminParticipantPaymentDto
                    {
                        FplEntryId = manager.EntryId,
                        Name = manager.ManagerName,
                        FplTeamName = manager.TeamName,
                        PaidGameweeks = [],
                        MissedGameweeks = [],
                        ConsecutiveMissedGameweeks = 0,
                        IsSuspensionCandidate = false,
                        NeverPaid = true
                    });

                continue;
            }

            // The first successful payment establishes when this
            // participant started participating in Sharks Pro Max.
            //
            // We do not treat gameweeks before this point as missed
            // payments because the participant had not joined yet.
            var firstGameweek = managerPayments
                .First()
                .Gameweek;

            var paidGameweeks = managerPayments
                .Select(payment => payment.Gameweek)
                .Distinct()
                .ToHashSet();

            var missedGameweeks =
                new List<int>();

            // Build the participant's payment history from the first
            // gameweek they paid through the gameweek being viewed.
            for (
                var current = firstGameweek;
                current <= gameweek.Id;
                current++)
            {
                if (!paidGameweeks.Contains(current))
                {
                    missedGameweeks.Add(current);
                }
            }

            var consecutiveMissedGameweeks = 0;

            // Walk backwards from the selected gameweek to determine
            // the participant's current consecutive missed-payment
            // streak.
            //
            // We stop as soon as we encounter a paid gameweek because
            // the consecutive streak has been broken.
            for (
                var current = gameweek.Id;
                current >= firstGameweek;
                current--)
            {
                if (!paidGameweeks.Contains(current))
                {
                    consecutiveMissedGameweeks++;
                }
                else
                {
                    break;
                }
            }

            participants.Add(
                new AdminParticipantPaymentDto
                {
                    FplEntryId = manager.EntryId,
                    Name = manager.ManagerName,
                    FplTeamName = manager.TeamName,

                    PaidGameweeks = paidGameweeks
                        .Where(gw => gw <= gameweek.Id)
                        .OrderBy(gw => gw)
                        .ToList(),

                    MissedGameweeks =
                        missedGameweeks,

                    ConsecutiveMissedGameweeks =
                        consecutiveMissedGameweeks,

                    // Missing two or more consecutive gameweeks makes
                    // the participant a suspension candidate.
                    //
                    // The actual suspension/removal is intentionally
                    // manual and is handled by the administrator on FPL.
                    IsSuspensionCandidate =
                        consecutiveMissedGameweeks >= 2,

                    NeverPaid = false
                });
        }

        // Count managers who successfully paid for the selected
        // gameweek.
        var paidCount = participants.Count(
            participant =>
                participant.PaidGameweeks.Contains(
                    gameweek.Id));

        // Everyone else is considered unpaid for the selected
        // gameweek.
        var unpaidCount =
            participants.Count - paidCount;

        // Keep this separate from unpaidCount because a manager who
        // has never paid is different from an existing participant
        // who has missed a payment.
        var neverPaidCount = participants.Count(
            participant =>
                participant.NeverPaid);

        // Exactly one consecutive missed gameweek produces a warning.
        var warningCount = participants.Count(
            participant =>
                participant.ConsecutiveMissedGameweeks == 1);

        // Two or more consecutive missed gameweeks produce a
        // suspension candidate.
        var suspensionCandidateCount =
            participants.Count(
                participant =>
                    participant.IsSuspensionCandidate);

        return new AdminPaymentOverviewDto
        {
            Gameweek = gameweek.Id,

            TotalParticipants =
                participants.Count,

            PaidCount =
                paidCount,

            UnpaidCount =
                unpaidCount,

            NeverPaidCount =
                neverPaidCount,

            WarningCount =
                warningCount,

            SuspensionCandidateCount =
                suspensionCandidateCount,

            Participants =
                participants
        };
    }

    public async Task<AdminParticipantDetailsDto>
        GetParticipantDetailsAsync(
            int fplEntryId,
            CancellationToken cancellationToken = default)
    {
        // Gameweeks and league managers are already cached because
        // they are shared FPL data that changes infrequently.
        //
        // The participant's payments remain a direct database query
        // because we want their latest payment state when opening
        // the details drawer.
        var gameweeksTask = _cache.GetOrCreateAsync(
            "admin:fpl:gameweeks",
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow =
                    TimeSpan.FromMinutes(10);

                return await _fplService.GetGameweeksAsync(
                    cancellationToken);
            });

        var currentGameweekTask =
            _fplService.GetCurrentGameweekAsync(
                cancellationToken);

        var managersTask = _cache.GetOrCreateAsync(
            "admin:fpl:league-managers",
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow =
                    TimeSpan.FromMinutes(2);

                return await _fplService.GetLeagueManagersAsync(
                    cancellationToken);
            });

        // Only retrieve successful payments belonging to this
        // participant instead of loading every successful payment
        // in the database.
        var paymentsTask =
            _paymentRepository.GetSuccessfulPaymentsByFplEntryIdAsync(
                fplEntryId,
                cancellationToken);

        // These operations are independent, so execute them concurrently.
        await Task.WhenAll(
            gameweeksTask,
            currentGameweekTask,
            managersTask,
            paymentsTask);

        var gameweeks = await gameweeksTask;
        var currentGameweek = await currentGameweekTask;
        var managers = await managersTask;
        var managerPayments = await paymentsTask;

        // Find the participant using their FPL Entry ID.
        var manager = managers.FirstOrDefault(
            manager =>
                manager.EntryId == fplEntryId);

        if (manager is null)
        {
            throw new KeyNotFoundException(
                $"Participant with FPL entry ID {fplEntryId} was not found.");
        }

        // Only show gameweeks that have reached the current gameweek.
        // Future gameweeks should not appear as missed payments.
        var relevantGameweeks = gameweeks
            .Where(gameweek =>
                gameweek.Id <= currentGameweek.Id)
            .OrderBy(gameweek => gameweek.Id)
            .ToList();

        // Build a lookup of paid gameweeks so checking whether a
        // participant paid for a particular gameweek is O(1).
        var paidGameweeks = managerPayments
            .Select(payment => payment.Gameweek)
            .Distinct()
            .ToHashSet();

        var gameweekRecords =
            new List<AdminParticipantGameweekDto>();

        foreach (var gameweek in relevantGameweeks)
        {
            // There should normally be at most one successful payment
            // for a participant/gameweek.
            var payment = managerPayments.FirstOrDefault(
                payment =>
                    payment.Gameweek == gameweek.Id);

            if (payment is null)
            {
                // No successful payment exists for this gameweek.
                gameweekRecords.Add(
                    new AdminParticipantGameweekDto
                    {
                        Gameweek = gameweek.Id,
                        Paid = false
                    });

                continue;
            }

            // Preserve the payment information so the admin can inspect
            // exactly how and when the participant paid.
            gameweekRecords.Add(
                new AdminParticipantGameweekDto
                {
                    Gameweek = gameweek.Id,
                    Paid = true,
                    Amount = payment.Amount,
                    Currency = payment.Currency,
                    PaymentChannel = payment.PaymentChannel,
                    Reference = payment.Reference,
                    PaidAt = payment.PaidAt
                });
        }

        // A participant only starts accumulating missed gameweeks after
        // their first successful payment.
        var firstPaidGameweek = managerPayments
            .Select(payment => payment.Gameweek)
            .OrderBy(gameweek => gameweek)
            .FirstOrDefault();

        var consecutiveMissedGameweeks = 0;

        if (firstPaidGameweek > 0)
        {
            // Start from the current gameweek and walk backwards.
            // Stop as soon as we find a gameweek the participant paid for.
            for (
                var current = currentGameweek.Id;
                current >= firstPaidGameweek;
                current--)
            {
                if (!paidGameweeks.Contains(current))
                {
                    consecutiveMissedGameweeks++;
                }
                else
                {
                    break;
                }
            }
        }

        return new AdminParticipantDetailsDto
        {
            FplEntryId =
                manager.EntryId,

            Name =
                manager.ManagerName,

            FplTeamName =
                manager.TeamName,

            Gameweeks =
                gameweekRecords,

            ConsecutiveMissedGameweeks =
                consecutiveMissedGameweeks,

            IsSuspensionCandidate =
                consecutiveMissedGameweeks >= 2,

            NeverPaid =
                managerPayments.Count == 0
        };
    }
}