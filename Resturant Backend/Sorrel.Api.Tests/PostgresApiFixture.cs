using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using Sorrel.Api.Data;
using Sorrel.Api.Models;
using Sorrel.Api.Services;
using Xunit;

namespace Sorrel.Api.Tests;

public sealed class PostgresApiFixture : IAsyncLifetime
{
    public const string AdminUsername = "integration-admin";
    public const string AdminPassword = "integration-secret-password";

    private string _adminConnectionString = "";
    private string _schema = "";
    private ApiFactory? _factory;
    private readonly Dictionary<string, string?> _previousEnvironment = [];

    private HttpClient? _client;

    public HttpClient Client =>
        _client ?? throw new InvalidOperationException(
            "The PostgreSQL test client has not been initialized.");
    public NpgsqlConnectionStringBuilder ConnectionString { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        var configuredConnection = Environment.GetEnvironmentVariable(
            "SORREL_TEST_CONNECTION_STRING");
        if (string.IsNullOrWhiteSpace(configuredConnection))
        {
            throw new InvalidOperationException(
                "Set SORREL_TEST_CONNECTION_STRING to a PostgreSQL connection string for isolated integration testing.");
        }

        _adminConnectionString = configuredConnection;
        _schema = $"sorrel_test_{Guid.NewGuid():N}";
        await CreateSchemaAsync(_schema);
        ConnectionString = new NpgsqlConnectionStringBuilder(configuredConnection)
        {
            SearchPath = _schema
        };

        SetEnvironment("ConnectionStrings__RestaurantDatabase", ConnectionString.ConnectionString);
        SetEnvironment("Database__ApplyMigrationsOnStartup", "true");
        SetEnvironment("Jwt__SigningKey", "integration-test-signing-key-48-characters-long");
        SetEnvironment("Jwt__Issuer", "Sorrel.Api");
        SetEnvironment("Jwt__Audience", "Sorrel.Admin");
        SetEnvironment("Staff__BootstrapAdminUsername", AdminUsername);
        SetEnvironment("Staff__BootstrapAdminPassword", AdminPassword);
        SetEnvironment("Restaurant__TimeZone", "UTC");
        SetEnvironment("RateLimiting__AdminLogin__PermitLimit", "100");

        try
        {
            _factory = new ApiFactory();
            _client = _factory.CreateClient();
            using var response = await Client.GetAsync("/health/ready");
            response.EnsureSuccessStatusCode();
        }
        catch
        {
            if (_factory is not null)
            {
                await _factory.DisposeAsync();
            }

            await DropSchemaAsync(_schema);
            RestoreEnvironment();
            throw;
        }
    }

    public async Task CreateSchemaAsync(string schema)
    {
        await using var connection = new NpgsqlConnection(_adminConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = $"CREATE SCHEMA \"{schema}\"";
        await command.ExecuteNonQueryAsync();
    }

    public async Task DropSchemaAsync(string schema)
    {
        await using var connection = new NpgsqlConnection(_adminConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = $"DROP SCHEMA IF EXISTS \"{schema}\" CASCADE";
        await command.ExecuteNonQueryAsync();
    }

    private void SetEnvironment(string key, string value)
    {
        _previousEnvironment[key] = Environment.GetEnvironmentVariable(key);
        Environment.SetEnvironmentVariable(key, value);
    }

    public async Task VerifyLegacyDatabaseBaselineAsync()
    {
        var schema = $"sorrel_legacy_{Guid.NewGuid():N}";
        await CreateSchemaAsync(schema);
        try
        {
            var legacyConnection = new NpgsqlConnectionStringBuilder(_adminConnectionString)
            {
                SearchPath = schema
            };
            await using (var db = CreateContext(legacyConnection.ConnectionString))
            {
                var firstMigration = db.Database.GetMigrations().First();
                await db.GetService<IMigrator>().MigrateAsync(firstMigration);
                db.MenuItems.Add(new MenuItem
                {
                    Name = "Existing legacy dish",
                    Description = "Preserved when migrations are adopted",
                    Category = "start",
                    Price = 12
                });
                await db.SaveChangesAsync();
                await db.Database.ExecuteSqlRawAsync("DROP TABLE \"__EFMigrationsHistory\"");
            }

            await using (var db = CreateContext(legacyConnection.ConnectionString))
            {
                await new DatabaseMigrationInitializer(db).MigrateAsync();
                Assert.Equal(2, (await db.Database.GetAppliedMigrationsAsync()).Count());
                Assert.Empty(await db.StaffAccounts.ToListAsync());
                Assert.Equal(
                    "Existing legacy dish",
                    (await db.MenuItems.SingleAsync()).Name);
            }
        }
        finally
        {
            await DropSchemaAsync(schema);
        }
    }

    private static RestaurantDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<RestaurantDbContext>()
            .UseNpgsql(connectionString)
            .Options);

    public async Task DisposeAsync()
    {
        _client?.Dispose();
        if (_factory is not null)
        {
            await _factory.DisposeAsync();
        }

        if (!string.IsNullOrEmpty(_schema))
        {
            await DropSchemaAsync(_schema);
        }

        RestoreEnvironment();
    }

    private void RestoreEnvironment()
    {
        foreach (var (key, value) in _previousEnvironment)
        {
            Environment.SetEnvironmentVariable(key, value);
        }
    }

    private sealed class ApiFactory : WebApplicationFactory<Program>
    {
    }
}
