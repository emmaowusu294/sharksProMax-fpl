using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/gameweeks")]
public class GameweeksController : ControllerBase
{
    private const int FirstGameweek = 1;
    private const int LastGameweek = 38;

    private readonly IFplService _fplService;
    private readonly ILeaderboardService _leaderboardService;

    public GameweeksController(
        IFplService fplService,
        ILeaderboardService leaderboardService)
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
    public async Task<ActionResult<GameweekLeaderboardDto>> GetLeaderboard(
        CancellationToken cancellationToken)
    {
        return Ok(await _leaderboardService.GetCurrentAsync(cancellationToken));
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
