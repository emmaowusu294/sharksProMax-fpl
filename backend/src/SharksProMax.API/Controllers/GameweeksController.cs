using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Live;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Results;
using SharksProMax.Infrastructure.Teams;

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
    private readonly TeamService _teamService;

    public GameweeksController(
        IFplService fplService,
        LeaderboardService leaderboardService,
        LiveService liveService,
        EntryService entryService,
        TeamService teamService)
    {
        _fplService = fplService;
        _leaderboardService = leaderboardService;
        _liveService = liveService;
        _entryService = entryService;
        _teamService = teamService;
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

    // The players of one team, or of two teams to compare. Without a gameweek
    // you get the newest one. "No content" means that live data
    // is switched off and this gameweek is not saved.
    [HttpGet("teams")]
    [HttpGet("{gameweek:int}/teams")]
    public async Task<ActionResult<TeamsDto>> GetTeams(
        int? gameweek,
        [FromQuery] int[] entryIds,
        CancellationToken cancellationToken)
    {
        if (entryIds.Length is < 1 or > 2)
        {
            return BadRequest(new { message = "Ask for one or two teams." });
        }

        var answer = await _teamService.GetAsync(entryIds, gameweek, cancellationToken);

        if (answer.IsSwitchedOff)
        {
            return NoContent();
        }

        return answer.Teams is null
            ? NotFound(new { message = "There is no team to show for this gameweek." })
            : Ok(answer.Teams);
    }

    // How many of our teams had each player. "No content" means that we cannot
    // tell right now, and the website then leaves out one kind of story.
    [HttpGet("{gameweek:int}/owners")]
    public async Task<ActionResult<OwnersDto>> GetOwners(
        int gameweek,
        CancellationToken cancellationToken)
    {
        return await _teamService.GetOwnersAsync(gameweek, cancellationToken) is { } owners
            ? Ok(owners)
            : NoContent();
    }

    private async Task<GameweekLeaderboardDto?> GetBoardAsync(
        int? gameweek,
        CancellationToken cancellationToken)
    {
        try
        {
            var board = await _leaderboardService.GetGameweekAsync(gameweek, cancellationToken);

            return board is null or { IsSavedCopy: true }
                ? await _liveService.GetKeptBoardAsync(gameweek, board, cancellationToken) ?? board
                : board;
        }
        catch (FplUnavailableException)
        {
            // Nothing is saved. Maybe we still have the scores in memory.
            if (await _liveService.GetKeptBoardAsync(gameweek, null, cancellationToken) is { } kept)
            {
                return kept;
            }

            throw;
        }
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
