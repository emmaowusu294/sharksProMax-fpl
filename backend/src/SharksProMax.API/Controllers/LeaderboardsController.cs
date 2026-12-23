using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.API.Controllers;

// Leaderboards that add up more than one gameweek.
[ApiController]
[Route("api/leaderboards")]
public class LeaderboardsController : ControllerBase
{
    private readonly LeaderboardService _leaderboardService;

    public LeaderboardsController(LeaderboardService leaderboardService)
    {
        _leaderboardService = leaderboardService;
    }

    [HttpGet("season")]
    public Task<ActionResult<PeriodLeaderboardDto>> GetSeason(
        CancellationToken cancellationToken) =>
        GetAsync(null, cancellationToken);

    // For example /api/leaderboards/months/december
    [HttpGet("months/{month}")]
    public Task<ActionResult<PeriodLeaderboardDto>> GetMonth(
        string month,
        CancellationToken cancellationToken) =>
        GetAsync(month, cancellationToken);

    private async Task<ActionResult<PeriodLeaderboardDto>> GetAsync(
        string? month,
        CancellationToken cancellationToken)
    {
        var board = await _leaderboardService.GetPeriodAsync(month, cancellationToken);

        return board is null
            ? NotFound(new { message = "There are no scores for this yet." })
            : Ok(board);
    }
}
