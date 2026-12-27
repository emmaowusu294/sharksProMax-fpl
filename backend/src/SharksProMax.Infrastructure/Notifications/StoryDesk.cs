using System.Net.Http.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace SharksProMax.Infrastructure.Notifications;

// One story that the website offers for one team, the best one first.
public record StoryOffer(string Id, string Type, string Title, string Body, double Score);

// Asks our website for stories. All the story rules live there, in one place.
public class StoryDesk
{
    // The website knows us by the key that it uses for its own calls to us.
    public const string KeyHeader = "X-Sharks-Proxy-Key";

    private readonly HttpClient _http;
    private readonly IConfiguration _configuration;
    private readonly ILogger<StoryDesk> _logger;

    public StoryDesk(HttpClient http, IConfiguration configuration, ILogger<StoryDesk> logger)
    {
        _http = http;
        _configuration = configuration;
        _logger = logger;
    }

    private record Answer(Dictionary<int, List<StoryOffer>> Teams);

    // Team 0 is a phone where nobody picked a team. Null: no stories now.
    public async Task<IReadOnlyDictionary<int, List<StoryOffer>>?> AskAsync(
        StoryMoment moment, IReadOnlyCollection<int> teams, DateTimeOffset now, CancellationToken cancellationToken)
    {
        if (teams.Count == 0 || moment == StoryMoment.None)
        {
            return null;
        }

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "push-stories")
            {
                Content = JsonContent.Create(new { moment = moment.ToString().ToLowerInvariant(), teams, now })
            };
            request.Headers.Add(KeyHeader, _configuration["Proxy:Secret"]);

            using var response = await _http.SendAsync(request, cancellationToken);
            response.EnsureSuccessStatusCode();

            return (await response.Content.ReadFromJsonAsync<Answer>(cancellationToken))?.Teams;
        }
        catch (Exception problem) when (!cancellationToken.IsCancellationRequested)
        {
            // Stories are an extra. The other messages still go out.
            _logger.LogWarning("The website gave no stories: {Problem}", problem.GetType().Name);
            return null;
        }
    }
}
