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

    public AdminResultsController(ResultSaver resultSaver)
    {
        _resultSaver = resultSaver;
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
}
