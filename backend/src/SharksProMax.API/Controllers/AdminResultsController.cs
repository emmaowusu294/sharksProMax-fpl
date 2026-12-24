using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.API.Controllers;

[ApiController]
[Authorize]
[Route("api/admin/results")]
public class AdminResultsController : ControllerBase
{
    private readonly ResultSaver _resultSaver;
    private readonly CorrectionFinder _corrections;

    public AdminResultsController(ResultSaver resultSaver, CorrectionFinder corrections)
    {
        _resultSaver = resultSaver;
        _corrections = corrections;
    }

    // Which finished gameweeks are saved, and which still have gaps.
    [HttpGet]
    public async Task<ActionResult<List<SavedGameweek>>> GetStatus(
        CancellationToken cancellationToken) =>
        Ok(await _resultSaver.GetStatusAsync(cancellationToken));

    // Saves one gameweek. The admin button calls this once for each finished
    // gameweek, so no single request takes too long.
    [HttpPost("{gameweek:int:range(1,38)}")]
    public async Task<ActionResult<SavedGameweek>> Save(
        int gameweek,
        CancellationToken cancellationToken)
    {
        var result = await _resultSaver.SaveAsync(gameweek, cancellationToken);

        return result is null
            ? Conflict(new { message = "FPL has not marked this gameweek final yet." })
            : Ok(result);
    }

    // Finished gameweeks that FPL changed after we saved them.
    [HttpGet("corrections")]
    public async Task<ActionResult<IReadOnlyList<Correction>>> GetCorrections(
        CancellationToken cancellationToken) =>
        Ok(await _corrections.FindAsync(cancellationToken));

    // Replaces the saved scores and pitches of one gameweek with what FPL says
    // now. Everything else on this page only adds what is missing.
    [HttpPost("{gameweek:int:range(1,38)}/again")]
    public async Task<ActionResult> SaveAgain(
        int gameweek,
        CancellationToken cancellationToken) =>
        await _resultSaver.SaveAgainAsync(gameweek, cancellationToken) switch
        {
            SaveAgainResult.Saved => Ok(new { message = $"Gameweek {gameweek} is saved again." }),
            SaveAgainResult.NotFinal => Conflict(
                new { message = "FPL has not marked this gameweek final yet." }),
            _ => StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "FPL did not give us everything, so nothing was changed. Please try again." })
        };
}
