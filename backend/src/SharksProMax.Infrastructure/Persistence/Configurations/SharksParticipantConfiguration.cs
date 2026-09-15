using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Configurations;

public class SharksParticipantConfiguration
    : IEntityTypeConfiguration<SharksParticipant>
{
    public void Configure(
        EntityTypeBuilder<SharksParticipant> builder)
    {
        // Our internal database identifier.
        builder.HasKey(participant => participant.Id);

        // Each FPL team can only have one Sharks participant record.
        builder.HasIndex(participant => participant.FplEntryId)
            .IsUnique();

        // Every participant must have a creation timestamp.
        builder.Property(participant => participant.CreatedAt)
            .IsRequired();
    }
}