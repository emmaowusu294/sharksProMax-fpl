using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using SharksProMax.API.Security;
using SharksProMax.Infrastructure.Notifications;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.API.Controllers;

// How a phone says who it is. Always in the body and never in the address of a
// call, because addresses end up in logs.
public record PhoneRequest(string? Endpoint, string? Secret);

public record TurnOnRequest(
    [Required] string Endpoint, [Required] string PublicKey, [Required] string Secret, int EntryId);

public record ChangePhoneRequest(
    [Required] string Endpoint, [Required] string Secret, int? EntryId, PhoneSettings? Choices);

// IsOpen: may this phone use notifications now? IsForEveryone: are they open for all
// members? Only then the website shows its cards. Phone is null when they are not
// turned on here.
public record NotificationStatus(bool IsOpen, bool IsForEveryone, string? PublicKey, PhoneSettings? Phone);

[ApiController]
[Route("api/notifications")]
public class NotificationsController : ControllerBase
{
    private const string NotNow = "Notifications are not possible right now. Please try again later.";

    private readonly PushSettings _settings;
    private readonly PhoneBook _phones;

    public NotificationsController(PushSettings settings, PhoneBook phones)
    {
        _settings = settings;
        _phones = phones;
    }

    private bool IsLoggedIn => User.Identity?.IsAuthenticated == true;

    // The switch: in Admin mode only an admin gets in.
    private bool MayUse(bool isAdminPhone = false) =>
        _settings.IsWorking && (_settings.Mode == PushMode.Everyone || IsLoggedIn || isAdminPhone);

    [HttpPost("status")]
    [EnableRateLimiting(LoginRateLimit.PhonePolicyName)]
    public async Task<ActionResult<NotificationStatus>> GetStatus(
        PhoneRequest request, CancellationToken cancellationToken)
    {
        // Off never touches the new tables.
        var phone = _settings.IsWorking
            ? await _phones.FindAsync(request.Endpoint, request.Secret, cancellationToken)
            : null;
        var isOpen = MayUse(phone?.IsAdmin == true);

        return Ok(new NotificationStatus(
            isOpen,
            _settings.IsWorking && _settings.Mode == PushMode.Everyone,
            isOpen ? _settings.PublicKey : null,
            isOpen && phone is not null ? PhoneBook.Show(phone) : null));
    }

    [HttpPost("on")]
    [EnableRateLimiting(LoginRateLimit.TurnOnPolicyName)]
    public async Task<ActionResult<PhoneSettings>> TurnOn(
        TurnOnRequest request, CancellationToken cancellationToken)
    {
        if (!PushAddress.IsReal(request.Endpoint) || !PushAddress.AreKeys(request.PublicKey, request.Secret))
        {
            return BadRequest(new { message = "This browser uses a push service that we do not know." });
        }

        var known = _settings.IsWorking
            ? await _phones.FindAsync(request.Endpoint, request.Secret, cancellationToken)
            : null;

        if (!MayUse(known?.IsAdmin == true))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = NotNow });
        }

        var result = await _phones.TurnOnAsync(
            request.Endpoint, request.PublicKey, request.Secret, request.EntryId, IsLoggedIn, cancellationToken);

        return result switch
        {
            TurnOnResult.Done => Ok(PhoneBook.Show(
                (await _phones.FindAsync(request.Endpoint, request.Secret, cancellationToken))!)),
            TurnOnResult.NotAMember => BadRequest(new { message = "This team is not a member yet." }),
            _ => Conflict(new { message = NotNow })
        };
    }

    [HttpPost("change")]
    [EnableRateLimiting(LoginRateLimit.PhonePolicyName)]
    public async Task<ActionResult<PhoneSettings>> Change(
        ChangePhoneRequest request, CancellationToken cancellationToken)
    {
        if (!_settings.IsWorking
            || await _phones.FindAsync(request.Endpoint, request.Secret, cancellationToken) is not { } phone)
        {
            return NotFound(new { message = "Notifications are not on for this phone." });
        }

        return await _phones.ChangeAsync(phone, request.EntryId, request.Choices, cancellationToken)
            ? Ok(PhoneBook.Show(phone))
            : BadRequest(new { message = "This team is not a member yet." });
    }

    // Deletes everything we have about this phone. Works in every mode.
    [HttpPost("off")]
    [EnableRateLimiting(LoginRateLimit.PhonePolicyName)]
    public async Task<ActionResult> TurnOff(PhoneRequest request, CancellationToken cancellationToken)
    {
        if (_settings.HasTables
            && await _phones.FindAsync(request.Endpoint, request.Secret, cancellationToken) is { } phone)
        {
            await _phones.ForgetAsync(phone.Id, cancellationToken);
        }

        return NoContent();
    }
}

public record AdminNotifications(string Mode, string? Problem, int Phones, int AdminPhones);

[ApiController]
[Authorize]
[Route("api/admin/notifications")]
public class AdminNotificationsController : ControllerBase
{
    private readonly PushSettings _settings;
    private readonly PhoneBook _phones;
    private readonly Notifier _notifier;
    private readonly AppDbContext _database;
    private readonly TimeProvider _clock;

    public AdminNotificationsController(
        PushSettings settings, PhoneBook phones, Notifier notifier, AppDbContext database, TimeProvider clock)
    {
        _settings = settings;
        _phones = phones;
        _notifier = notifier;
        _database = database;
        _clock = clock;
    }

    [HttpGet]
    public async Task<ActionResult<AdminNotifications>> Get(CancellationToken cancellationToken) =>
        Ok(new AdminNotifications(
            _settings.Mode.ToString(),
            _settings.Problem,
            _settings.IsWorking ? await _database.PushPhones.CountAsync(cancellationToken) : 0,
            _settings.IsWorking ? await _database.PushPhones.CountAsync(phone => phone.IsAdmin, cancellationToken) : 0));

    // Only to the phone that asks.
    [HttpPost("test")]
    [EnableRateLimiting(LoginRateLimit.TurnOnPolicyName)]
    public async Task<ActionResult> SendTest(PhoneRequest request, CancellationToken cancellationToken)
    {
        if (!_settings.IsWorking)
        {
            return Conflict(new { message = _settings.Problem ?? "Notifications are switched off." });
        }

        if (await _phones.FindAsync(request.Endpoint, request.Secret, cancellationToken) is not { IsAdmin: true } phone)
        {
            return NotFound(new { message = "Turn on notifications on this phone first." });
        }

        // Quiet hours are for the live site. On your own computer you can test at night.
        if (!_settings.IsDevelopment && Notifier.IsNight(_clock.GetUtcNow()))
        {
            return Conflict(new { message = "Nothing is sent from 22:00 to 07:00. Try again in the morning." });
        }

        switch (await _notifier.SendTestAsync(phone, cancellationToken))
        {
            case PushResult.Sent:
                return Ok(new { message = "Sent. It arrives in a few seconds." });
            case PushResult.Gone:
                await _phones.ForgetAsync(phone.Id, cancellationToken);
                return NotFound(new { message = "This phone does not take our messages any more. Turn notifications on again." });
            default:
                return StatusCode(StatusCodes.Status502BadGateway,
                    new { message = "The push service did not take it. The API log says why." });
        }
    }
}
