using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Models;

namespace Sorrel.Api.Data;

// EF Core persistence boundary: DbSets and constraints here map API domain entities to PostgreSQL tables.
public sealed class RestaurantDbContext(DbContextOptions<RestaurantDbContext> options)
    : DbContext(options)
{
    public DbSet<MenuItem> MenuItems => Set<MenuItem>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<PickupOrder> PickupOrders => Set<PickupOrder>();
    public DbSet<PickupOrderItem> PickupOrderItems => Set<PickupOrderItem>();
    public DbSet<StaffAccount> StaffAccounts => Set<StaffAccount>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Keep database column limits, precision, relationships, and lookup indexes aligned with API rules.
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

        modelBuilder.Entity<StaffAccount>(entity =>
        {
            entity.Property(account => account.Username).HasMaxLength(100).IsRequired();
            entity.Property(account => account.NormalizedUsername).HasMaxLength(100).IsRequired();
            entity.Property(account => account.PasswordHash).HasMaxLength(500).IsRequired();
            entity.Property(account => account.Role).HasMaxLength(20).IsRequired();
            entity.HasIndex(account => account.NormalizedUsername).IsUnique();
        });
    }
}
