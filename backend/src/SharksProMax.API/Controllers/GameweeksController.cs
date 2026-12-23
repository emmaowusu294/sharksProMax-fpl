using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/gameweeks")]
public class GameweeksController : ControllerBase
{
    // Other controllers use these too.
    public const int FirstGameweek = 1;
    public const int LastGameweek = 38;

    private static readonly object NothingYet =
        new { message = "There are no scores for this yet." };

    private readonly IFplService _fplService;
    private readonly LeaderboardService _leaderboardService;

    public GameweeksController(
        IFplService fplService,
        LeaderboardService leaderboardService)
    {
        _fplService = fplService;
        _leaderboardService = leaderboardService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<GameweekDto>>> GetGameweeks(
        CancellationToken cancellationToken)
    {
        return Ok(await _fplService.GetGameweeksAsync(cancellationToken));
    }

    [HttpGet("current")]
    public async Task<ActionResult<GameweekStatusDto>> GetCurrentGameweek(
        CancellationToken cancellationToken)
    {
        return Ok(await _fplService.GetCurrentGameweekAsync(cancellationToken));
    }

    [HttpGet("leaderboard")]
    public async Task<ActionResult<GameweekLeaderboardDto>> GetNewestLeaderboard(
        CancellationToken cancellationToken)
    {
        var board = await _leaderboardService.GetGameweekAsync(null, cancellationToken);

        return board is null ? NotFound(NothingYet) : Ok(board);
    }

    [HttpGet("{gameweek:int}/leaderboard")]
    public async Task<ActionResult<GameweekLeaderboardDto>> GetLeaderboard(
        int gameweek,
        CancellationToken cancellationToken)
    {
        var board = await _leaderboardService.GetGameweekAsync(gameweek, cancellationToken);

        return board is null ? NotFound(NothingYet) : Ok(board);
    }

    [HttpGet("{gameweek:int}/fixtures")]
    public async Task<ActionResult<IReadOnlyList<FixtureDto>>> GetFixtures(
        int gameweek,
        CancellationToken cancellationToken)
    {
        // Stop bad numbers here, before we bother FPL with them.
        if (gameweek is < FirstGameweek or > LastGameweek)
        {
            return BadRequest(new
            {
                message = $"Gameweek must be from {FirstGameweek} to {LastGameweek}."
            });
        }

        return Ok(await _fplService.GetFixturesAsync(gameweek, cancellationToken));
    }
}
