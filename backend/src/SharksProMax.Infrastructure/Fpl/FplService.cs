

using Microsoft.Extensions.Caching.Memory;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Application.Payments.Interfaces;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Persistence.Repositories;
using System.Net.Http.Json;

namespace SharksProMax.Infrastructure.Fpl;

public class FplService : IFplService

{
    private readonly HttpClient _httpClient;
    private readonly IMemoryCache _cache;

    private const string BootstrapCacheKey = "fpl-bootstrap";
    private const string LeaderboardCacheKey = "fpl-current-gameweek-leaderboard";
    private const string LeagueManagersCacheKey =
    "league-managers";
    private const string LeagueId = "1289160";

    private readonly IPaymentRepository _paymentRepository;



    public FplService(
        HttpClient httpClient,
        IMemoryCache cache,
        IPaymentRepository paymentRepository)
    {
        _httpClient = httpClient;
        _cache = cache;
        _paymentRepository = paymentRepository;
    }
    public async Task<GameweekStatusDto> GetCurrentGameweekAsync(
        CancellationToken cancellationToken = default)
    {
        var response = await GetBootstrapAsync(cancellationToken);

        var currentGameweek = response.Events
            .FirstOrDefault(e => e.IsCurrent);

        var nextGameweek = response.Events
            .FirstOrDefault(e => e.IsNext);

        // If the current gameweek is still being played,
        // it remains the active competition gameweek.
        if (currentGameweek is not null &&
            (!currentGameweek.Finished || !currentGameweek.DataChecked))
        {
            return MapGameweek(currentGameweek);
        }

        // Once the current gameweek is completely finished,
        // move the competition to the next gameweek.
        if (nextGameweek is not null)
        {
            return MapGameweek(nextGameweek);
        }

        // Fallback to the current gameweek if no next gameweek exists.
        if (currentGameweek is not null)
        {
            return MapGameweek(currentGameweek);
        }

        throw new InvalidOperationException(
            "Unable to determine the active FPL Gameweek.");
    }

    public async Task<IReadOnlyList<GameweekDto>> GetGameweeksAsync(
        CancellationToken cancellationToken = default)
    {
        var response = await GetBootstrapAsync(
            cancellationToken);

        return response.Events
            .Select(e => new GameweekDto
            {
                Id = e.Id,
                Name = $"Gameweek {e.Id}"
            })
            .ToList();
    }

    public async Task<EntryStatusDto> GetEntryStatusAsync(
        CancellationToken cancellationToken = default)
    {
        var response = await GetBootstrapAsync(
            cancellationToken);

        var now = DateTimeOffset.UtcNow;

        var currentGameweek = response.Events
            .FirstOrDefault(e => e.IsCurrent);

        var nextGameweek = response.Events
            .FirstOrDefault(e => e.IsNext);

        // A gameweek is currently in progress.
        // Entries for that gameweek are closed.
        if (currentGameweek is not null &&
            (!currentGameweek.Finished ||
             !currentGameweek.DataChecked))
        {
            return new EntryStatusDto
            {
                IsOpen = false,
                Status = "closed",
                GameweekId = currentGameweek.Id,
                DeadlineTime = currentGameweek.DeadlineTime,
                Message =
                    $"Gameweek {currentGameweek.Id} is currently in progress."
            };
        }

        // No next gameweek is available.
        if (nextGameweek is null)
        {
            return new EntryStatusDto
            {
                IsOpen = false,
                Status = "closed",
                Message = "Entries are currently closed."
            };
        }

        // The next gameweek is the one managers can enter.
        var entryDeadline = nextGameweek.DeadlineTime;

        // The deadline has passed.
        if (now >= entryDeadline)
        {
            return new EntryStatusDto
            {
                IsOpen = false,
                Status = "closed",
                GameweekId = nextGameweek.Id,
                DeadlineTime = entryDeadline,
                Message =
                    $"Entries for Gameweek {nextGameweek.Id} are closed."
            };
        }

        // Entries are available for the next gameweek.
        return new EntryStatusDto
        {
            IsOpen = true,
            Status = "open",
            GameweekId = nextGameweek.Id,
            DeadlineTime = entryDeadline,
            Message =
                $"Entries are open for Gameweek {nextGameweek.Id}."
        };
    }

    private async Task<FplBootstrapResponse> GetBootstrapAsync(
        CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(
                BootstrapCacheKey,
                out FplBootstrapResponse? cachedResponse)
            && cachedResponse is not null)
        {
            return cachedResponse;
        }

        var response =
            await _httpClient.GetFromJsonAsync<FplBootstrapResponse>(
                "api/bootstrap-static/",
                cancellationToken);

        if (response is null)
        {
            throw new InvalidOperationException(
                "Unable to retrieve FPL bootstrap data.");
        }

        _cache.Set(
    BootstrapCacheKey,
    response,
    TimeSpan.FromMinutes(5));

        return response;
    }


    //leaderboard

    public async Task<GameweekLeaderboardDto>
        GetCurrentGameweekLeaderboardAsync(
            CancellationToken cancellationToken = default)
    {
        Console.WriteLine("🏆 Starting leaderboard request...");

        var bootstrap = await GetBootstrapAsync(cancellationToken);

        Console.WriteLine("✅ Bootstrap loaded.");

        var currentGameweek = bootstrap.Events
            .FirstOrDefault(e => e.IsCurrent);

        if (currentGameweek is null)
        {
            throw new InvalidOperationException(
                "Unable to determine the current FPL Gameweek.");
        }

        Console.WriteLine(
            $"📅 Current Gameweek: {currentGameweek.Id}");

        var leaderboardCacheKey =
            $"{LeaderboardCacheKey}-{currentGameweek.Id}";

        if (_cache.TryGetValue(
            leaderboardCacheKey,
            out GameweekLeaderboardDto? cachedLeaderboard)
            && cachedLeaderboard is not null)
        {
            Console.WriteLine("⚡ Returning cached leaderboard.");

            return cachedLeaderboard;
        }

        Console.WriteLine("💳 Fetching payments...");

        var payments = await _paymentRepository.GetAsync(
            currentGameweek.Id,
            cancellationToken);

        Console.WriteLine(
            $"💳 Found {payments.Count} payments.");

        var paidEntryIds = payments
            .Where(payment =>
                string.Equals(
                    payment.Status,
                    "success",
                    StringComparison.OrdinalIgnoreCase))
            .Select(payment => payment.FplEntryId)
            .ToHashSet();

        Console.WriteLine(
            $"✅ Found {paidEntryIds.Count} paid managers.");

        var allStandings = new List<FplLeagueStanding>();

        var page = 1;
        var hasNext = true;

        DateTimeOffset lastUpdated = default;

        Console.WriteLine("📊 Fetching league standings...");

        while (hasNext)
        {
            Console.WriteLine(
                $"📄 Fetching leaderboard page {page}...");

            var response =
                await _httpClient.GetFromJsonAsync<FplLeagueStandingsResponse>(
                    $"api/leagues-classic/{LeagueId}/standings/" +
                    $"?page_new_entries=1&page_standings={page}",
                    cancellationToken);

            if (response?.Standings?.Results is null)
            {
                throw new InvalidOperationException(
                    "Unable to retrieve FPL league standings.");
            }

            if (lastUpdated == default)
            {
                lastUpdated = response.LastUpdatedData;
            }

            allStandings.AddRange(
                response.Standings.Results);

            Console.WriteLine(
                $"📊 Page {page} returned " +
                $"{response.Standings.Results.Count} managers.");

            hasNext = response.Standings.HasNext;
            page++;
        }

        Console.WriteLine(
            $"🏆 Total managers found: {allStandings.Count}");

        var orderedStandings = allStandings
            .OrderByDescending(entry => entry.EventTotal)
            .ToList();

        Console.WriteLine(
            "🧠 Fetching manager histories...");

        var managerHistoryTasks = orderedStandings.Select(async entry =>
        {
            Console.WriteLine(
                $"🔎 Fetching history for Entry ID: {entry.EntryId}");

            var history = await GetManagerHistoryAsync(
                entry.EntryId,
                cancellationToken);

            var relevantChip = history.Chips.FirstOrDefault(chip =>
                chip.Event == currentGameweek.Id &&
                (chip.Name == "3xc" || chip.Name == "bboost"));

            var currentGameweekHistory = history.Current
                .FirstOrDefault(item =>
                    item.Event == currentGameweek.Id);

            return new
            {
                EntryId = entry.EntryId,
                ChipUsed = relevantChip?.Name,
                HasExtraTransfers =
                    currentGameweekHistory?.EventTransfers > 1
            };
        });

        Console.WriteLine(
            "⏳ Waiting for all manager histories...");

        var managerHistories =
            await Task.WhenAll(managerHistoryTasks);

        Console.WriteLine(
            $"✅ Finished fetching {managerHistories.Length} histories.");

        var managerHistoryLookup =
            managerHistories.ToDictionary(
                item => item.EntryId);

        Console.WriteLine(
            "💰 Ordering paid managers first...");

        var paymentOrderedStandings = orderedStandings
            .Select(entry => new
            {
                Entry = entry,
                IsPaid = paidEntryIds.Contains(entry.EntryId)
            })
            .OrderByDescending(item => item.IsPaid)
            .ThenByDescending(item => item.Entry.EventTotal)
            .ToList();

        var leaderboard =
            new List<LeaderboardEntryDto>();

        var previousPoints = -1;

        bool? previousIsPaid = null;

        var rank = 0;

        Console.WriteLine(
            "🥇 Building leaderboard...");

        for (var index = 0;
             index < paymentOrderedStandings.Count;
             index++)
        {
            var item = paymentOrderedStandings[index];
            var entry = item.Entry;

            var isNewPaymentGroup =
                previousIsPaid.HasValue &&
                item.IsPaid != previousIsPaid.Value;

            var isNewScore =
                entry.EventTotal != previousPoints;

            if (index == 0 ||
                isNewPaymentGroup ||
                isNewScore)
            {
                rank = index + 1;
            }

            previousPoints = entry.EventTotal;
            previousIsPaid = item.IsPaid;

            var managerHistory =
                managerHistoryLookup.GetValueOrDefault(entry.EntryId);

            leaderboard.Add(new LeaderboardEntryDto
            {
                EntryId = entry.EntryId,
                Rank = rank,
                ManagerName = entry.PlayerName,
                TeamName = entry.EntryName,
                Points = entry.EventTotal,
                ChipUsed = managerHistory?.ChipUsed,
                HasExtraTransfers =
                    managerHistory?.HasExtraTransfers ?? false,
                IsPaid = item.IsPaid
            });
        }

        Console.WriteLine(
            $"🎉 Leaderboard built with {leaderboard.Count} entries.");

        var result = new GameweekLeaderboardDto
        {
            GameweekId = currentGameweek.Id,
            LastUpdated = lastUpdated,
            Entries = leaderboard
        };

        _cache.Set(
            leaderboardCacheKey,
            result,
            TimeSpan.FromMinutes(5));

        Console.WriteLine(
            "💾 Leaderboard cached successfully.");

        return result;
    }

    public async Task<FplLeagueManagerDto?>
    GetLeagueManagerByEntryIdAsync(
        int entryId,
        CancellationToken cancellationToken = default)
    {
        var page = 1;
        var hasNext = true;

        while (hasNext)
        {
            var response =
                await _httpClient.GetFromJsonAsync<FplLeagueStandingsResponse>(
                    $"api/leagues-classic/{LeagueId}/standings/" +
                    $"?page_new_entries=1&page_standings={page}",
                    cancellationToken);

            if (response?.Standings?.Results is null)
            {
                throw new InvalidOperationException(
                    "Unable to retrieve FPL league standings.");
            }

            var manager = response.Standings.Results
                .FirstOrDefault(entry => entry.EntryId == entryId);

            if (manager is not null)
            {
                return new FplLeagueManagerDto
                {
                    EntryId = manager.EntryId,
                    ManagerName = manager.PlayerName,
                    TeamName = manager.EntryName
                };
            }

            hasNext = response.Standings.HasNext;
            page++;
        }

        return null;
    }


    public async Task<IReadOnlyList<FplLeagueManagerDto>>
        GetLeagueManagersAsync(
            CancellationToken cancellationToken = default)
    {
        // Return cached managers if available
        if (_cache.TryGetValue(
            LeagueManagersCacheKey,
            out IReadOnlyList<FplLeagueManagerDto>? cachedManagers)
            && cachedManagers is not null)
        {
            return cachedManagers;
        }

        var allManagers = new List<FplLeagueManagerDto>();

        var page = 1;
        var hasNext = true;

        while (hasNext)
        {
            var response =
                await _httpClient.GetFromJsonAsync<FplLeagueStandingsResponse>(
                    $"api/leagues-classic/{LeagueId}/standings/" +
                    $"?page_new_entries=1&page_standings={page}",
                    cancellationToken);

            if (response?.Standings?.Results is null)
            {
                throw new InvalidOperationException(
                    "Unable to retrieve FPL league managers.");
            }

            var managers = response.Standings.Results
                .Select(entry => new FplLeagueManagerDto
                {
                    EntryId = entry.EntryId,
                    ManagerName = entry.PlayerName,
                    TeamName = entry.EntryName
                });

            allManagers.AddRange(managers);

            hasNext = response.Standings.HasNext;
            page++;
        }

        _cache.Set(
            LeagueManagersCacheKey,
            allManagers,
            TimeSpan.FromMinutes(5));

        return allManagers;
    }


    //fixtures

    public async Task<IReadOnlyList<FixtureDto>> GetFixturesAsync(
        int gameweek,
        CancellationToken cancellationToken = default)
    {
        // Get bootstrap data for team and player information.
        var bootstrap = await GetBootstrapAsync(
            cancellationToken);

        // Fetch fixtures for the requested Gameweek.
        var fixtures =
            await _httpClient.GetFromJsonAsync<List<FplFixture>>(
                $"api/fixtures/?event={gameweek}",
                cancellationToken);

        if (fixtures is null)
        {
            throw new InvalidOperationException(
                "Unable to retrieve FPL fixtures.");
        }

        // Create fast lookups.
        // Team ID -> Team
        var teamLookup = bootstrap.Teams.ToDictionary(
            team => team.Id);

        // Player ID -> Player
        var playerLookup = bootstrap.Elements.ToDictionary(
            player => player.Id);

        // Build the Premier League player image URL.
        // FPL OptaCodes may start with "p", while the image URL
        // expects the numeric code without the leading "p".
        string GetPlayerImageUrl(FplPlayer player)
        {
            var optaCode = player.OptaCode.StartsWith("p")
                ? player.OptaCode[1..]
                : player.OptaCode;

            return
                $"https://resources.premierleague.com/premierleague25/photos/players/110x140/{optaCode}.png";
        }

        var result = fixtures
            .Select(fixture =>
            {
                // Match the fixture's team IDs with the full team
                // information from bootstrap-static.
                var homeTeam = teamLookup.GetValueOrDefault(
                    fixture.TeamHome);

                var awayTeam = teamLookup.GetValueOrDefault(
                    fixture.TeamAway);

                if (homeTeam is null || awayTeam is null)
                {
                    throw new InvalidOperationException(
                        "Unable to match fixture teams.");
                }

                // All fixture events are collected here.
                // This includes goals, own goals and assists.
                var events = new List<FixtureEventDto>();


                // ---------------------------------------------------------
                // Goals
                // ---------------------------------------------------------
                // FPL provides goals_scored separately for the home
                // and away teams.
                var goalsStat = fixture.Stats.FirstOrDefault(
                    stat => stat.Identifier == "goals_scored");

                if (goalsStat is not null)
                {
                    // Home team goals
                    foreach (var goal in goalsStat.Home)
                    {
                        var player = playerLookup.GetValueOrDefault(
                            goal.Element);

                        if (player is null)
                        {
                            continue;
                        }

                        // Value represents the number of goals scored
                        // by this player in the fixture.
                        for (var i = 0; i < goal.Value; i++)
                        {
                            events.Add(new FixtureEventDto
                            {
                                Type = "goal",
                                PlayerId = player.Id,
                                PlayerName = player.WebName,
                                PlayerImageUrl =
                                    GetPlayerImageUrl(player),
                                TeamId = fixture.TeamHome,
                                Minute = 0
                            });
                        }
                    }

                    // Away team goals
                    foreach (var goal in goalsStat.Away)
                    {
                        var player = playerLookup.GetValueOrDefault(
                            goal.Element);

                        if (player is null)
                        {
                            continue;
                        }

                        // Value represents the number of goals scored
                        // by this player in the fixture.
                        for (var i = 0; i < goal.Value; i++)
                        {
                            events.Add(new FixtureEventDto
                            {
                                Type = "goal",
                                PlayerId = player.Id,
                                PlayerName = player.WebName,
                                PlayerImageUrl =
                                    GetPlayerImageUrl(player),
                                TeamId = fixture.TeamAway,
                                Minute = 0
                            });
                        }
                    }
                }


                // ---------------------------------------------------------
                // Own Goals
                // ---------------------------------------------------------
                // FPL tracks own goals separately from normal goals.
                //
                // The home/away value represents the team of the player
                // who scored the own goal.
                //
                // We keep TeamId as the player's actual team because the
                // event describes the player who committed the own goal.
                // The fixture score is already provided separately by FPL.
                var ownGoalsStat = fixture.Stats.FirstOrDefault(
                    stat => stat.Identifier == "own_goals");

                if (ownGoalsStat is not null)
                {
                    // Home team own goals
                    foreach (var ownGoal in ownGoalsStat.Home)
                    {
                        var player = playerLookup.GetValueOrDefault(
                            ownGoal.Element);

                        if (player is null)
                        {
                            continue;
                        }

                        // Value represents the number of own goals
                        // scored by this player in the fixture.
                        for (var i = 0; i < ownGoal.Value; i++)
                        {
                            events.Add(new FixtureEventDto
                            {
                                Type = "own_goal",
                                PlayerId = player.Id,
                                PlayerName = player.WebName,
                                PlayerImageUrl =
                                    GetPlayerImageUrl(player),
                                TeamId = fixture.TeamHome,
                                Minute = 0
                            });
                        }
                    }

                    // Away team own goals
                    foreach (var ownGoal in ownGoalsStat.Away)
                    {
                        var player = playerLookup.GetValueOrDefault(
                            ownGoal.Element);

                        if (player is null)
                        {
                            continue;
                        }

                        // Value represents the number of own goals
                        // scored by this player in the fixture.
                        for (var i = 0; i < ownGoal.Value; i++)
                        {
                            events.Add(new FixtureEventDto
                            {
                                Type = "own_goal",
                                PlayerId = player.Id,
                                PlayerName = player.WebName,
                                PlayerImageUrl =
                                    GetPlayerImageUrl(player),
                                TeamId = fixture.TeamAway,
                                Minute = 0
                            });
                        }
                    }
                }


                // ---------------------------------------------------------
                // Assists
                // ---------------------------------------------------------
                // FPL provides assists separately for the home and
                // away teams.
                var assistsStat = fixture.Stats.FirstOrDefault(
                    stat => stat.Identifier == "assists");

                if (assistsStat is not null)
                {
                    // Home team assists
                    foreach (var assist in assistsStat.Home)
                    {
                        var player = playerLookup.GetValueOrDefault(
                            assist.Element);

                        if (player is null)
                        {
                            continue;
                        }

                        // Value represents the number of assists
                        // recorded for this player in the fixture.
                        for (var i = 0; i < assist.Value; i++)
                        {
                            events.Add(new FixtureEventDto
                            {
                                Type = "assist",
                                PlayerId = player.Id,
                                PlayerName = player.WebName,
                                PlayerImageUrl =
                                    GetPlayerImageUrl(player),
                                TeamId = fixture.TeamHome,
                                Minute = 0
                            });
                        }
                    }

                    // Away team assists
                    foreach (var assist in assistsStat.Away)
                    {
                        var player = playerLookup.GetValueOrDefault(
                            assist.Element);

                        if (player is null)
                        {
                            continue;
                        }

                        // Value represents the number of assists
                        // recorded for this player in the fixture.
                        for (var i = 0; i < assist.Value; i++)
                        {
                            events.Add(new FixtureEventDto
                            {
                                Type = "assist",
                                PlayerId = player.Id,
                                PlayerName = player.WebName,
                                PlayerImageUrl =
                                    GetPlayerImageUrl(player),
                                TeamId = fixture.TeamAway,
                                Minute = 0
                            });
                        }
                    }
                }


                // ---------------------------------------------------------
                // Build fixture DTO
                // ---------------------------------------------------------
                return new FixtureDto
                {
                    Id = fixture.Id,

                    Gameweek = fixture.Event ?? gameweek,

                    HomeTeamId = homeTeam.Id,
                    HomeTeamName = homeTeam.Name,
                    HomeTeamShortName = homeTeam.ShortName,

                    HomeTeamBadgeUrl =
                        $"https://resources.premierleague.com/premierleague/badges/t{homeTeam.Code}.svg",

                    AwayTeamId = awayTeam.Id,
                    AwayTeamName = awayTeam.Name,
                    AwayTeamShortName = awayTeam.ShortName,

                    AwayTeamBadgeUrl =
                        $"https://resources.premierleague.com/premierleague/badges/t{awayTeam.Code}.svg",

                    HomeScore = fixture.TeamHomeScore,
                    AwayScore = fixture.TeamAwayScore,

                    KickoffTime = fixture.KickoffTime,

                    Started = fixture.Started,
                    Finished = fixture.Finished,
                    FinishedProvisional =
                        fixture.FinishedProvisional,

                    Minutes = fixture.Minutes,

                    Events = events
                };
            })
            .OrderBy(fixture => fixture.KickoffTime)
            .ToList();

        return result;
    }


    //helper functions

    private static GameweekStatusDto MapGameweek(FplEvent gameweek)
    {
        return new GameweekStatusDto
        {
            Id = gameweek.Id,
            DeadlineTime = gameweek.DeadlineTime,
            IsCurrent = gameweek.IsCurrent,
            IsNext = gameweek.IsNext,
            Finished = gameweek.Finished,
            DataChecked = gameweek.DataChecked
        };
    }

    private async Task<FplManagerHistoryResponse> GetManagerHistoryAsync(
        int entryId,
        CancellationToken cancellationToken)
    {
        var response =
            await _httpClient.GetFromJsonAsync<FplManagerHistoryResponse>(
                $"api/entry/{entryId}/history/",
                cancellationToken);

        if (response is null)
        {
            throw new InvalidOperationException(
                $"Unable to retrieve history for entry {entryId}.");
        }

        return response;
    }

}