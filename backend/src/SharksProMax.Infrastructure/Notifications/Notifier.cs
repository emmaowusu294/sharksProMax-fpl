using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Npgsql;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Live;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Persistence;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Infrastructure.Notifications;

// Looks what is due and sends it. It runs once a minute, but most rounds end
// after a look at the clock. That way FPL and the database can rest.
//
// All times are Ghana time, which is the same as UTC the whole year.
public class Notifier
{
    private const int NightStarts = 22;
    private const int NightEnds = 7;

    // A wrong tick can be taken back in this time.
    private static readonly TimeSpan TickWait = TimeSpan.FromMinutes(2);

    // Long enough for something that happened in the night to go out at 07:00.
    private static readonly TimeSpan StillNew = TimeSpan.FromHours(12);
    private static readonly TimeSpan WinnerIsNew = TimeSpan.FromHours(24);

    // Live news waits this long for a phone that is off. It says what time it was true.
    private static readonly TimeSpan LiveIsNew = TimeSpan.FromHours(2);

    private const string FirstPlace = "first-place";
    private const string LostFirst = "lost-first";

    // One hour of trying, when we try every five minutes.
    private const int MostTries = 12;

    private static readonly TimeSpan CloseLook = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan CalmLook = TimeSpan.FromMinutes(15);

    private readonly AppDbContext _database;
    private readonly FplScoreReader _reader;
    private readonly FplApi _fplApi;
    private readonly LiveService _live;
    private readonly LeaderboardService _leaderboards;
    private readonly LeagueCheck _league;
    private readonly ResultSaver _saver;
    private readonly StoryDesk _stories;
    private readonly PushSender _sender;
    private readonly PushSettings _settings;
    private readonly PushMemory _memory;
    private readonly PushNews _news;
    private readonly IServiceScopeFactory _scopes;
    private readonly TimeProvider _clock;
    private readonly ILogger<Notifier> _logger;

    public Notifier(
        AppDbContext database, FplScoreReader reader, FplApi fplApi, LiveService live,
        LeaderboardService leaderboards, LeagueCheck league, ResultSaver saver, StoryDesk stories,
        PushSender sender, PushSettings settings, PushMemory memory, PushNews news,
        IServiceScopeFactory scopes, TimeProvider clock, ILogger<Notifier> logger)
    {
        _database = database;
        _reader = reader;
        _fplApi = fplApi;
        _live = live;
        _leaderboards = leaderboards;
        _league = league;
        _saver = saver;
        _stories = stories;
        _sender = sender;
        _settings = settings;
        _memory = memory;
        _news = news;
        _scopes = scopes;
        _clock = clock;
        _logger = logger;
    }

    // One message that is due, and which phones it is for. A closed phone shows about
    // 14 letters of the title, so the body must make sense without it.
    // IsLive: it can change in a minute, so the message ends with the time.
    // Alone: the words when it is the second thing in a message, without its title.
    // More: the names of other things that are in the same words.
    private record Due(
        string Name, string Kind, string Title, string Body, string Url, TimeSpan KeepFor, Func<PushPhone, bool> IsFor,
        bool IsLive = false, IReadOnlyList<string>? More = null, string? Alone = null)
    {
        public IEnumerable<string> Names => [Name, .. More ?? []];
    }

    public static bool IsNight(DateTimeOffset now) =>
        now.UtcDateTime.Hour is >= NightStarts or < NightEnds;

    public async Task RunRoundAsync(CancellationToken cancellationToken)
    {
        if (_settings.Mode == PushMode.Off || !_settings.HasKeys)
        {
            return;
        }

        var now = _clock.GetUtcNow();
        var isRetry = now >= _memory.RetryAt;
        var isLook = isRetry || now >= _memory.NextLook;

        // Without the tables we look again from time to time, and do nothing else.
        if (!_memory.HasLookedForTables || (!_settings.HasTables && isLook))
        {
            await LookForTablesAsync(cancellationToken);
            _memory.HasLookedForTables = true;
        }

        if (!_settings.HasTables)
        {
            _memory.NextLook = isLook ? now + CalmLook : _memory.NextLook;
            return;
        }

        if (IsNight(now))
        {
            // Who leads after a night is old news.
            _memory.Leaders = _memory.NewLeaders = null;
            return;
        }

        var news = _news.Count;
        var hasNews = isRetry || news != _memory.SeenNews || now >= _memory.NextTick;

        if (!isLook && !hasNews)
        {
            return;
        }

        // When FPL is down we still know the deadlines.
        var season = _memory.Season = await _reader.TryGetSeasonAsync(cancellationToken) ?? _memory.Season;

        if (season is null)
        {
            return;
        }

        var dues = new List<Due>();
        var finished = new List<string>();
        var day = new StoryDay(StoryMoment.None, false, 0);
        var leaders = _memory.Leaders;

        if (hasNews)
        {
            await AddSavedNewsAsync(dues, season, now, cancellationToken);
        }

        if (isLook)
        {
            AddDeadline(dues, finished, season, now);
            await AddNobodyTickedAsync(dues, finished, season, now, cancellationToken);
            await AddLeftLeagueAsync(dues, season, now, cancellationToken);

            var matches = await GetTodayAsync(season, now, cancellationToken);
            day = GetStoryDay(matches, season, now);
            await AddLiveAsync(dues, finished, season, day, now, cancellationToken);

            _memory.NextLook = RoundDown(now, CloseLook) + (IsBusy(matches, season, now) ? CloseLook : UntilCalmLook(now));
        }

        var isRefused = await DeliverAsync(dues, season, day, now, cancellationToken);
        _memory.SeenNews = hasNews ? news : _memory.SeenNews;
        _memory.RetryAt = isRefused ? RoundDown(now, CloseLook) + CloseLook : isRetry ? DateTimeOffset.MaxValue : _memory.RetryAt;

        if (!isRefused)
        {
            // Only now, so that a round that failed is done again.
            _memory.Done.UnionWith(finished);
            return;
        }

        // The next check starts from the same place. The database knows which phones
        // have it already.
        _memory.CheckedLeagueOn = default;

        if (leaders is not null && _memory.Leaders is { } newest && !newest.SetEquals(leaders))
        {
            (_memory.Leaders, _memory.NewLeaders) = (leaders, newest);
        }
    }

    // The admin pressed "Send a test to my phone".
    public Task<PushResult> SendTestAsync(PushPhone phone, CancellationToken cancellationToken) =>
        _sender.SendAsync(
            phone,
            new PushMessage("It works!", "This is a test of the Sharks notifications. Only this phone got it.", "/admin/dashboard", "test"),
            "test",
            TimeSpan.FromMinutes(5),
            cancellationToken);

    // ---- What is due -------------------------------------------------------

    private void AddDeadline(List<Due> dues, List<string> finished, SeasonInfo season, DateTimeOffset now)
    {
        if (season.Next(now) is not { } next || next.Deadline - now is not { TotalHours: <= 3 and >= 1 } left)
        {
            return;
        }

        var name = $"deadline:{season.Season}:{next.Gameweek}";

        if (!_memory.Done.Contains(name))
        {
            dues.Add(new Due(name, "deadline",
                $"Closes {next.Deadline.UtcDateTime:HH:mm}",
                $"Gameweek {next.Gameweek} closes at {next.Deadline.UtcDateTime:HH:mm}, in {PushTexts.TimeLeft(left)}. Check your FPL team before then.",
                "/", left, phone => phone.WantsDeadline));
            finished.Add(name);
        }
    }

    private async Task AddNobodyTickedAsync(
        List<Due> dues, List<string> finished, SeasonInfo season, DateTimeOffset now, CancellationToken cancellationToken)
    {
        if (season.Next(now) is not { } next || next.Deadline - now is not { TotalHours: <= 2 } left)
        {
            return;
        }

        var name = $"nobody-ticked:{season.Season}:{next.Gameweek}";

        if (_memory.Done.Contains(name))
        {
            return;
        }

        finished.Add(name);

        if (!await _database.GameweekEntries.AnyAsync(entry => entry.Season == season.Season
            && entry.Gameweek == next.Gameweek && entry.RemovedAt == null, cancellationToken))
        {
            dues.Add(ForAdmins(name, "Nobody is in",
                $"Nobody is ticked for gameweek {next.Gameweek}. It closes at {next.Deadline.UtcDateTime:HH:mm}, in {PushTexts.TimeLeft(left)}. Tick who is in.", "/admin/entries", left));
        }
    }

    // Once a day, at noon.
    private async Task AddLeftLeagueAsync(
        List<Due> dues, SeasonInfo season, DateTimeOffset now, CancellationToken cancellationToken)
    {
        if (now.UtcDateTime.Hour != 12 || _memory.CheckedLeagueOn == now.UtcDateTime.Date)
        {
            return;
        }

        var members = await _database.SharksParticipants.AsNoTracking()
            .Where(member => member.Status == ParticipantStatus.Approved)
            .ToListAsync(cancellationToken);
        var left = await _league.FindLeftAsync(members.Select(member => member.FplEntryId), cancellationToken);

        dues.AddRange(members.Where(member => left.Contains(member.FplEntryId)).Select(member => ForAdmins(
            $"left:{season.Season}:{member.FplEntryId}",
            "A team left",
            $"{PushTexts.Name(member.TeamName)} left the FPL league. {PushTexts.Name(member.Name)} is still a member on Sharks. You can remove them under Members.", "/admin/members", WinnerIsNew)));

        _memory.CheckedLeagueOn = now.UtcDateTime.Date;
    }

    // Everything that starts with somebody saving something.
    private async Task AddSavedNewsAsync(
        List<Due> dues, SeasonInfo season, DateTimeOffset now, CancellationToken cancellationToken)
    {
        await AddTicksAsync(dues, season, now, cancellationToken);
        await AddWinnerAsync(dues, season, now, cancellationToken);

        var requests = await _database.SharksParticipants.AsNoTracking()
            .Where(member => member.Status == ParticipantStatus.Pending && member.RequestedAt > now - WinnerIsNew)
            .ToListAsync(cancellationToken);

        dues.AddRange(requests.Select(member => ForAdmins(
            $"join:{member.FplEntryId}:{member.RequestedAt!.Value.ToUnixTimeSeconds()}",
            "Join request",
            $"{PushTexts.Name(member.Name)} wants to join Sharks with {PushTexts.Name(member.TeamName)}. Say yes or no under Members.", "/admin/members", WinnerIsNew)));

        // It can have worked by now, so we look first.
        if (_news.FailedSave is > 0 and var gameweek
            && (await _saver.GetStatusAsync(cancellationToken)).Any(week => week.GameweekId == gameweek && week.PitchesMissing > 0))
        {
            dues.Add(ForAdmins($"save-failed:{season.Season}:{gameweek}", "Not saved yet",
                $"The results of gameweek {gameweek} are not saved, because the automatic save did not work. We keep trying, and you can save it under Results.", "/admin/results", WinnerIsNew));
        }
    }

    // Only the gameweek that is open or being played, and never an older one.
    private async Task AddTicksAsync(
        List<Due> dues, SeasonInfo season, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var next = season.Next(now)?.Gameweek ?? 0;
        var playing = season.FinalGameweeks.Contains(season.LatestGameweek) ? 0 : season.LatestGameweek;

        var ticks = await _database.GameweekEntries.AsNoTracking()
            .Include(entry => entry.Participant)
            .Where(entry => entry.Season == season.Season
                && (entry.Gameweek == next || entry.Gameweek == playing)
                && entry.RemovedAt == null
                && entry.MarkedAt > now - StillNew)
            .ToListAsync(cancellationToken);

        dues.AddRange(ticks.Where(tick => tick.MarkedAt <= now - TickWait).Select(tick => new Due(
            $"in:{season.Season}:{tick.Gameweek}:{tick.Participant.FplEntryId}", "youre-in",
            "You're in!",
            $"{PushTexts.Name(tick.Participant.TeamName)} is on the Sharks list for gameweek {tick.Gameweek}. Good luck!",
            "/", StillNew, phone => phone.WantsYoureIn && phone.FplEntryId == tick.Participant.FplEntryId)));

        _memory.NextTick = ticks
            .Where(tick => tick.MarkedAt > now - TickWait)
            .Select(tick => tick.MarkedAt + TickWait)
            .DefaultIfEmpty(DateTimeOffset.MaxValue)
            .Min();
    }

    // Saving a final gameweek rings the bell, so the winner comes right after.
    private async Task AddWinnerAsync(
        List<Due> dues, SeasonInfo season, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var gameweek = season.LatestGameweek;

        if (!season.FinalGameweeks.Contains(gameweek))
        {
            return;
        }

        var savedAt = await _database.GameweekResults
            .Where(result => result.Season == season.Season && result.Gameweek == gameweek)
            .MinAsync(result => (DateTimeOffset?)result.SavedAt, cancellationToken);

        if (savedAt is null || savedAt < now - WinnerIsNew
            || await _leaderboards.GetGameweekAsync(gameweek, cancellationToken) is not { WinnerIsFinal: true } board)
        {
            return;
        }

        var winners = board.Entries.Where(entry => board.Winners.Contains(entry.EntryId)).ToList();

        if (winners.Count == 0)
        {
            return;
        }

        var ids = winners.Select(entry => entry.EntryId).ToHashSet();
        var names = PushTexts.Names(winners.Select(entry => PushTexts.Name(entry.TeamName)).ToList());
        var points = PushTexts.Points(winners[0].SharksPoints ?? 0);
        var isShared = winners.Count > 1;
        bool IsWinner(PushPhone phone) => phone.FplEntryId is { } id && ids.Contains(id);

        Due Make(string title, string body, Func<PushPhone, bool> isFor) => new(
            $"winner:{season.Season}:{gameweek}", "winner", title, body, $"/gameweeks/{gameweek}", WinnerIsNew, isFor);

        dues.Add(Make(
            isShared ? "You share it!" : "You win!",
            isShared
                ? $"You share the win in gameweek {gameweek} with {points}. The winners are {names}. It is final."
                : $"You win gameweek {gameweek} with {points}. Well done, {names}. It is final.",
            phone => phone.WantsWinner && IsWinner(phone)));
        dues.Add(Make(
            isShared ? "Shared win" : "The winner",
            $"{names} {(isShared ? "share the win in" : "win")} gameweek {gameweek} with {points}. It is final.",
            phone => phone.WantsWinner && !IsWinner(phone)));
    }

    // "Teams are open" and "You're first now".
    private async Task AddLiveAsync(
        List<Due> dues, List<string> finished, SeasonInfo season, StoryDay day, DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var gameweek = season.LatestGameweek;
        var teamsOpen = $"teams-open:{season.Season}:{gameweek}";
        // For a while after the deadline FPL still shows the old gameweek. That is no news.
        var isNew = season.Deadlines.TryGetValue(gameweek, out var closed) && now - closed is { TotalHours: >= 0 and <= 6 };
        var isWaiting = isNew && !_memory.Done.Contains(teamsOpen);
        var isPlaying = day.Moment is StoryMoment.Live or StoryMoment.Wrap;

        if ((!isWaiting && !isPlaying)
            || await _live.GetAsync(cancellationToken) is not { IsOld: false } live
            || live.GameweekId != gameweek)
        {
            return;
        }

        if (isWaiting && live.Teams.Count > 0)
        {
            dues.Add(new Due(teamsOpen, "teams-open", "Teams are open",
                $"The teams of gameweek {gameweek} are open. See who everybody picked, and who is captain.",
                $"/gameweeks/{gameweek}", TimeSpan.FromHours(3), phone => phone.WantsTeamsOpen));
            finished.Add(teamsOpen);
        }

        AddFirstPlace(dues, season, live, now);
    }

    private void AddFirstPlace(List<Due> dues, SeasonInfo season, LiveDto live, DateTimeOffset now)
    {
        if (_memory.LeadersGameweek != live.GameweekId)
        {
            (_memory.LeadersGameweek, _memory.Leaders, _memory.NewLeaders) = (live.GameweekId, null, null);
        }

        // In the first minutes everybody is first for a moment. So we wait until
        // the first match is over.
        if (!live.Matches.Any(match => match.State == "over"))
        {
            _memory.Leaders = [];
            return;
        }

        var leaders = live.Board.HasEntries ? live.Board.Winners.ToHashSet() : [];

        // After a restart we do not know who was first before, so nobody is new.
        _memory.Leaders ??= leaders;

        if (leaders.SetEquals(_memory.Leaders))
        {
            _memory.NewLeaders = null;
            return;
        }

        if (_memory.NewLeaders?.SetEquals(leaders) != true)
        {
            // Maybe it changes back in a minute. The next check decides.
            _memory.NewLeaders = leaders;
            return;
        }

        var race = live.Board.Entries.Where(entry => entry.IsIn && entry.SharksPoints is not null)
            .OrderByDescending(entry => entry.SharksPoints).ToList();
        var best = race.Where(entry => leaders.Contains(entry.EntryId)).ToList();
        AddLostFirst(dues, season, race, best, now);

        // Four or more together is not worth a message.
        foreach (var entry in live.Board.Entries.Where(entry => leaders.Count <= 3
            && leaders.Contains(entry.EntryId) && !_memory.Leaders.Contains(entry.EntryId)))
        {
            var points = PushTexts.Points(entry.SharksPoints ?? 0);
            var others = PushTexts.Names([.. best.Where(other => other.EntryId != entry.EntryId).Select(other => PushTexts.Name(other.TeamName))]);
            var next = race.FirstOrDefault(other => !leaders.Contains(other.EntryId));
            var ahead = next is null ? "" : $", {entry.SharksPoints - next.SharksPoints} ahead of {PushTexts.Name(next.TeamName)}";

            dues.Add(new Due(
                $"first:{season.Season}:{live.GameweekId}:{now.UtcDateTime:yyyy-MM-dd}:{entry.EntryId}", FirstPlace,
                others == "" ? "You're first!" : "Shared lead",
                PushTexts.EndSentence(others == "" ? points + ahead : $"{points} each, with {others}"),
                "/table", LiveIsNew,
                phone => phone.WantsFirstPlace && phone.FplEntryId == entry.EntryId, IsLive: true,
                Alone: PushTexts.EndSentence(others == "" ? $"You are first with {points}{ahead}" : $"You share first place with {others}, on {points}")));
        }

        (_memory.Leaders, _memory.NewLeaders) = (leaders, null);
    }

    // I was first a moment ago, and now somebody else is.
    private void AddLostFirst(
        List<Due> dues, SeasonInfo season, List<LeaderboardEntryDto> race, List<LeaderboardEntryDto> best, DateTimeOffset now)
    {
        if (best.Count is 0 or > 3 || _memory.Leaders!.Count > 3)
        {
            return;
        }

        foreach (var entry in race.Where(entry => _memory.Leaders.Contains(entry.EntryId) && !best.Contains(entry)))
        {
            var place = 1 + race.Count(other => other.SharksPoints > entry.SharksPoints);
            var fact = $"{PushTexts.Names([.. best.Select(other => PushTexts.Name(other.TeamName))])} went past you, "
                + $"{best[0].SharksPoints} to {entry.SharksPoints}. You are {PushTexts.Ordinal(place)} of {race.Count}.";

            dues.Add(new Due(
                $"lost:{season.Season}:{_memory.LeadersGameweek}:{now.UtcDateTime:yyyy-MM-dd}:{entry.EntryId}:{best[0].EntryId}",
                LostFirst, "You lost 1st", fact, "/table", LiveIsNew,
                phone => phone.WantsFirstPlace && phone.FplEntryId == entry.EntryId, IsLive: true));
        }
    }

    private static Due ForAdmins(string name, string title, string body, string url, TimeSpan keepFor) =>
        new(name, "admin", title, body, url, keepFor, phone => phone.IsAdmin && phone.WantsAdminNews);

    // ---- What sort of day it is ---------------------------------------------

    // Today's matches of the newest gameweek, and of the one with its deadline today.
    private async Task<List<FplFixture>> GetTodayAsync(
        SeasonInfo season, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var gameweeks = new List<int>();

        if (season.LatestGameweek > 0 && !season.FinalGameweeks.Contains(season.LatestGameweek))
        {
            gameweeks.Add(season.LatestGameweek);
        }

        // Also just after the deadline, when FPL is closed and still shows the old gameweek.
        gameweeks.AddRange(season.Deadlines
            .Where(item => IsToday(item.Value, now) && !gameweeks.Contains(item.Key))
            .Select(item => item.Key));

        var today = new List<FplFixture>();

        foreach (var gameweek in gameweeks)
        {
            try
            {
                _memory.Fixtures[gameweek] = await _fplApi.GetFixturesAsync(gameweek, cancellationToken);
            }
            catch (FplUnavailableException)
            {
                // The last answer still says which day it is.
            }

            today.AddRange(_memory.Fixtures.GetValueOrDefault(gameweek, [])
                .Where(match => match.KickoffTime is { } time && IsToday(time, now)));
        }

        return today;
    }

    private StoryDay GetStoryDay(List<FplFixture> matches, SeasonInfo season, DateTimeOffset now)
    {
        var hasDeadline = season.Deadlines.Values.Any(deadline => IsToday(deadline, now));
        var most = matches.Count > 0 ? 5 : hasDeadline ? 3 : 2;
        var newest = season.Deadlines.Where(item => item.Value <= now).Select(item => item.Key).DefaultIfEmpty().Max();

        if (matches.Any(match => match.State != "waiting" || match.KickoffTime <= now))
        {
            var isOver = matches.All(match => match.State == "over");

            return new StoryDay(
                !isOver ? StoryMoment.Live : IsAround(matches, now) ? StoryMoment.Wrap : StoryMoment.None, true, most, null, newest);
        }

        // Matches today, and this gameweek has scores from an earlier day.
        var hasScores = matches.Count > 0 && newest == season.LatestGameweek
            && _memory.Fixtures.GetValueOrDefault(newest, []).Any(match => match.State != "waiting");
        int[] hours = hasScores ? [10, 18] : hasDeadline ? [9, 12, 18] : [12, 18];
        var hour = now.UtcDateTime.Hour;

        return hours.Contains(hour)
            ? new StoryDay(hasScores && hour == 10 ? StoryMoment.Morning : StoryMoment.Slot,
                matches.Count > 0, most, RoundDown(now, TimeSpan.FromHours(1)), newest)
            : new StoryDay(StoryMoment.None, matches.Count > 0, most, null, newest);
    }

    private static bool IsBusy(List<FplFixture> matches, SeasonInfo season, DateTimeOffset now) =>
        IsAround(matches, now)
        || IsJustClosed(season, now)
        || season.Next(now)?.Deadline - now <= TimeSpan.FromHours(4);

    // FPL needs up to an hour after the deadline. After six hours it is old news.
    private static bool IsJustClosed(SeasonInfo season, DateTimeOffset now) =>
        season.Deadlines.Values.Any(deadline => deadline <= now && now - deadline < TimeSpan.FromHours(6));

    // From shortly before the first match until well after the last one.
    private static bool IsAround(List<FplFixture> matches, DateTimeOffset now) =>
        matches.Count > 0
        && now >= matches.Min(match => match.KickoffTime)!.Value.AddMinutes(-15)
        && now <= matches.Max(match => match.KickoffTime)!.Value.AddHours(4);

    private static bool IsToday(DateTimeOffset time, DateTimeOffset now) => time.UtcDateTime.Date == now.UtcDateTime.Date;

    private static DateTimeOffset RoundDown(DateTimeOffset time, TimeSpan step) =>
        new(time.UtcTicks - time.UtcTicks % step.Ticks, TimeSpan.Zero);

    // At :00, :15, :30 or :45, so that 12:00 is really 12:00.
    private static TimeSpan UntilCalmLook(DateTimeOffset now) =>
        RoundDown(now, CalmLook) + CalmLook - RoundDown(now, CloseLook);

    // ---- Sending ---------------------------------------------------------------

    // True when a push service refused something, so we must try again.
    private async Task<bool> DeliverAsync(
        List<Due> dues, SeasonInfo season, StoryDay day, DateTimeOffset now, CancellationToken cancellationToken)
    {
        if (dues.Count == 0 && day.Moment == StoryMoment.None)
        {
            return false;
        }

        var phones = await _database.PushPhones.AsNoTracking()
            .Where(phone => phone.IsAdmin || _settings.Mode == PushMode.Everyone)
            .ToListAsync(cancellationToken);

        var offers = await GetOffersAsync(phones, day, now, cancellationToken);
        var chosen = phones.Where(phone =>
            dues.Any(due => due.IsFor(phone)) || offers.GetValueOrDefault(phone.FplEntryId ?? 0) is { Count: > 0 });
        var (count, refused) = (0, 0);

        await Parallel.ForEachAsync(chosen,
            new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = cancellationToken },
            async (phone, token) =>
            {
                try
                {
                    using var scope = _scopes.CreateScope();
                    var database = scope.ServiceProvider.GetRequiredService<AppDbContext>();

                    switch (await SendToAsync(database, phone.Id, dues, offers, season, day, now, token))
                    {
                        case PushResult.Sent:
                            Interlocked.Increment(ref count);
                            break;
                        case PushResult.Refused:
                            Interlocked.Increment(ref refused);
                            break;
                    }
                }
                catch (Exception problem) when (!token.IsCancellationRequested)
                {
                    // One phone must never stop the others.
                    _logger.LogWarning("One phone was left out: {Problem}", problem.GetType().Name);
                }
            });

        if (count > 0)
        {
            _logger.LogInformation("Sent {Count} notifications", count);
        }

        return refused > 0;
    }

    private async Task<Dictionary<int, List<StoryOffer>>> GetOffersAsync(
        List<PushPhone> phones, StoryDay day, DateTimeOffset now, CancellationToken cancellationToken)
    {
        if (day.Moment == StoryMoment.None || phones.Count == 0)
        {
            return [];
        }

        var ids = phones.Select(phone => phone.Id).ToList();
        var midnight = RoundDown(now, TimeSpan.FromDays(1));
        var sent = (await _database.PushSent.AsNoTracking()
            .Where(item => item.SentAt >= midnight && ids.Contains(item.PhoneId))
            .ToListAsync(cancellationToken)).ToLookup(item => item.PhoneId);

        // Only for teams that can still get a story, so we never ask for nothing.
        var teams = phones
            .Where(phone => StoryLimits.HasRoom(phone.Stories, sent[phone.Id].ToList(), day, now))
            .Select(phone => phone.FplEntryId ?? 0)
            .ToHashSet();

        if (await _stories.AskAsync(day.Moment, teams, now, cancellationToken) is not { } offers)
        {
            return [];
        }

        // "You went past" can turn around in a minute. The next check decides.
        static string NameOf(int team, StoryOffer offer) => $"{team}/{offer.Id}";
        var before = _memory.Rivals;
        _memory.Rivals = [.. offers.SelectMany(item =>
            item.Value.Where(offer => offer.Rival is not null).Select(offer => NameOf(item.Key, offer)))];

        return offers.ToDictionary(item => item.Key, item => item.Value
            .Select(offer => offer with { IsSure = offer.Rival is null || before.Contains(NameOf(item.Key, offer)) }).ToList());
    }

    // First we write down what we are going to send, and then we send it. While
    // we write, the row of the phone is locked, so another copy of the API waits
    // and then sees that it is done. If we stop in between, a message is lost.
    // That is better than the same message twice. Only when the push service clearly
    // says no, we take our note away again. Null: there was nothing to send.
    private async Task<PushResult?> SendToAsync(
        AppDbContext database, Guid id, List<Due> dues, Dictionary<int, List<StoryOffer>> offers,
        SeasonInfo season, StoryDay day, DateTimeOffset now, CancellationToken cancellationToken)
    {
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);

        // Read again: the owner can have changed something a moment ago.
        var phone = (await database.PushPhones
            .FromSql($"""SELECT * FROM "PushPhones" WHERE "Id" = {id} FOR UPDATE""")
            .AsNoTracking()
            .ToListAsync(cancellationToken)).SingleOrDefault();

        if (phone is null)
        {
            return null;
        }

        string NameOf(StoryOffer offer)
        {
            // Season stories end with the day of the week, such as "~3". On another
            // day it is still the same story.
            var name = $"story:{season.Season}:{offer.Id.Split('~')[0]}";
            return name.Length <= 200 ? name : name[..200];
        }

        // After many tries we stop with this one message.
        bool IsHopeless(string name) => _memory.Refused.GetValueOrDefault((id, name)) >= MostTries;

        var mine = dues.Where(due => due.IsFor(phone) && !IsHopeless(due.Name)).ToList();
        var myOffers = offers.GetValueOrDefault(phone.FplEntryId ?? 0, []).Where(offer => !IsHopeless(NameOf(offer))).ToList();
        var names = mine.Select(due => due.Name).Concat(myOffers.Select(NameOf)).ToList();
        var midnight = RoundDown(now, TimeSpan.FromDays(1));

        var sent = await database.PushSent.AsNoTracking()
            .Where(item => item.PhoneId == id && (item.SentAt >= midnight || names.Contains(item.Message)))
            .ToListAsync(cancellationToken);

        mine.RemoveAll(due => sent.Any(item => item.Message == due.Name));
        myOffers = OnePerEvent(mine, myOffers, NameOf, phone, sent, midnight, day);

        var isLive = day.Moment != StoryMoment.Slot;
        mine.AddRange(StoryLimits.Choose(myOffers, NameOf, phone.Stories, sent, day, now)
            .GroupBy(offer => offer.Type)
            .Select(group => (First: group.First(), Others: group.Skip(1).ToList()))
            .Select(item => new Due(
                NameOf(item.First), StoryLimits.KindOf(day.Moment, item.First.Type), item.First.Title,
                item.First.Body + Rest(item.First, item.Others),
                item.First.Url ?? $"/stories?story={Uri.EscapeDataString(item.First.Id)}",
                isLive ? LiveIsNew : TimeSpan.FromHours(3), _ => true, isLive, [.. item.Others.Select(NameOf)],
                item.First.Alone is { } alone ? alone + Rest(item.First, item.Others) : null)));

        if (mine.Count == 0)
        {
            return null;
        }

        database.PushSent.AddRange(mine.SelectMany(due => due.Names, (due, name) => new PushSent
        {
            PhoneId = id,
            Message = name,
            Kind = due.Kind,
            FplEntryId = phone.FplEntryId,
            SentAt = now
        }));
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        // A phone that is off must not get it in the night either.
        var untilNight = RoundDown(now, TimeSpan.FromDays(1)).AddHours(NightStarts) - now;
        var keepFor = mine.Min(due => due.KeepFor);
        var result = await _sender.SendAsync(
            phone, Join(mine, now), string.Join("+", mine.Select(due => due.Kind)),
            keepFor < untilNight ? keepFor : untilNight, cancellationToken);

        if (result == PushResult.Gone)
        {
            await database.PushPhones.Where(item => item.Id == id).ExecuteDeleteAsync(cancellationToken);
        }

        if (result == PushResult.Refused)
        {
            // As if it never happened: the next check tries again, and nothing has to wait.
            var refused = mine.SelectMany(due => due.Names).ToList();
            await database.PushSent.Where(item => item.PhoneId == id && refused.Contains(item.Message))
                .ExecuteDeleteAsync(cancellationToken);
            refused.ForEach(name => _memory.Refused.AddOrUpdate((id, name), 1, (_, tries) => tries + 1));
        }

        return result;
    }

    // The other rivals, and what comes after them.
    private static string Rest(StoryOffer first, List<StoryOffer> others) =>
        PushTexts.OtherRivals([.. others.Select(offer => offer.Rival!)]) + (first.End is { } end ? $" {end}" : "");

    // One event is one message. "You're first!" and "You lost 1st" say it best, so the
    // other stories about the same move are not sent. Their names go into the same
    // message, so they do not come later either.
    private List<StoryOffer> OnePerEvent(
        List<Due> mine, List<StoryOffer> offers, Func<StoryOffer, string> nameOf, PushPhone phone,
        List<PushSent> sent, DateTimeOffset midnight, StoryDay day)
    {
        if (phone is { WantsFirstPlace: true, FplEntryId: { } team } && _memory is { NewLeaders: { } newest, Leaders: { } leaders }
            && newest.Contains(team) != leaders.Contains(team))
        {
            // I just became first, or lost it, and the next check decides. Until then
            // nothing about first place, and not yet the last message of the day.
            offers = day.Moment == StoryMoment.Wrap ? [] : [.. offers.Where(offer => !IsAboutTheLead(offer))];
        }

        var at = mine.FindIndex(due => due.Kind is FirstPlace or LostFirst);

        if (at >= 0)
        {
            var isFirst = mine[at].Kind == FirstPlace;
            var same = offers.Where(offer => offer.Type == (isFirst ? "my-passed" : "passed-me") || (isFirst && offer.Type == "my-first")).ToList();
            // Without the ones that were in an earlier message.
            mine[at] = mine[at] with { More = [.. same.Select(nameOf).Except(sent.Select(item => item.Message))] };
            offers = [.. offers.Except(same)];
        }

        if (at >= 0 || sent.Any(item => item.SentAt >= midnight && item.Kind is FirstPlace or LostFirst))
        {
            offers = [.. offers.Where(offer => !IsAboutTheLead(offer))];
        }

        return [.. offers.Where(offer => offer.IsSure)];
    }

    private static bool IsAboutTheLead(StoryOffer offer) => offer.Type is "lead-change" or "fallen-leader";

    // Things that happen together are one message. The first one is the biggest. What
    // can still change comes last, with the time at the end of the message.
    private static PushMessage Join(List<Due> dues, DateTimeOffset now)
    {
        List<Due> all = [.. dues.OrderBy(due => due.IsLive)];
        var end = all[^1].IsLive ? $" Not final, {now.UtcDateTime:HH:mm}." : "";

        return new PushMessage(
            all[0].Title,
            string.Join("\n", all.Skip(1).Select(due => $"Also: {due.Alone ?? due.Body}").Prepend(all[0].Body)) + end,
            all[0].Url,
            all[0].Name);
    }

    private async Task LookForTablesAsync(CancellationToken cancellationToken)
    {
        var before = _settings.HasTables;
        _settings.HasTables = await _database.Database
            .SqlQuery<bool>($"""
                SELECT to_regclass('"PushPhones"') IS NOT NULL AND to_regclass('"PushSent"') IS NOT NULL AS "Value"
                """)
            .SingleAsync(cancellationToken);

        if (before && !_settings.HasTables)
        {
            _logger.LogWarning("Notifications wait for their tables. Run part-e.sql");
        }
    }
}
