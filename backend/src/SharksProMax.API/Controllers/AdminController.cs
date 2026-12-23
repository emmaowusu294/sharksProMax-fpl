using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SharksProMax.API.Security;
using SharksProMax.Application.Admin.DTOs;
using SharksProMax.Application.Admin.Interfaces;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/admin")]
public class AdminController : ControllerBase
{
    private readonly IAdminAuthService _adminAuthService;
    private readonly FailedLoginGuard _failedLoginGuard;

    public AdminController(
        IAdminAuthService adminAuthService,
        FailedLoginGuard failedLoginGuard)
    {
        _adminAuthService = adminAuthService;
        _failedLoginGuard = failedLoginGuard;
    }

    [HttpPost("login")]
    [EnableRateLimiting(LoginRateLimit.PolicyName)]
    public async Task<ActionResult> Login(AdminLoginRequest request)
    {
        var result = _failedLoginGuard.TryLogin(
            () => _adminAuthService.VerifyAdminCode(request.AccessCode));

        if (result == LoginResult.TooManyFailures)
        {
            return StatusCode(
                StatusCodes.Status429TooManyRequests,
                new { message = LoginRateLimit.TooManyMessage });
        }

        if (result == LoginResult.WrongCode)
        {
            return Unauthorized();
        }

        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.Name, "Admin")],
            CookieAuthenticationDefaults.AuthenticationScheme);

        // This sends the login cookie to the browser.
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity),
            new AuthenticationProperties { IsPersistent = true });

        return Ok(new
        {
            success = true,
            message = "Admin authenticated successfully."
        });
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        // This tells the browser to delete the login cookie.
        await HttpContext.SignOutAsync(
            CookieAuthenticationDefaults.AuthenticationScheme);

        return Ok(new
        {
            success = true,
            message = "Admin logged out successfully."
        });
    }

    // The website calls this to check if someone is logged in.
    [HttpGet("me")]
    [Authorize]
    public IActionResult Me()
    {
        return Ok(new
        {
            success = true,
            message = "You are authenticated as an admin."
        });
    }
}
