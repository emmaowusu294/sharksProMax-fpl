using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/fpl")]
public class FplController : ControllerBase
{
    private readonly IFplService _fplService;

    public FplController(IFplService fplService)
    {
        _fplService = fplService;
    }

    [HttpGet("managers")]
    public async Task<ActionResult<IReadOnlyList<FplLeagueManagerDto>>>
        GetLeagueManagers(
            CancellationToken cancellationToken)
    {
        var managers = await _fplService.GetLeagueManagersAsync(
            cancellationToken);

        return Ok(managers);
    }
}