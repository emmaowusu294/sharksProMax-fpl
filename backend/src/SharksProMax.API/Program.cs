using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;
using SharksProMax.API.Security;
using SharksProMax.API.Setup;
using SharksProMax.Application;
using SharksProMax.Infrastructure;
using SharksProMax.Infrastructure.Notifications;
using SharksProMax.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();

// This stops the API right here if a laptop points at the live database.
var connectionString = DatabaseSettings.GetConnectionString(
    builder.Configuration,
    builder.Environment.IsDevelopment());

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddApplication();
builder.Services.AddInfrastructure();
builder.Services.AddLoginRateLimit();
builder.Services.AddExceptionHandler<FriendlyErrorHandler>();

// Our tests switch this off, so they control what gets saved.
if (builder.Configuration.GetValue("Results:SaveAutomatically", true))
{
    builder.Services.AddHostedService<AutomaticResultSaver>();
}

// Notifications. When the switch is Off, nothing runs in the background at all.
var pushSettings = new PushSettings(builder.Configuration, builder.Environment.IsDevelopment());
builder.Services.AddSingleton(pushSettings);

if (pushSettings.Mode != PushMode.Off && builder.Configuration.GetValue("Notifications:RunAutomatically", true))
{
    builder.Services.AddHostedService<AutomaticNotifier>();
}

// Makes answers smaller, so the site loads faster on mobile data.
builder.Services.AddResponseCompression(options =>
{
    // Safe here because none of our answers contain secrets.
    options.EnableForHttps = true;
});

// Azure puts its own server in front of the API and adds the address of
// whoever connected to the END of the X-Forwarded-For list. ForwardLimit = 1
// means we read only that last one. Anything before it was written by the
// sender and could be fake.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders =
        ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

    options.ForwardLimit = 1;

    // Azure has no fixed address we could list here. On App Service every
    // request must pass through Azure's server, so the last address is real.
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.ExpireTimeSpan = TimeSpan.FromDays(30);
        options.SlidingExpiration = true;

        // JavaScript cannot read the cookie, and it only travels over HTTPS.
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;

        // Lax means the cookie belongs to our own site. iPhones accept that,
        // and other websites cannot use it to send commands as the admin.
        options.Cookie.SameSite = SameSiteMode.Lax;

        // Answer 401 or 403 instead of sending people to a login page
        // that does not exist on the API.
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

var app = builder.Build();

// The order below matters. Each request goes through these steps from the top.

// Azure sets WEBSITE_SITE_NAME for us. Anywhere else there may be no trusted
// server in front, so we do not read the forwarded address at all.
if (!string.IsNullOrEmpty(app.Configuration["WEBSITE_SITE_NAME"]))
{
    app.UseForwardedHeaders();
}

app.UseExceptionHandler(_ => { });

// Vercel sits between the browser and the API and can save copies of answers.
// "no-store" forbids that, so one person can never get another's answer.
app.Use((context, next) =>
{
    context.Response.Headers.CacheControl = "no-store";
    return next(context);
});

app.UseResponseCompression();

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

// The API documentation page.
app.MapOpenApi();
app.MapScalarApiReference("", options =>
{
    options.Theme = ScalarTheme.BluePlanet;
    options.WithTitle("Sharks API Documentation");
});

app.MapControllers();

// A wrong league setting must stop the API now, and not at the first visitor.
app.Services.GetRequiredService<SharksProMax.Infrastructure.Fpl.FplSettings>();

app.Run();
