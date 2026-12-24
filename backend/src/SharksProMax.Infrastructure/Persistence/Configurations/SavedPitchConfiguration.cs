using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Configurations;

public class SavedTeamConfiguration : IEntityTypeConfiguration<SavedTeam>
{
    public void Configure(EntityTypeBuilder<SavedTeam> builder)
    {
        builder.ToTable("SavedTeams");

        builder.Property(team => team.Season).HasMaxLength(7);
        builder.Property(team => team.Chip).HasMaxLength(20);

        // One team per person per gameweek.
        builder.HasIndex(team => new
        {
            team.Season,
            team.Gameweek,
            team.ParticipantId
        }).IsUnique();

        // Restrict: a person with saved teams can never be deleted by accident.
        builder.HasOne(team => team.Participant)
            .WithMany()
            .HasForeignKey(team => team.ParticipantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(team => team.Picks)
            .WithOne()
            .HasForeignKey(pick => pick.TeamId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class SavedPickConfiguration : IEntityTypeConfiguration<SavedPick>
{
    public void Configure(EntityTypeBuilder<SavedPick> builder)
    {
        builder.ToTable("SavedPicks");
        builder.HasKey(pick => new { pick.TeamId, pick.Position });
    }
}

public class SavedPlayerConfiguration : IEntityTypeConfiguration<SavedPlayer>
{
    public void Configure(EntityTypeBuilder<SavedPlayer> builder)
    {
        builder.ToTable("SavedPlayers");

        // FPL gives the numbers, so the database must not make its own.
        builder.HasKey(player => new { player.Season, player.Gameweek, player.PlayerId });
        builder.Property(player => player.PlayerId).ValueGeneratedNever();

        builder.Property(player => player.Season).HasMaxLength(7);
        builder.Property(player => player.Name).HasMaxLength(100);
        builder.Property(player => player.Club).HasMaxLength(50);
        builder.Property(player => player.ClubCode).HasMaxLength(5);
        builder.Property(player => player.Matches).HasColumnType("jsonb");
    }
}
