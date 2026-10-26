using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Sorrel.Api.Data;

namespace Sorrel.Api.Services;

// Feeds /health/ready so Compose/Caddy can wait for PostgreSQL connectivity and completed EF migrations.
public sealed class RestaurantDatabaseHealthCheck(
    RestaurantDbContext db,
    ILogger<RestaurantDatabaseHealthCheck> logger) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            if (!await db.Database.CanConnectAsync(cancellationToken))
            {
                return HealthCheckResult.Unhealthy("The database is not reachable.");
            }

            var appliedMigrations = await db.Database
                .GetAppliedMigrationsAsync(cancellationToken);
            return db.Database.GetMigrations().Except(appliedMigrations).Any()
                ? HealthCheckResult.Unhealthy("Database migrations are pending.")
                : HealthCheckResult.Healthy();
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "The PostgreSQL readiness check failed.");
            return HealthCheckResult.Unhealthy("The database readiness check failed.");
        }
    }
}
