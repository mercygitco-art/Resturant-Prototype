using Microsoft.EntityFrameworkCore;

namespace Sorrel.Api.Data;

// Applies EF migrations at startup and safely baselines databases created by the older EnsureCreated flow.
public sealed class DatabaseMigrationInitializer(RestaurantDbContext db)
{
    private static readonly HashSet<string> LegacyTables =
        ["MenuItems", "Reservations", "PickupOrders", "PickupOrderItems"];

    public async Task MigrateAsync(CancellationToken cancellationToken = default)
    {
        // Preserve complete legacy tables; stop rather than guessing when only part of the old schema exists.
        var appliedMigrations = await db.Database.GetAppliedMigrationsAsync(cancellationToken);
        var migrations = db.Database.GetMigrations().ToArray();

        if (!appliedMigrations.Any() && migrations.Length > 0)
        {
            var existingTables = await GetTableNamesAsync(cancellationToken);
            var existingLegacyTables = LegacyTables.Intersect(existingTables).Count();

            if (existingLegacyTables == LegacyTables.Count)
            {
                await db.Database.ExecuteSqlRawAsync(
                    """
                    CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
                        "MigrationId" character varying(150) NOT NULL,
                        "ProductVersion" character varying(32) NOT NULL,
                        CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId")
                    )
                    """,
                    cancellationToken);

                var productVersion = typeof(DbContext).Assembly.GetName().Version?
                    .ToString(3) ?? "10.0.0";
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT INTO \"__EFMigrationsHistory\" (\"MigrationId\", \"ProductVersion\") VALUES ({migrations[0]}, {productVersion}) ON CONFLICT (\"MigrationId\") DO NOTHING",
                    cancellationToken);
            }
            else if (existingLegacyTables > 0)
            {
                throw new InvalidOperationException(
                    "The database contains a partial legacy Sorrel schema. Back it up and reconcile its tables before applying migrations.");
            }
        }

        await db.Database.MigrateAsync(cancellationToken);
    }

    private async Task<HashSet<string>> GetTableNamesAsync(CancellationToken cancellationToken)
    {
        await db.Database.OpenConnectionAsync(cancellationToken);
        try
        {
            await using var command = db.Database.GetDbConnection().CreateCommand();
            command.CommandText =
                "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()";
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            var tableNames = new HashSet<string>(StringComparer.Ordinal);
            while (await reader.ReadAsync(cancellationToken))
            {
                tableNames.Add(reader.GetString(0));
            }

            return tableNames;
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }
}
