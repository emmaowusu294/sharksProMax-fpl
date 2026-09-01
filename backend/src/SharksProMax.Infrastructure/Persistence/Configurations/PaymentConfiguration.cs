using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Configurations;

public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.ToTable("Payments");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Gameweek)
            .IsRequired();

        builder.Property(x => x.FplEntryId)
            .IsRequired();

        builder.Property(x => x.Name)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.FplTeamName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.Email)
            .IsRequired()
            .HasMaxLength(254);

        builder.Property(x => x.CustomerPhone)
            .IsRequired()
            .HasMaxLength(30);

        builder.Property(x => x.PaymentChannel)
            .HasMaxLength(50);

        builder.Property(x => x.Amount)
            .IsRequired();

        builder.Property(x => x.Currency)
            .IsRequired()
            .HasMaxLength(3);

        builder.Property(x => x.Status)
            .IsRequired()
            .HasMaxLength(30);

        builder.Property(x => x.Reference)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(x => x.PaystackId);

        builder.Property(x => x.CreatedAt)
            .IsRequired();

        builder.Property(x => x.PaidAt);

        // Index used to quickly find a payment during
        // Paystack verification/webhook processing.
        builder.HasIndex(x => x.Reference)
            .IsUnique();

        // Useful when looking up payments for a specific
        // FPL manager.
        builder.HasIndex(x => x.FplEntryId);

        // Useful for gameweek payment queries and summaries.
        builder.HasIndex(x => new
        {
            x.Gameweek,
            x.Status
        });
    }
}