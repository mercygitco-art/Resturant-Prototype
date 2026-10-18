using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Models;

namespace Sorrel.Api.Data;

public sealed class RestaurantDbContext(DbContextOptions<RestaurantDbContext> options)
    : DbContext(options)
{
    public DbSet<MenuItem> MenuItems => Set<MenuItem>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<PickupOrder> PickupOrders => Set<PickupOrder>();
    public DbSet<PickupOrderItem> PickupOrderItems => Set<PickupOrderItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<MenuItem>(entity =>
        {
            entity.Property(item => item.Name).HasMaxLength(120).IsRequired();
            entity.Property(item => item.Description).HasMaxLength(500).IsRequired();
            entity.Property(item => item.Category).HasMaxLength(20).IsRequired();
            entity.Property(item => item.Price).HasPrecision(10, 2);
            entity.Property(item => item.DietaryTagsJson).HasMaxLength(200).IsRequired();
            entity.HasIndex(item => new { item.Category, item.IsAvailable });
        });

        modelBuilder.Entity<Reservation>(entity =>
        {
            entity.Property(item => item.Name).HasMaxLength(120).IsRequired();
            entity.Property(item => item.Email).HasMaxLength(254).IsRequired();
            entity.Property(item => item.Status).HasMaxLength(20).IsRequired();
            entity.HasIndex(item => new { item.Date, item.Time, item.Status });
        });

        modelBuilder.Entity<PickupOrder>(entity =>
        {
            entity.Property(item => item.CustomerName).HasMaxLength(120).IsRequired();
            entity.Property(item => item.PickupTime).HasMaxLength(20).IsRequired();
            entity.Property(item => item.Total).HasPrecision(10, 2);
            entity.Property(item => item.Status).HasMaxLength(20).IsRequired();
            entity.HasMany(item => item.Items).WithOne().HasForeignKey(item => item.PickupOrderId);
        });

        modelBuilder.Entity<PickupOrderItem>(entity =>
        {
            entity.Property(item => item.Name).HasMaxLength(120).IsRequired();
            entity.Property(item => item.UnitPrice).HasPrecision(10, 2);
        });
    }
}
