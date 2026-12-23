using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SharksProMax.Infrastructure.Members;

namespace SharksProMax.API.Controllers;

// MemberIds is everyone who should be in after saving.
public record SaveEntriesRequest(
    [Required] List<Guid> MemberIds,
    bool ConfirmLateChange);

// Who is in for each gameweek.
[ApiController]
[Authorize]
[Route("api/admin/entries/{gameweek:int:range(1,38)}")]
public class AdminEntriesController : ControllerBase
{
    private readonly EntryService _entryService;

    public AdminEntriesController(EntryService entryService)
    {
        _entryService = entryService;
    }

    [HttpGet]
    public async Task<ActionResult<EntryList>> Get(
        int gameweek,
        CancellationToken cancellationToken) =>
        Ok(await _entryService.GetAsync(gameweek, cancellationToken));

    [HttpPut]
    public async Task<ActionResult<EntryList>> Save(
        int gameweek,
        SaveEntriesRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _entryService.SaveAsync(
            gameweek,
            request.MemberIds.ToHashSet(),
            request.ConfirmLateChange,
            cancellationToken);

        return result switch
        {
            // The website shows a question when it sees 409.
            SaveEntriesResult.NeedsConfirmation => Conflict(new
            {
                message = "The deadline has passed. Confirm that you want to change the list."
            }),
            SaveEntriesResult.UnknownPerson => BadRequest(new
            {
                message = "Someone on the list is not a member for this gameweek. Please reload."
            }),
            _ => Ok(await _entryService.GetAsync(gameweek, cancellationToken))
        };
    }
}
