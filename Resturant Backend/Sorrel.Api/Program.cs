using System.Text;
using System.Net;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using Sorrel.Api.Data;
using Sorrel.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Validate deployment secrets before registering the API or opening PostgreSQL connections.
var signingKey = SecretConfiguration.Require(
    builder.Configuration["Jwt:SigningKey"],
    "Jwt:SigningKey",
    32);

var connectionString = builder.Configuration.GetConnectionString("RestaurantDatabase");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "Configure ConnectionStrings:RestaurantDatabase or the ConnectionStrings__RestaurantDatabase environment variable.");
}
var databaseConnection = new NpgsqlConnectionStringBuilder(connectionString);
SecretConfiguration.Require(
    databaseConnection.Password,
    "ConnectionStrings:RestaurantDatabase password",
    16);

var restaurantTimeZoneId = builder.Configuration["Restaurant:TimeZone"];
var restaurantTimeZone = string.IsNullOrWhiteSpace(restaurantTimeZoneId)
    ? TimeZoneInfo.Local
    : TimeZoneInfo.FindSystemTimeZoneById(restaurantTimeZoneId);

// Register the database, application services, health checks, and authentication used by controllers.
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddDbContext<RestaurantDbContext>(options =>
    options.UseNpgsql(connectionString));
builder.Services.AddSingleton(restaurantTimeZone);
builder.Services.AddScoped<DatabaseMigrationInitializer>();
builder.Services.AddScoped<MenuSeeder>();
builder.Services.AddScoped<StaffAccountSeeder>();
builder.Services.AddScoped<TokenService>();
builder.Services.AddHealthChecks()
    .AddCheck<RestaurantDatabaseHealthCheck>(
        "postgres",
        failureStatus: HealthStatus.Unhealthy,
        tags: ["ready"]);

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"],
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
        options.Events = new JwtBearerEvents
        {
            // Recheck each token against the database so disabled accounts and changed roles take effect immediately.
            OnTokenValidated = async context =>
            {
                var subject = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                var role = context.Principal?.FindFirstValue(ClaimTypes.Role);
                if (!Guid.TryParse(subject, out var accountId) || string.IsNullOrEmpty(role))
                {
                    context.Fail("The staff token is missing account claims.");
                    return;
                }

                var db = context.HttpContext.RequestServices
                    .GetRequiredService<RestaurantDbContext>();
                var account = await db.StaffAccounts
                    .AsNoTracking()
                    .Where(candidate => candidate.Id == accountId)
                    .Select(candidate => new { candidate.IsActive, candidate.Role })
                    .SingleOrDefaultAsync(context.HttpContext.RequestAborted);
                if (account is null || !account.IsActive || account.Role != role)
                {
                    context.Fail("The staff account is inactive or its role has changed.");
                }
            }
        };
    });
builder.Services.AddAuthorization();

var adminLoginPermitLimit = builder.Configuration.GetValue(
    "RateLimiting:AdminLogin:PermitLimit", 5);
var adminLoginWindowSeconds = builder.Configuration.GetValue(
    "RateLimiting:AdminLogin:WindowSeconds", 60);
if (adminLoginPermitLimit < 1 || adminLoginWindowSeconds < 1)
{
    throw new InvalidOperationException(
        "Admin login rate limits must use positive permit and window values.");
}

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "http://127.0.0.1:5173"];
builder.Services.AddCors(options =>
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod()));

// Throttle repeated staff login attempts by client IP; account lockout is enforced in AdminAuthController too.
builder.Services.AddRateLimiter(options =>
{
    options.AddPolicy("admin-login", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = adminLoginPermitLimit,
                Window = TimeSpan.FromSeconds(adminLoginWindowSeconds),
                QueueLimit = 0
            }));
});

var app = builder.Build();

// OpenAPI is intentionally available only in development; production traffic is handled behind Caddy.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

await using (var scope = app.Services.CreateAsyncScope())
{
    // Prepare the relational schema and seed the initial menu/admin before accepting requests.
    if (builder.Configuration.GetValue("Database:ApplyMigrationsOnStartup", true))
    {
        await scope.ServiceProvider
            .GetRequiredService<DatabaseMigrationInitializer>()
            .MigrateAsync();
    }
    await scope.ServiceProvider.GetRequiredService<MenuSeeder>().SeedAsync();
    await scope.ServiceProvider.GetRequiredService<StaffAccountSeeder>().SeedAsync();
}

if (builder.Configuration.GetValue("ForwardedHeaders:Enabled", false))
{
    // Trust forwarded client/protocol headers only from the explicitly configured reverse proxy.
    var knownProxy = builder.Configuration["ForwardedHeaders:KnownProxy"];
    if (!IPAddress.TryParse(knownProxy, out var proxyAddress))
    {
        throw new InvalidOperationException(
            "Configure ForwardedHeaders:KnownProxy with the trusted reverse proxy IP when forwarded headers are enabled.");
    }

    var forwardedHeadersOptions = new ForwardedHeadersOptions
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
    };
    forwardedHeadersOptions.KnownProxies.Add(proxyAddress);
    app.UseForwardedHeaders(forwardedHeadersOptions);
    app.UseHttpsRedirection();
}

app.UseRateLimiter();
app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
// Liveness only checks the process; readiness additionally checks PostgreSQL and pending migrations.
app.MapHealthChecks("/health/live", new()
{
    Predicate = _ => false
});
app.MapHealthChecks("/health/ready", new()
{
    Predicate = check => check.Tags.Contains("ready")
});

app.Run();

public partial class Program { }
