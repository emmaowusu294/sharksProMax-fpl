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
    // Without it, they get their old scores back.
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
        await _memberService.RemoveAsync(id, cancellationToken) ? NoContent() : NotFound();
}
