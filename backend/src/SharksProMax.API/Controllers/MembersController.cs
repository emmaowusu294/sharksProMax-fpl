using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SharksProMax.API.Security;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.API.Controllers;

public record JoinRequest(int EntryId);

[ApiController]
[Route("api/members")]
public class MembersController : ControllerBase
{
    private readonly LeaderboardService _leaderboardService;
    private readonly MemberService _memberService;

    public MembersController(
        LeaderboardService leaderboardService,
        MemberService memberService)
    {
        _leaderboardService = leaderboardService;
        _memberService = memberService;
    }

    [HttpGet("{entryId:int}")]
    public async Task<ActionResult<MemberDto>> GetMember(
        int entryId,
        CancellationToken cancellationToken)
    {
        var member = await _leaderboardService.GetMemberAsync(entryId, cancellationToken);

        return member is null
            ? NotFound(new { message = "We couldn't find this member." })
            : Ok(member);
    }

    [HttpPost("join")]
    [EnableRateLimiting(LoginRateLimit.JoinPolicyName)]
    public async Task<ActionResult> Join(
        JoinRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _memberService.RequestToJoinAsync(
            request.EntryId, cancellationToken);

        return result switch
        {
            JoinResult.Requested => Ok(new
            {
                message = "Request sent. An admin will approve you soon."
            }),
            JoinResult.AlreadyWaiting => Ok(new
            {
                message = "You already asked. An admin will approve you soon."
            }),
            JoinResult.AlreadyMember => Conflict(new
            {
                message = "This team is already a member."
            }),
            _ => NotFound(new
            {
                message = "This team is not in our FPL league."
            })
        };
    }
}
