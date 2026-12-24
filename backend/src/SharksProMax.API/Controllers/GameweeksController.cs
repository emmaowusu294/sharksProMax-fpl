using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Live;
using SharksProMax.Infrastructure.Members;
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
    private readonly LiveService _liveService;
    private readonly EntryService _entryService;

    public GameweeksController(
        IFplService fplService,
        LeaderboardService leaderboardService,
        LiveService liveService,
        EntryService entryService)
    {
        _fplService = fplService;
        _leaderboardService = leaderboardService;
        _liveService = liveService;
        _entryService = entryService;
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

    // What is happening right now. "No content" means that live stories are
    // switched off or cannot be made, and the website uses its other stories.
    [HttpGet("live")]
    public async Task<ActionResult<LiveDto>> GetLive(CancellationToken cancellationToken)
    {
        var live = await _liveService.GetAsync(cancellationToken);

        return live is null ? NoContent() : Ok(live);
    }

    // Who is in for the gameweek that comes next. Only for looking: changing
    // the list still needs an admin.
    [HttpGet("next/entries")]
    public async Task<ActionResult<NextEntries>> GetNextEntries(
        CancellationToken cancellationToken) =>
        Ok(await _entryService.GetNextAsync(cancellationToken));

    [HttpGet("leaderboard")]
    public async Task<ActionResult<GameweekLeaderboardDto>> GetNewestLeaderboard(
        CancellationToken cancellationToken)
    {
        var board = await GetBoardAsync(null, cancellationToken);

        return board is null ? NotFound(NothingYet) : Ok(board);
    }

    [HttpGet("{gameweek:int}/leaderboard")]
    public async Task<ActionResult<GameweekLeaderboardDto>> GetLeaderboard(
        int gameweek,
        CancellationToken cancellationToken)
    {
        var board = await GetBoardAsync(gameweek, cancellationToken);

        return board is null ? NotFound(NothingYet) : Ok(board);
    }

    private async Task<GameweekLeaderboardDto?> GetBoardAsync(
        int? gameweek,
        CancellationToken cancellationToken)
    {
        GameweekLeaderboardDto? board = null;

        try
        {
            board = await _leaderboardService.GetGameweekAsync(gameweek, cancellationToken);
        }
        catch (FplUnavailableException) when (
            _liveService.GetKeptBoard(gameweek, null) is not null)
        {
            // Carry on below with the scores we kept.
        }

        return board is null or { IsSavedCopy: true }
            ? _liveService.GetKeptBoard(gameweek, board) ?? board
            : board;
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
