using Microsoft.EntityFrameworkCore;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    // An archive of an old feature. Nothing reads or adds to it.
    public DbSet<Payment> Payments => Set<Payment>();

    public DbSet<SharksParticipant> SharksParticipants =>
        Set<SharksParticipant>();
    public DbSet<GameweekResult> GameweekResults => Set<GameweekResult>();
    public DbSet<GameweekEntry> GameweekEntries => Set<GameweekEntry>();

    // Our own copy of the pitches of finished gameweeks.
    public DbSet<SavedTeam> SavedTeams => Set<SavedTeam>();
    public DbSet<SavedPlayer> SavedPlayers => Set<SavedPlayer>();

    // Notifications: who said yes, and what went out.
    public DbSet<PushPhone> PushPhones => Set<PushPhone>();
    public DbSet<PushSent> PushSent => Set<PushSent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(
            typeof(AppDbContext).Assembly);

        base.OnModelCreating(modelBuilder);
    }
}