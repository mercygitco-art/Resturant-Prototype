using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Sorrel.Api.Data;

namespace Sorrel.Api;

// Lets dotnet-ef create the same PostgreSQL DbContext at design time without booting the web host.
public sealed class DesignTimeRestaurantDbContextFactory
    : IDesignTimeDbContextFactory<RestaurantDbContext>
{
    public RestaurantDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable(
            "ConnectionStrings__RestaurantDatabase")
            ?? "Host=localhost;Port=5432;Database=sorrel_restaurant;Username=sorrel_app";
        var options = new DbContextOptionsBuilder<RestaurantDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        return new RestaurantDbContext(options);
    }
}
