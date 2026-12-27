using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Results;
using SharksProMax.Infrastructure.Stories;

namespace SharksProMax.API.Controllers;

// Looking back at a whole season.
[ApiController]
[Route("api/seasons")]
public class SeasonsController : ControllerBase
{
    private readonly SeasonArchive _archive;
    private readonly SeasonMemory _memory;
    private readonly FactsVersion _facts;

    public SeasonsController(SeasonArchive archive, SeasonMemory memory, FactsVersion facts)
    {
        _archive = archive;
        _memory = memory;
        _facts = facts;
    }

    // Every winner. Without a season you get the newest one with results.
    // For example /api/seasons/winners?season=2026/27
    [HttpGet("winners")]
    public async Task<ActionResult<WinnersDto>> GetWinners(
        [FromQuery] string? season,
        CancellationToken cancellationToken)
    {
        var winners = await _archive.GetWinnersAsync(season, cancellationToken);

        return winners is null
            ? NotFound(new { message = "There are no winners for this season yet." })
            : Ok(winners);
    }

    // Changes after every change of members, entries or saved scores. The website
    // asks for it on every visit, so it never shows stories from before a change.
    [HttpGet("facts-version")]
    public async Task<ActionResult> GetFactsVersion() =>
        Ok(new { version = await _facts.GetAsync() });

    // Last season's top 3. "No content" means that a season is being played.
    [HttpGet("break")]
    public async Task<ActionResult<SeasonBreakDto>> GetBreak(
        CancellationToken cancellationToken)
    {
        var pause = await _archive.GetBreakAsync(cancellationToken);

        return pause is null ? NoContent() : Ok(pause);
    }

    // What the season stories are made of: every saved team of this season.
    // "No content" means that they are switched off, or that nothing is saved.
    [HttpGet("memory")]
    public async Task<ActionResult<SeasonMemoryDto>> GetMemory()
    {
        return await _memory.GetAsync() is { } memory ? Ok(memory) : NoContent();
    }

    // A small answer that says if there is a newer memory.
    [HttpGet("memory/version")]
    public async Task<ActionResult<SeasonMemoryVersionDto>> GetMemoryVersion()
    {
        return await _memory.GetVersionAsync() is { } version ? Ok(version) : NoContent();
    }
}
