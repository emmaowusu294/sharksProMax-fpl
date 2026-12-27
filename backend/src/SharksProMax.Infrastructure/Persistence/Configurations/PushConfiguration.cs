using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Configurations;

public class PushPhoneConfiguration : IEntityTypeConfiguration<PushPhone>
{
    public void Configure(EntityTypeBuilder<PushPhone> builder)
    {
        builder.ToTable("PushPhones");
        builder.Property(phone => phone.Id).ValueGeneratedNever();

        builder.Property(phone => phone.Endpoint).HasMaxLength(1000);
        builder.Property(phone => phone.PublicKey).HasMaxLength(100);
        builder.Property(phone => phone.Secret).HasMaxLength(30);
        builder.Property(phone => phone.Stories).HasMaxLength(10);

        // Each phone is in the table once.
        builder.HasIndex(phone => phone.Endpoint).IsUnique();
    }
}

public class PushSentConfiguration : IEntityTypeConfiguration<PushSent>
{
    public void Configure(EntityTypeBuilder<PushSent> builder)
    {
        builder.ToTable("PushSent");

        // This is what makes a second time impossible.
        builder.HasKey(sent => new { sent.PhoneId, sent.Message });

        builder.Property(sent => sent.Message).HasMaxLength(200);
        builder.Property(sent => sent.Kind).HasMaxLength(60);

        builder.HasIndex(sent => sent.FplEntryId);
    }
}
