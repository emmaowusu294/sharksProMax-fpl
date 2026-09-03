namespace SharksProMax.Application.Fpl.DTOs;

public class FixtureDto
{
    public int Id { get; set; }

    public int Gameweek { get; set; }

    public int HomeTeamId { get; set; }

    public string HomeTeamName { get; set; } = string.Empty;

    public string HomeTeamShortName { get; set; } = string.Empty;

    public string HomeTeamBadgeUrl { get; set; } = string.Empty;

    public int AwayTeamId { get; set; }

    public string AwayTeamName { get; set; } = string.Empty;

    public string AwayTeamShortName { get; set; } = string.Empty;

    public string AwayTeamBadgeUrl { get; set; } = string.Empty;

    public int? HomeScore { get; set; }

    public int? AwayScore { get; set; }

    public DateTimeOffset? KickoffTime { get; set; }

    public bool Started { get; set; }

    public bool Finished { get; set; }

    public bool FinishedProvisional { get; set; }

    public int Minutes { get; set; }

    public List<FixtureEventDto> Events { get; set; } = [];
}