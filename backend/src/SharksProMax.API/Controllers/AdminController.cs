using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Admin.DTOs;
using SharksProMax.Application.Admin.Interfaces;
using System.Security.Claims;

namespace SharksProMax.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AdminController : ControllerBase
    {
        private readonly IAdminAuthService _adminAuthService;
        private readonly IAdminService _adminService;

        public AdminController(
            IAdminAuthService adminAuthService,
            IAdminService adminService)
        {
            _adminAuthService = adminAuthService;
            _adminService = adminService;
        }

        [HttpPost("login")]
        public async Task<ActionResult> Login(AdminLoginRequest request)
        {
            bool isValid = _adminAuthService.VerifyAdminCode(request.AccessCode);

            if (!isValid)
            {
                return Unauthorized();
            }

            var claims = new List<Claim>
            {
                new(ClaimTypes.Name, "Admin")
            };

            var identity = new ClaimsIdentity(
                claims,
                CookieAuthenticationDefaults.AuthenticationScheme);

            var principal = new ClaimsPrincipal(identity);

            var properties = new AuthenticationProperties
            {
                IsPersistent = true
            };

            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                principal,
                properties);

            return Ok(new
            {
                success = true,
                message = "Admin authenticated successfully."
            });
        }

        // Logs the currently authenticated admin out by removing
        // the ASP.NET Core authentication session cookie.
        [HttpPost("logout")]
        public async Task<IActionResult> Logout()
        {
            await HttpContext.SignOutAsync(
                CookieAuthenticationDefaults.AuthenticationScheme);

            return Ok(new
            {
                success = true,
                message = "Admin logged out successfully."
            });
        }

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

        [HttpGet("payment-overview")]
        [Authorize]
        public async Task<ActionResult> GetPaymentOverview(
            [FromQuery] int gameweekId,
            CancellationToken cancellationToken)
        {
            var result =
                await _adminService.GetParticipantPaymentOverviewAsync(
                    gameweekId,
                    cancellationToken);

            return Ok(new
            {
                success = true,
                message = "Payment overview retrieved successfully.",
                data = result
            });
        }


        [HttpGet("participants/{fplEntryId:int}")]
        [Authorize]
                public async Task<ActionResult> GetParticipantDetails(
            int fplEntryId,
            CancellationToken cancellationToken)
        {
            var result =
                await _adminService.GetParticipantDetailsAsync(
                    fplEntryId,
                    cancellationToken);

            return Ok(new
            {
                success = true,
                message = "Participant details retrieved successfully.",
                data = result
            });
        }
    }





}