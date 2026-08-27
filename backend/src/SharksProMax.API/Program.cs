using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Scalar.AspNetCore;
using SharksProMax.Application.Payments.Interfaces;
using SharksProMax.Infrastructure.Payments.Paystack;
using SharksProMax.Infrastructure.Persistence;
using SharksProMax.Infrastructure;
using SharksProMax.Application;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();

builder.Services.AddOpenApi();

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

//cors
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
            .AllowAnyMethod();
    });
});

builder.Services.AddMemoryCache();


var app = builder.Build();

//using (var scope = app.Services.CreateScope())
//{
//    var db = scope.ServiceProvider
//        .GetRequiredService<AppDbContext>();

//    await db.Database.MigrateAsync();
//}

// Configure the HTTP request pipeline.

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

app.UseAuthorization();

app.MapControllers();

app.Run();