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

    private const string GameweeksCacheKey =
        "admin:fpl:gameweeks";

    private const string LeagueManagersCacheKey =
        "admin:fpl:league-managers";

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
        var cacheKey =
            $"admin:payment-overview:{gameweekId}";

        var overview = await _cache.GetOrCreateAsync(
            cacheKey,
            async entry =>
            {
                /*
                 * Building the complete overview requires FPL data,
                 * database data and participant calculations.
                 *
                 * Keep the completed result for five minutes so
                 * repeated dashboard requests do not rebuild it.
                 */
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
        /*
         * Gameweeks change infrequently, so cache them.
         */
        var gameweeksTask = _cache.GetOrCreateAsync(
            GameweeksCacheKey,
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow =
                    TimeSpan.FromMinutes(10);

                return await _fplService.GetGameweeksAsync(
                    cancellationToken);
            });

        /*
         * League membership also changes infrequently, so cache it.
         */
        var managersTask = _cache.GetOrCreateAsync(
            LeagueManagersCacheKey,
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow =
                    TimeSpan.FromMinutes(2);

                return await _fplService.GetLeagueManagersAsync(
                    cancellationToken);
            });

        /*
         * The overview only needs the relationship:
         *
         * FplEntryId -> Gameweek
         *
         * We intentionally do not load complete Payment entities.
         */
        var paymentGameweeksTask =
            _paymentRepository
                .GetSuccessfulPaymentGameweeksUpToGameweekAsync(
                    gameweekId,
                    cancellationToken);

        /*
         * These operations are independent, so execute them
         * concurrently instead of waiting for one before starting
         * the next.
         */
        await Task.WhenAll(
            gameweeksTask,
            managersTask,
            paymentGameweeksTask);

        var gameweeks = await gameweeksTask ?? [];
        var managers = await managersTask ?? [];
        var paymentGameweeks = await paymentGameweeksTask ?? [];

        var gameweek = gameweeks?.FirstOrDefault(
            currentGameweek =>
                currentGameweek.Id == gameweekId);

        if (gameweek is null)
        {
            throw new KeyNotFoundException(
                $"Gameweek {gameweekId} was not found.");
        }

        /*
         * Convert the payment records into:
         *
         * FplEntryId -> HashSet<Gameweek>
         *
         * HashSet gives us very fast Contains() checks when
         * determining whether a manager paid for a gameweek.
         */
        var paidGameweeksByManager =
            paymentGameweeks
                .GroupBy(payment => payment.FplEntryId)
                .ToDictionary(
                    group => group.Key,
                    group => group
                        .Select(payment => payment.Gameweek)
                        .ToHashSet());

        /*
         * Give the list its expected capacity so it does not
         * repeatedly resize while participants are added.
         */
        var participants =
            new List<AdminParticipantPaymentDto>(
                managers.Count);

        foreach (var manager in managers)
        {
            paidGameweeksByManager.TryGetValue(
                manager.EntryId,
                out var paidGameweeks);

            paidGameweeks ??= [];

            /*
             * A manager with no successful payment has never
             * participated in Sharks Pro Max.
             */
            if (paidGameweeks.Count == 0)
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

            /*
             * Do not consider gameweeks before the participant's
             * first successful payment as missed.
             */
            var firstGameweek =
                paidGameweeks.Min();

            var missedGameweeks =
                new List<int>();

            /*
             * Build the missed-gameweek history.
             *
             * paidGameweeks is a HashSet, so Contains() is O(1).
             */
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

            /*
             * Determine the current consecutive missed-payment streak.
             *
             * Start at the selected gameweek and walk backwards until
             * a paid gameweek breaks the streak.
             */
            var consecutiveMissedGameweeks = 0;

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

                    IsSuspensionCandidate =
                        consecutiveMissedGameweeks >= 2,

                    NeverPaid = false
                });
        }

        /*
         * Calculate the dashboard statistics from the participant
         * collection we've already built.
         */
        var paidCount =
            participants.Count(
                participant =>
                    participant.PaidGameweeks.Contains(
                        gameweek.Id));

        var unpaidCount =
            participants.Count - paidCount;

        var neverPaidCount =
            participants.Count(
                participant =>
                    participant.NeverPaid);

        var warningCount =
            participants.Count(
                participant =>
                    participant.ConsecutiveMissedGameweeks == 1);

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
        /*
         * Participant details are loaded only when the admin
         * opens a specific participant.
         *
         * Unlike the overview, this endpoint needs complete
         * payment information such as amount, channel, reference
         * and payment date.
         */

        var gameweeksTask = _cache.GetOrCreateAsync(
            GameweeksCacheKey,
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
            LeagueManagersCacheKey,
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow =
                    TimeSpan.FromMinutes(2);

                return await _fplService.GetLeagueManagersAsync(
                    cancellationToken);
            });

        var paymentsTask =
            _paymentRepository
                .GetSuccessfulPaymentsByFplEntryIdAsync(
                    fplEntryId,
                    cancellationToken);

        /*
         * All four operations are independent, so execute them
         * concurrently.
         */
        await Task.WhenAll(
            gameweeksTask,
            currentGameweekTask,
            managersTask,
            paymentsTask);

        var gameweeks = await gameweeksTask ?? [];
        var currentGameweek = await currentGameweekTask;
        var managers = await managersTask ?? [];
        var managerPayments = await paymentsTask;

        var manager = managers.FirstOrDefault(
            currentManager =>
                currentManager.EntryId == fplEntryId);

        if (manager is null)
        {
            throw new KeyNotFoundException(
                $"Participant with FPL entry ID {fplEntryId} was not found.");
        }

        var relevantGameweeks = gameweeks
            .Where(gameweek =>
                gameweek.Id <= currentGameweek.Id)
            .OrderBy(gameweek => gameweek.Id)
            .ToList();

        /*
         * O(1) lookup for whether the participant paid for a
         * particular gameweek.
         */
        var paidGameweeks = managerPayments
            .Select(payment => payment.Gameweek)
            .Distinct()
            .ToHashSet();

        /*
         * Avoid repeatedly scanning managerPayments for every
         * gameweek.
         *
         * Gameweek -> Payment
         */
        var paymentByGameweek =
            managerPayments
                .GroupBy(payment => payment.Gameweek)
                .ToDictionary(
                    group => group.Key,
                    group => group.First());

        var gameweekRecords =
            new List<AdminParticipantGameweekDto>(
                relevantGameweeks.Count);

        foreach (var gameweek in relevantGameweeks)
        {
            if (!paymentByGameweek.TryGetValue(
                    gameweek.Id,
                    out var payment))
            {
                gameweekRecords.Add(
                    new AdminParticipantGameweekDto
                    {
                        Gameweek = gameweek.Id,
                        Paid = false
                    });

                continue;
            }

            gameweekRecords.Add(
                new AdminParticipantGameweekDto
                {
                    Gameweek = gameweek.Id,
                    Paid = true,
                    Amount = payment.Amount,
                    Currency = payment.Currency,
                    PaymentChannel =
                        payment.PaymentChannel ?? string.Empty,
                    Reference = payment.Reference,
                    PaidAt = payment.PaidAt
                });
        }

        var firstPaidGameweek =
            paidGameweeks.Count > 0
                ? paidGameweeks.Min()
                : 0;

        var consecutiveMissedGameweeks = 0;

        if (firstPaidGameweek > 0)
        {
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