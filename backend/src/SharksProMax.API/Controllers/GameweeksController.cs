using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Application.Payments.Services;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/gameweeks")]
public class GameweeksController : ControllerBase
{
    private readonly IFplService _fplService;
    private readonly PaymentService _paymentService;

    public GameweeksController(
        IFplService fplService,
        PaymentService paymentService)
    {
        _fplService = fplService;
        _paymentService = paymentService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<GameweekDto>>> GetGameweeks(
        CancellationToken cancellationToken)
    {
        var gameweeks = await _fplService.GetGameweeksAsync(
            cancellationToken);

        return Ok(gameweeks);
    }

    [HttpGet("current")]
    public async Task<IActionResult> GetCurrentGameweek(
        CancellationToken cancellationToken)
    {
        var gameweek = await _fplService.GetNextGameweekAsync(
            cancellationToken);

        return Ok(new
        {
            id = gameweek,
            name = $"Gameweek {gameweek.Id}"
        });
    }

    [HttpGet("entry-status")]
    public async Task<ActionResult<EntryStatusDto>> GetEntryStatus(
    CancellationToken cancellationToken)
    {
        var status = await _fplService.GetEntryStatusAsync(
            cancellationToken);

        return Ok(status);
    }

    [HttpGet("summary")]
    public async Task<ActionResult<IReadOnlyList<GameweekSummaryDto>>>
        GetGameweekSummary(
            CancellationToken cancellationToken)
    {
        var summaries =
            await _paymentService.GetGameweekSummariesAsync(
                cancellationToken);

        return Ok(summaries);
    }
}