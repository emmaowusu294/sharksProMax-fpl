using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Configurations;

public class GameweekResultConfiguration
    : IEntityTypeConfiguration<GameweekResult>
{
    public void Configure(EntityTypeBuilder<GameweekResult> builder)
    {
        builder.ToTable("GameweekResults");

        builder.Property(result => result.Season).HasMaxLength(7);
        builder.Property(result => result.Month).HasMaxLength(20);
        builder.Property(result => result.ChipUsed).HasMaxLength(20);
        builder.Property(result => result.CaptainName).HasMaxLength(100);

        // One result per person per gameweek.
        builder.HasIndex(result => new
        {
            result.Season,
            result.Gameweek,
            result.ParticipantId
        }).IsUnique();

        // Restrict: a person with results can never be deleted by accident.
        builder.HasOne(result => result.Participant)
            .WithMany()
            .HasForeignKey(result => result.ParticipantId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
