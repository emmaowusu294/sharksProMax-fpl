using System.Collections.Concurrent;
using System.Net;
using System.Text;
using System.Text.Json;

namespace SharksProMax.Integration.Tests;

public record FakeTeam(int Id, string Person, string Name);

// Pretends to be the FPL website, so tests never use the internet.
public class FakeFpl : HttpMessageHandler
{
    private int _running;

    public ConcurrentQueue<string> Calls { get; } = new();
    public int MostAtOnce { get; private set; }

    // Tests can change these.
    public bool IsDown { get; set; }
    public bool IsFinal { get; set; } = true;
    public string? BrokenPath { get; set; }

    // For the live tests: teams with their transfer cost, and two matches.
    // Players 1 to 8 played on Tuesday, players 9 to 15 play on Wednesday.
    public bool HasLiveTeams { get; set; }
    public string? MissingPath { get; set; }

    // For the saved pitches: every score is really the sum of the players, and
    // the chips are only played in gameweek 5. Use it with HasLiveTeams.
    public bool AddsUp { get; set; }

    // Extra points for a player, as when FPL corrects a gameweek later.
    public Dictionary<int, int> Extra { get; } = [];

    // The home club of the one match, when there are no live teams.
    public int HomeClub { get; set; } = 1;

    // Everybody in the league table, and the teams that joined since the last
    // gameweek. Like the real FPL, it sends 50 of each at a time.
    public List<FakeTeam> League { get; set; } =
        [.. Enumerable.Range(1, 9).Select(id => new FakeTeam(id, $"Manager {id}", $"Team {id}"))];
    public List<FakeTeam> Newcomers { get; set; } = [];

    // Teams whose own page on FPL says that they are not in our league.
    public HashSet<int> NotInLeague { get; } = [];

    // A player whose club FPL does not tell us, as for some who moved.
    public int? PlayerWithoutClub { get; set; }

    // The newest gameweek. There is always one more to come, and at least 6.
    public int Current { get; set; } = 5;

    // Gameweek 5 points for a manager, when a test needs a special number.
    public Dictionary<int, int> Points { get; } = [];

    // The second live match: "waiting", "playing" or "over".
    // The first match of gameweek 6, when a test needs one.
    public DateTimeOffset? NextKickOff { get; set; }

    public string SecondMatch { get; set; } = "playing";
    public DateTimeOffset SecondKickOff { get; set; } = new(2026, 9, 2, 9, 0, 0, TimeSpan.Zero);

    public int CountCalls(string text) => Calls.Count(call => call.Contains(text));

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        var path = request.RequestUri!.PathAndQuery;
        Calls.Enqueue(path);

        lock (this)
        {
            MostAtOnce = Math.Max(MostAtOnce, ++_running);
        }

        // A short wait, so calls made together really do overlap.
        await Task.Delay(30, cancellationToken);

        lock (this)
        {
            _running--;
        }

        if (MissingPath is not null && path.Contains(MissingPath))
        {
            return new HttpResponseMessage(HttpStatusCode.NotFound);
        }

        if (IsDown || (BrokenPath is not null && path.Contains(BrokenPath)))
        {
            return new HttpResponseMessage(HttpStatusCode.ServiceUnavailable);
        }

        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(Answer(path), Encoding.UTF8, "application/json")
        };
    }

    private int PlayerPoints(int id) => id + Extra.GetValueOrDefault(id);

    private static int GetPage(string path, string name)
    {
        var value = path.Split(name + "=").ElementAtOrDefault(1)?.Split('&')[0];

        return value is null ? 1 : int.Parse(value);
    }

    private static object MakePage(List<FakeTeam> teams, int page, Func<FakeTeam, object> write) => new
    {
        page,
        has_next = teams.Count > page * 50,
        results = teams.Skip((page - 1) * 50).Take(50).Select(write)
    };

    private string Answer(string path)
    {
        if (path.Contains("bootstrap"))
        {
            // Gameweeks 1 to 4 are final, 5 is the current one, 6 is next.
            var events = Enumerable.Range(1, Current <= 6 ? 6 : Current + 1).Select(id =>
            {
                var isDone = id < Current || (id == Current && IsFinal) ? "true" : "false";
                // 5 August, then every week. Gameweek 5 and later start on 1 September.
                var day = id < 5 ? new DateTime(2026, 8, id * 7 - 2) : new DateTime(2026, 9, 1).AddDays((id - 5) * 7);
                var deadline = $"{day:yyyy-MM-dd}T10:00:00Z";

                return $$"""{"id":{{id}},"is_current":{{(id == Current ? "true" : "false")}},"is_next":{{(id == Current + 1 ? "true" : "false")}},"deadline_time":"{{deadline}}","finished":{{isDone}},"data_checked":{{isDone}}}""";
            });

            var players = Enumerable.Range(1, 15).Select(id =>
                $$"""{"id":{{id}},"web_name":"Player {{id}}","opta_code":"p{{id}}","team":{{(id == PlayerWithoutClub ? 99 : 1)}}}""");

            return $$"""
            {"events":[{{string.Join(",", events)}}],
             "phases":[{"name":"Overall","start_event":1,"stop_event":38},{"name":"August","start_event":1,"stop_event":3},{"name":"September","start_event":4,"stop_event":{{(Current <= 6 ? 6 : Current + 1)}}},{"name":"Festive Fixtures","start_event":2,"stop_event":5}],
             "teams":[{"id":1,"code":3,"name":"Arsenal","short_name":"ARS"},{"id":2,"code":6,"name":"Spurs","short_name":"TOT"}],
             "elements":[{{string.Join(",", players)}}]}
            """;
        }

        if (path.Contains("standings"))
        {
            return JsonSerializer.Serialize(new
            {
                standings = MakePage(League, GetPage(path, "page_standings"), team => new
                {
                    entry = team.Id, player_name = team.Person, entry_name = team.Name
                }),
                new_entries = MakePage(Newcomers, GetPage(path, "page_new_entries"), team => new
                {
                    entry = team.Id, player_first_name = team.Person, player_last_name = "", entry_name = team.Name
                })
            });
        }

        if (NextKickOff is { } kickOff && path.Contains("fixtures") && path.Contains("event=6"))
        {
            return $$"""[{"id":3,"event":6,"team_h":1,"team_a":2,"kickoff_time":"{{kickOff:yyyy-MM-ddTHH:mm:ssZ}}","started":false,"finished":false,"stats":[]}]""";
        }

        if (path.Contains("fixtures") && HasLiveTeams)
        {
            return $$"""
            [{"id":1,"event":5,"team_h":1,"team_a":2,"kickoff_time":"2026-09-01T12:00:00Z","started":true,"finished":false,"finished_provisional":true,"team_h_score":1,"team_a_score":0,"stats":[]},
             {"id":2,"event":5,"team_h":2,"team_a":1,"kickoff_time":"{{SecondKickOff:yyyy-MM-ddTHH:mm:ssZ}}","started":{{(SecondMatch == "waiting" ? "false" : "true")}},"finished":false,"finished_provisional":{{(SecondMatch == "over" ? "true" : "false")}},"team_h_score":0,"team_a_score":0,"stats":[]}]
            """;
        }

        if (path.Contains("fixtures"))
        {
            return $$"""[{"id":1,"event":5,"team_h":{{HomeClub}},"team_a":{{3 - HomeClub}},"kickoff_time":"2026-09-01T12:00:00Z","started":true,"finished":false,"stats":[{"identifier":"goals_scored","h":[{"element":10,"value":2}],"a":[]}]}]""";
        }

        // Every player 1 to 15 scored as many points as their ID.
        if (path.Contains("/live/"))
        {
            var players = Enumerable.Range(1, 15).Select(id =>
                $$"""{"id":{{id}},"stats":{"total_points":{{PlayerPoints(id)}} },"explain":[{"fixture":{{(id <= 8 || !HasLiveTeams ? 1 : 2)}},"stats":[{"identifier":"minutes","value":90,"points":2},{"identifier":"goals_scored","value":1,"points":{{PlayerPoints(id) - 2}}}]}]}""");

            return $$"""{"elements":[{{string.Join(",", players)}}]}""";
        }

        // Manager 1 tripled the vice-captain, player 9.
        // Manager 2 played Bench Boost.
        if (path.Contains("/picks/"))
        {
            var hasChips = !AddsUp || path.Contains("/event/5/");
            var tripled = hasChips && path.Contains("/entry/1/") ? 9 : 0;

            var picks = Enumerable.Range(1, 15).Select(id =>
                $$"""{"element":{{id}},"position":{{id}},"multiplier":{{(id == tripled ? 3 : 1)}},"is_captain":{{(id == 8 ? "true" : "false")}},"is_vice_captain":{{(id == 9 ? "true" : "false")}}}""");

            if (HasLiveTeams)
            {
                // A real team: the bench counts 0 times, unless it is boosted.
                var isBoosted = hasChips && path.Contains("/entry/2/");
                picks = Enumerable.Range(1, 15).Select(id =>
                    $$"""{"element":{{id}},"position":{{id}},"multiplier":{{(id == tripled ? 3 : id > 11 && !isBoosted ? 0 : id == 8 && tripled == 0 ? 2 : 1)}},"is_captain":{{(id == 8 ? "true" : "false")}},"is_vice_captain":{{(id == 9 ? "true" : "false")}}}""");
                var active = tripled > 0 ? "\"3xc\"" : isBoosted ? "\"bboost\"" : "null";

                return $$"""{"active_chip":{{active}},"entry_history":{"event_transfers_cost":{{(tripled > 0 ? 4 : 0)}}},"picks":[{{string.Join(",", picks)}}],"automatic_subs":[{"element_in":11,"element_out":12}]}""";
            }

            return $$"""{"picks":[{{string.Join(",", picks)}}]}""";
        }

        // The page of one team, with its leagues.
        if (path.Split('/') is ["", "api", "entry", var teamId, ""])
        {
            var leagues = NotInLeague.Contains(int.Parse(teamId)) ? """{"id":314}""" : """{"id":314},{"id":1289160}""";

            return $$"""{"id":{{teamId}},"leagues":{"classic":[{{leagues}}],"h2h":[]} }""";
        }

        // Points for gameweek 5: manager 1 has 100, manager 2 has 101, and so on.
        var entry = int.Parse(path.Split('/')[3]);
        var chip = entry switch { 1 => "3xc", 2 => "bboost", 3 => "wildcard", 4 => "freehit", _ => null };
        var cost = entry is 1 or 5 ? 4 : 0;
        var chips = chip is null ? "" : $$"""{"name":"{{chip}}","event":5,"time":"2026-09-01T09:00:00Z"}""";

        var points = Points.GetValueOrDefault(entry, 99 + entry);

        if (AddsUp)
        {
            // The first 11, and player 8 twice.
            var team = Enumerable.Range(1, 11).Append(8).Sum(PlayerPoints);
            points = entry switch
            {
                1 => team - PlayerPoints(8) + 2 * PlayerPoints(9),
                2 => team + Enumerable.Range(12, 4).Sum(PlayerPoints),
                _ => team
            };
            cost = entry is 1 ? 4 : 0;
        }

        // Earlier weeks are simple: 50 points plus the manager's number.
        // Manager 8 started their FPL team in gameweek 3.
        var weeks = Enumerable.Range(1, 4)
            .Where(week => entry != 8 || week >= 3)
            .Select(week => $$"""{"event":{{week}},"points":{{(AddsUp ? Enumerable.Range(1, 11).Append(8).Sum(PlayerPoints) : 50 + entry)}},"event_transfers_cost":0}""")
            .Append($$"""{"event":5,"points":{{points}},"event_transfers":3,"event_transfers_cost":{{cost}}}""")
            .Concat(Enumerable.Range(6, Math.Max(0, Current - 5))
                .Select(week => $$"""{"event":{{week}},"points":{{Enumerable.Range(1, 11).Append(8).Sum(PlayerPoints)}},"event_transfers_cost":0}"""));

        return $$"""{"current":[{{string.Join(",", weeks)}}],"chips":[{{chips}}]}""";
    }
}
