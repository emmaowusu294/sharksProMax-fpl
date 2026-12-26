using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SharksProMax.Infrastructure.Members;

namespace SharksProMax.API.Controllers;

// [Authorize] on the class means every endpoint here needs the admin login.
[ApiController]
[Authorize]
[Route("api/admin/members")]
public class AdminMembersController : ControllerBase
{
    private readonly MemberService _memberService;

    public AdminMembersController(MemberService memberService)
    {
        _memberService = memberService;
    }

    [HttpGet]
    public async Task<ActionResult<List<AdminMember>>> GetAll(
        CancellationToken cancellationToken) =>
        Ok(await _memberService.GetAllAsync(cancellationToken));

    // Add ?startFresh=true to count a returning member from the next deadline.
    // Without it, they count from the same gameweek as before.
    [HttpPost("{id:guid}/approve")]
    public async Task<ActionResult> Approve(
        Guid id,
        CancellationToken cancellationToken,
        bool startFresh = false) =>
        await _memberService.ApproveAsync(id, startFresh, cancellationToken)
            ? NoContent()
            : NotFound();

    [HttpPost("{id:guid}/remove")]
    public async Task<ActionResult> Remove(
        Guid id,
        CancellationToken cancellationToken) =>
        await _memberService.RemoveAsync(id, cancellationToken) switch
        {
            RemoveResult.Removed => NoContent(),
            RemoveResult.SaveFirst => Conflict(new
            {
                message = "The last gameweek is not saved yet, because FPL is not giving us all the scores. Please try again in a few minutes."
            }),
            _ => NotFound()
        };

    // Only for someone who is waiting. They can ask again later.
    [HttpPost("{id:guid}/refuse")]
    public async Task<ActionResult> Refuse(
        Guid id,
        CancellationToken cancellationToken) =>
        await _memberService.RefuseAsync(id, cancellationToken) switch
        {
            RefuseResult.Refused => NoContent(),
            RefuseResult.NotWaiting => Conflict(new
            {
                message = "This request was already answered. Please reload the page."
            }),
            _ => NotFound()
        };
}
