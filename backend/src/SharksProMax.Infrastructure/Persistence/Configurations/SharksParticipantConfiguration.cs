using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Configurations;

public class SharksParticipantConfiguration
    : IEntityTypeConfiguration<SharksParticipant>
{
    public void Configure(EntityTypeBuilder<SharksParticipant> builder)
    {
        builder.HasKey(participant => participant.Id);

        // Each FPL team can only be saved once.
        builder.HasIndex(participant => participant.FplEntryId).IsUnique();

        // The default values fill in rows that were saved before these
        // columns existed.
        builder.Property(participant => participant.Name)
            .HasMaxLength(150)
            .HasDefaultValue("");

        builder.Property(participant => participant.TeamName)
            .HasMaxLength(150)
            .HasDefaultValue("");

        builder.Property(participant => participant.Status)
            .HasMaxLength(20)
            .HasDefaultValue(ParticipantStatus.Pending);

        builder.Property(participant => participant.JoinedSeason)
            .HasMaxLength(7);
    }
}
