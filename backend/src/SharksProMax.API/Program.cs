using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Scalar.AspNetCore;
using SharksProMax.Application;
using SharksProMax.Application.Payments.Interfaces;
using SharksProMax.Infrastructure;
using SharksProMax.Infrastructure.Payments.Paystack;
using SharksProMax.Infrastructure.Persistence;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();

builder.Services.AddOpenApi();

var connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection");

Console.WriteLine(
    $"Database host: {new NpgsqlConnectionStringBuilder(connectionString).Host}");

await using (var connection = new NpgsqlConnection(connectionString))
{
    Console.WriteLine("Testing direct PostgreSQL connection...");

    await connection.OpenAsync();

    Console.WriteLine(
        $"PostgreSQL connection successful: {connection.Database}");
}

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

// CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy
            .WithOrigins(
                "http://localhost:3000",
                "https://the-sharks-pro-max.vercel.app",
                "https://sharkspromax.vercel.app"
            )
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials(); // Allows the browser to send/receive the admin auth cookie
    });
});

builder.Services.AddMemoryCache();

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.ExpireTimeSpan = TimeSpan.FromDays(30);
        options.SlidingExpiration = true;

        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.Cookie.SameSite = SameSiteMode.None;
        //options.Cookie.MaxAge = TimeSpan.FromDays(30);
    });

var app = builder.Build();


app.MapOpenApi();

if (app.Environment.IsProduction())
{
    app.MapScalarApiReference("", options =>
    {
        options.Theme = ScalarTheme.BluePlanet;
        options.WithTitle("Sharks API Documentation");

        //todo
        //add servers options
    });
}
else
{
    app.MapScalarApiReference("", options =>
    {
        options.Theme = ScalarTheme.BluePlanet;
        options.WithTitle("Sharks API Documentation");
    });
}

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseCors("Frontend");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();