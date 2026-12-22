using System.Collections.Concurrent;
using System.Net;
using System.Text;

namespace SharksProMax.Integration.Tests;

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

        if (IsDown || (BrokenPath is not null && path.Contains(BrokenPath)))
        {
            return new HttpResponseMessage(HttpStatusCode.ServiceUnavailable);
        }

        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(Answer(path), Encoding.UTF8, "application/json")
        };
    }

    private string Answer(string path)
    {
        var final = IsFinal ? "true" : "false";

        if (path.Contains("bootstrap"))
        {
            return $$"""
            {"events":[
              {"id":5,"is_current":true,"is_next":false,"deadline_time":"2026-09-01T10:00:00Z","finished":{{final}},"data_checked":{{final}}},
              {"id":6,"is_current":false,"is_next":true,"deadline_time":"2026-09-08T10:00:00Z","finished":false,"data_checked":false}],
             "teams":[{"id":1,"code":3,"name":"Arsenal","short_name":"ARS"},{"id":2,"code":6,"name":"Spurs","short_name":"TOT"}],
             "elements":[{"id":10,"web_name":"Saka","opta_code":"p1","team":1}]}
            """;
        }

        if (path.Contains("standings"))
        {
            var people = Enumerable.Range(1, 9).Select(id =>
                $$"""{"entry":{{id}},"player_name":"Manager {{id}}","entry_name":"Team {{id}}"}""");

            return $$"""{"standings":{"has_next":false,"page":1,"results":[{{string.Join(",", people)}}] } }""";
        }

        if (path.Contains("fixtures"))
        {
            return """[{"id":1,"event":5,"team_h":1,"team_a":2,"kickoff_time":"2026-09-01T12:00:00Z","started":true,"finished":false,"stats":[{"identifier":"goals_scored","h":[{"element":10,"value":2}],"a":[]}]}]""";
        }

        // Every player 1 to 15 scored as many points as their ID.
        if (path.Contains("/live/"))
        {
            var players = Enumerable.Range(1, 15).Select(id =>
                $$"""{"id":{{id}},"stats":{"total_points":{{id}} } }""");

            return $$"""{"elements":[{{string.Join(",", players)}}]}""";
        }

        // Manager 1 tripled the vice-captain, player 9.
        // Manager 2 played Bench Boost.
        if (path.Contains("/picks/"))
        {
            var tripled = path.Contains("/entry/1/") ? 9 : 0;

            var picks = Enumerable.Range(1, 15).Select(id =>
                $$"""{"element":{{id}},"position":{{id}},"multiplier":{{(id == tripled ? 3 : 1)}},"is_captain":{{(id == 8 ? "true" : "false")}},"is_vice_captain":{{(id == 9 ? "true" : "false")}}}""");

            return $$"""{"picks":[{{string.Join(",", picks)}}]}""";
        }

        // Points for gameweek 5: manager 1 has 100, manager 2 has 101, and so on.
        var entry = int.Parse(path.Split('/')[3]);
        var chip = entry switch { 1 => "3xc", 2 => "bboost", 3 => "wildcard", 4 => "freehit", _ => null };
        var cost = entry is 1 or 5 ? 4 : 0;
        var chips = chip is null ? "" : $$"""{"name":"{{chip}}","event":5,"time":"2026-09-01T09:00:00Z"}""";

        return $$"""{"current":[{"event":5,"points":{{99 + entry}},"event_transfers":3,"event_transfers_cost":{{cost}}}],"chips":[{{chips}}]}""";
    }
}
