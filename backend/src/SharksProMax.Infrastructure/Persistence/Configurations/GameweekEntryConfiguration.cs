using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Configurations;

public class GameweekEntryConfiguration
    : IEntityTypeConfiguration<GameweekEntry>
{
    public void Configure(EntityTypeBuilder<GameweekEntry> builder)
    {
        builder.ToTable("GameweekEntries");

        builder.Property(entry => entry.Season).HasMaxLength(7);

        // One entry per person per gameweek.
        builder.HasIndex(entry => new
        {
            entry.Season,
            entry.Gameweek,
            entry.ParticipantId
        }).IsUnique();

        builder.HasOne(entry => entry.Participant)
            .WithMany()
            .HasForeignKey(entry => entry.ParticipantId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
