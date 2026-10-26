using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Models;
using Sorrel.Api.Services;

namespace Sorrel.Api.Data;

// Creates the first admin from secret configuration only when the database has no admin account.
public sealed class StaffAccountSeeder(
    RestaurantDbContext db,
    IConfiguration configuration)
{
    private static readonly PasswordHasher<StaffAccount> PasswordHasher = new();

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        if (await db.StaffAccounts.AnyAsync(
                account => account.Role == "Admin",
                cancellationToken))
        {
            return;
        }

        // Admin:Username/Password remain supported as a one-time compatibility fallback for older installations.
        var username = configuration["Staff:BootstrapAdminUsername"]
            ?? configuration["Admin:Username"];
        var password = configuration["Staff:BootstrapAdminPassword"]
            ?? configuration["Admin:Password"];
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException(
                "Configure Staff:BootstrapAdminUsername and Staff:BootstrapAdminPassword to create the initial admin account.");
        }

        if (username.Trim().Length is < 3 or > 100)
        {
            throw new InvalidOperationException(
                "The bootstrap admin username must be 3–100 characters.");
        }
        password = SecretConfiguration.Require(password, "Staff:BootstrapAdminPassword", 12);

        var account = new StaffAccount
        {
            Username = username.Trim(),
            NormalizedUsername = username.Trim().ToUpperInvariant(),
            Role = "Admin"
        };
        account.PasswordHash = PasswordHasher.HashPassword(account, password);
        db.StaffAccounts.Add(account);
        await db.SaveChangesAsync(cancellationToken);
    }
}
