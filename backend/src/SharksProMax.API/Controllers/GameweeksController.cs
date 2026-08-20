using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/gameweeks")]
public class GameweeksController : ControllerBase
{
    private readonly IFplService _fplService;

    public GameweeksController(IFplService fplService)
    {
        _fplService = fplService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<GameweekDto>>> GetGameweeks(
        CancellationToken cancellationToken)
    {
        var gameweeks = await _fplService.GetGameweeksAsync(
            cancellationToken);

        return Ok(gameweeks);
    }
}