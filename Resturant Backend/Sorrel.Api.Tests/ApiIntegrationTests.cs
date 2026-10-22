using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Sorrel.Api.Data;
using Xunit;

namespace Sorrel.Api.Tests;

[CollectionDefinition("PostgreSQL API integration", DisableParallelization = true)]
public sealed class PostgresApiCollection : ICollectionFixture<PostgresApiFixture>
{
    public const string Name = "PostgreSQL API integration";
}

[Collection(PostgresApiCollection.Name)]
public sealed class ApiIntegrationTests(PostgresApiFixture fixture)
{
    [Fact]
    public async Task StartupAppliesMigrationsSeedsMenuAndReportsReadiness()
    {
        using var response = await fixture.Client.GetAsync("/api/menu");
        response.EnsureSuccessStatusCode();
        using var menu = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
        Assert.True(menu.RootElement.GetArrayLength() >= 1);

        await using var connection = new NpgsqlConnection(fixture.ConnectionString.ConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT COUNT(*) FROM \"__EFMigrationsHistory\"";
        Assert.Equal(2L, (long)(await command.ExecuteScalarAsync())!);
        using var readinessResponse = await fixture.Client.GetAsync("/health/ready");
        readinessResponse.EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task PublicMenuSupportsOrderingAndReservations()
    {
        using var menuResponse = await fixture.Client.GetAsync("/api/menu");
        using var menu = await JsonDocument.ParseAsync(
            await menuResponse.Content.ReadAsStreamAsync());
        var firstDish = menu.RootElement[0];
        var orderRequest = new
        {
            customerName = "Integration Guest",
            pickupTime = "6:30 pm",
            items = new[]
            {
                new
                {
                    menuItemId = firstDish.GetProperty("id").GetGuid(),
                    quantity = 2
                }
            }
        };

        using var orderResponse = await fixture.Client.PostAsJsonAsync(
            "/api/orders", orderRequest);
        Assert.Equal(HttpStatusCode.Created, orderResponse.StatusCode);
        using var order = await JsonDocument.ParseAsync(
            await orderResponse.Content.ReadAsStreamAsync());
        Assert.True(order.RootElement.GetProperty("total").GetDecimal() > 0);

        var date = NextFriday().ToString("yyyy-MM-dd");
        using var reservationResponse = await fixture.Client.PostAsJsonAsync(
            "/api/reservations",
            new
            {
                name = "Integration Guest",
                email = "integration@example.test",
                date,
                guests = 4,
                time = "6:00 pm"
            });
        Assert.Equal(HttpStatusCode.Created, reservationResponse.StatusCode);

        using var availabilityResponse = await fixture.Client.GetAsync(
            $"/api/reservations/availability?date={date}&guests=8");
        availabilityResponse.EnsureSuccessStatusCode();
        using var availability = await JsonDocument.ParseAsync(
            await availabilityResponse.Content.ReadAsStreamAsync());
        Assert.Contains(
            availability.RootElement.EnumerateArray(),
            slot => slot.GetProperty("time").GetString() == "6:00 pm"
                && slot.GetProperty("available").GetBoolean());
    }

    [Fact]
    public async Task OverlappingReservationsRespectPeakCapacityThroughAvailabilityAndBookingApi()
    {
        var date = NextFriday().AddDays(35).ToString("yyyy-MM-dd");

        for (var index = 0; index < 5; index++)
        {
            var time = index < 4 ? "6:00 pm" : "7:00 pm";
            using var response = await fixture.Client.PostAsJsonAsync(
                "/api/reservations",
                new
                {
                    name = $"Overlap Guest {index}",
                    email = $"overlap-{index}@example.test",
                    date,
                    guests = 8,
                    time
                });
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        }

        using var availabilityResponse = await fixture.Client.GetAsync(
            $"/api/reservations/availability?date={date}&guests=1");
        availabilityResponse.EnsureSuccessStatusCode();
        using var availability = await JsonDocument.ParseAsync(
            await availabilityResponse.Content.ReadAsStreamAsync());
        Assert.Contains(
            availability.RootElement.EnumerateArray(),
            slot => slot.GetProperty("time").GetString() == "6:30 pm"
                && !slot.GetProperty("available").GetBoolean());

        using var overlappingBookingResponse = await fixture.Client.PostAsJsonAsync(
            "/api/reservations",
            new
            {
                name = "Over capacity guest",
                email = "over-capacity@example.test",
                date,
                guests = 1,
                time = "6:30 pm"
            });
        Assert.Equal(HttpStatusCode.Conflict, overlappingBookingResponse.StatusCode);
    }

    [Fact]
    public async Task PublicEndpointsRejectInvalidReservationAndOrderInputs()
    {
        var futureDate = NextFriday().AddDays(14).ToString("yyyy-MM-dd");
        var invalidReservations = new[]
        {
            new { name = "Valid Guest", email = "valid@example.test", date = futureDate, guests = 9, time = "6:00 pm" },
            new { name = "Valid Guest", email = "not-an-email", date = futureDate, guests = 2, time = "6:00 pm" },
            new { name = "Valid Guest", email = "valid@example.test", date = futureDate, guests = 2, time = "5:30 pm" }
        };

        foreach (var request in invalidReservations)
        {
            using var response = await fixture.Client.PostAsJsonAsync(
                "/api/reservations", request);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        using var invalidAvailability = await fixture.Client.GetAsync(
            $"/api/reservations/availability?date={futureDate}&guests=9");
        Assert.Equal(HttpStatusCode.BadRequest, invalidAvailability.StatusCode);

        using var invalidPickupTime = await fixture.Client.PostAsJsonAsync(
            "/api/orders",
            new
            {
                customerName = "Valid Guest",
                pickupTime = "5:00 pm",
                items = new[] { new { menuItemId = Guid.NewGuid(), quantity = 1 } }
            });
        Assert.Equal(HttpStatusCode.BadRequest, invalidPickupTime.StatusCode);

        using var invalidQuantity = await fixture.Client.PostAsJsonAsync(
            "/api/orders",
            new
            {
                customerName = "Valid Guest",
                pickupTime = "6:30 pm",
                items = new[] { new { menuItemId = Guid.NewGuid(), quantity = 21 } }
            });
        Assert.Equal(HttpStatusCode.BadRequest, invalidQuantity.StatusCode);
    }

    [Fact]
    public async Task ConcurrentRequestsCannotExceedSeatCapacity()
    {
        var date = NextFriday().AddDays(7).ToString("yyyy-MM-dd");
        var requests = Enumerable.Range(0, 6).Select(index =>
            fixture.Client.PostAsJsonAsync(
                "/api/reservations",
                new
                {
                    name = $"Concurrent Guest {index}",
                    email = $"concurrent-{index}@example.test",
                    date,
                    guests = 8,
                    time = "6:00 pm"
                }));

        var responses = await Task.WhenAll(requests);
        try
        {
            var successCount = responses.Count(response =>
                response.StatusCode == HttpStatusCode.Created);
            Assert.InRange(successCount, 1, 5);
            Assert.All(
                responses.Where(response => response.StatusCode != HttpStatusCode.Created),
                response => Assert.True(
                    response.StatusCode == HttpStatusCode.Conflict,
                    $"Unexpected response {(int)response.StatusCode}: {response.Content.ReadAsStringAsync().GetAwaiter().GetResult()}"));

            await using var db = new RestaurantDbContext(
                new DbContextOptionsBuilder<RestaurantDbContext>()
                    .UseNpgsql(fixture.ConnectionString.ConnectionString)
                    .Options);
            var bookings = await db.Reservations
                .Where(reservation =>
                    reservation.Date == DateOnly.Parse(date)
                    && reservation.Time == new TimeOnly(18, 0))
                .ToListAsync();
            Assert.True(bookings.Sum(reservation => reservation.Guests) <= 40);
        }
        finally
        {
            foreach (var response in responses)
            {
                response.Dispose();
            }
        }
    }

    [Fact]
    public async Task StaffAccountsHaveRoleBoundariesAndAdminCanManageUsers()
    {
        using var anonymousResponse = await fixture.Client.GetAsync("/api/admin/menu");
        Assert.Equal(HttpStatusCode.Unauthorized, anonymousResponse.StatusCode);

        using var admin = await LoginAsync(
            PostgresApiFixture.AdminUsername,
            PostgresApiFixture.AdminPassword);
        var adminToken = admin.RootElement.GetProperty("accessToken").GetString()!;
        var accountRequest = new HttpRequestMessage(HttpMethod.Post, "/api/admin/accounts")
        {
            Content = JsonContent.Create(new
            {
                username = "integration-staff",
                password = "temporary-staff-password",
                role = "Staff"
            })
        };
        accountRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", adminToken);
        using var createAccountResponse = await fixture.Client.SendAsync(accountRequest);
        Assert.Equal(HttpStatusCode.Created, createAccountResponse.StatusCode);

        using var staff = await LoginAsync("integration-staff", "temporary-staff-password");
        Assert.Equal("Staff", staff.RootElement.GetProperty("role").GetString());
        var expiresAt = staff.RootElement.GetProperty("expiresAtUtc").GetDateTime();
        Assert.InRange(
            expiresAt,
            DateTime.UtcNow.AddMinutes(14),
            DateTime.UtcNow.AddMinutes(16));
        var staffToken = staff.RootElement.GetProperty("accessToken").GetString()!;

        using var staffOrders = await AuthorizedGetAsync("/api/admin/orders", staffToken);
        Assert.Equal(HttpStatusCode.OK, staffOrders.StatusCode);
        using var staffMenu = await AuthorizedGetAsync("/api/admin/menu", staffToken);
        Assert.Equal(HttpStatusCode.Forbidden, staffMenu.StatusCode);
        using var adminAccounts = await AuthorizedGetAsync("/api/admin/accounts", staffToken);
        Assert.Equal(HttpStatusCode.Forbidden, adminAccounts.StatusCode);

        var staffAccountId = staff.RootElement.GetProperty("accountId").GetGuid();
        using var disableRequest = new HttpRequestMessage(
            HttpMethod.Patch, $"/api/admin/accounts/{staffAccountId}")
        {
            Content = JsonContent.Create(new
            {
                role = "Staff",
                isActive = false
            })
        };
        disableRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", adminToken);
        using var disabledResponse = await fixture.Client.SendAsync(disableRequest);
        Assert.Equal(HttpStatusCode.OK, disabledResponse.StatusCode);

        using var revokedTokenResponse = await AuthorizedGetAsync(
            "/api/admin/orders", staffToken);
        Assert.Equal(HttpStatusCode.Unauthorized, revokedTokenResponse.StatusCode);

        using var disabledLogin = await fixture.Client.PostAsJsonAsync(
            "/api/admin/auth/token",
            new
            {
                username = "integration-staff",
                password = "temporary-staff-password"
            });
        Assert.Equal(HttpStatusCode.Unauthorized, disabledLogin.StatusCode);
    }

    [Fact]
    public async Task FiveInvalidPasswordsTriggerTemporaryAccountLockout()
    {
        using var admin = await LoginAsync(
            PostgresApiFixture.AdminUsername,
            PostgresApiFixture.AdminPassword);
        var adminToken = admin.RootElement.GetProperty("accessToken").GetString()!;
        var createRequest = new HttpRequestMessage(HttpMethod.Post, "/api/admin/accounts")
        {
            Content = JsonContent.Create(new
            {
                username = "locked-test-user",
                password = "temporary-password-123",
                role = "Staff"
            })
        };
        createRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", adminToken);
        using var created = await fixture.Client.SendAsync(createRequest);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);

        for (var attempt = 0; attempt < 5; attempt++)
        {
            using var response = await fixture.Client.PostAsJsonAsync(
                "/api/admin/auth/token",
                new { username = "locked-test-user", password = "incorrect-password" });
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }

        await using var db = new RestaurantDbContext(
            new DbContextOptionsBuilder<RestaurantDbContext>()
                .UseNpgsql(fixture.ConnectionString.ConnectionString)
                .Options);
        var account = await db.StaffAccounts.SingleAsync(
            item => item.NormalizedUsername == "LOCKED-TEST-USER");
        Assert.NotNull(account.LockoutEndUtc);
        Assert.InRange(
            account.LockoutEndUtc.Value,
            DateTime.UtcNow.AddMinutes(14),
            DateTime.UtcNow.AddMinutes(16));
    }

    [Fact]
    public async Task AdminAccountManagementValidatesRolesNamesAndPasswordChanges()
    {
        using var admin = await LoginAsync(
            PostgresApiFixture.AdminUsername,
            PostgresApiFixture.AdminPassword);
        var adminToken = admin.RootElement.GetProperty("accessToken").GetString()!;
        var adminAccountId = admin.RootElement.GetProperty("accountId").GetGuid();

        using var duplicateAccountRequest = new HttpRequestMessage(
            HttpMethod.Post, "/api/admin/accounts")
        {
            Content = JsonContent.Create(new
            {
                username = PostgresApiFixture.AdminUsername,
                password = "another-valid-password",
                role = "Staff"
            })
        };
        duplicateAccountRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", adminToken);
        using var duplicateAccountResponse = await fixture.Client.SendAsync(
            duplicateAccountRequest);
        Assert.Equal(HttpStatusCode.Conflict, duplicateAccountResponse.StatusCode);

        using var invalidRoleRequest = new HttpRequestMessage(
            HttpMethod.Post, "/api/admin/accounts")
        {
            Content = JsonContent.Create(new
            {
                username = "invalid-role-user",
                password = "temporary-password-123",
                role = "Owner"
            })
        };
        invalidRoleRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", adminToken);
        using var invalidRoleResponse = await fixture.Client.SendAsync(invalidRoleRequest);
        Assert.Equal(HttpStatusCode.BadRequest, invalidRoleResponse.StatusCode);

        using var selfDemotionRequest = new HttpRequestMessage(
            HttpMethod.Patch, $"/api/admin/accounts/{adminAccountId}")
        {
            Content = JsonContent.Create(new
            {
                role = "Staff",
                isActive = true
            })
        };
        selfDemotionRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", adminToken);
        using var selfDemotionResponse = await fixture.Client.SendAsync(selfDemotionRequest);
        Assert.Equal(HttpStatusCode.Conflict, selfDemotionResponse.StatusCode);

        using var createStaffRequest = new HttpRequestMessage(
            HttpMethod.Post, "/api/admin/accounts")
        {
            Content = JsonContent.Create(new
            {
                username = "password-change-user",
                password = "temporary-password-123",
                role = "Staff"
            })
        };
        createStaffRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", adminToken);
        using var createStaffResponse = await fixture.Client.SendAsync(createStaffRequest);
        Assert.Equal(HttpStatusCode.Created, createStaffResponse.StatusCode);
        using var createdAccount = await JsonDocument.ParseAsync(
            await createStaffResponse.Content.ReadAsStreamAsync());
        var staffAccountId = createdAccount.RootElement.GetProperty("id").GetGuid();

        using var passwordUpdateRequest = new HttpRequestMessage(
            HttpMethod.Patch, $"/api/admin/accounts/{staffAccountId}")
        {
            Content = JsonContent.Create(new
            {
                role = "Staff",
                isActive = true,
                newPassword = "replacement-password-456"
            })
        };
        passwordUpdateRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", adminToken);
        using var passwordUpdateResponse = await fixture.Client.SendAsync(
            passwordUpdateRequest);
        Assert.Equal(HttpStatusCode.OK, passwordUpdateResponse.StatusCode);

        using var oldPasswordResponse = await fixture.Client.PostAsJsonAsync(
            "/api/admin/auth/token",
            new { username = "password-change-user", password = "temporary-password-123" });
        Assert.Equal(HttpStatusCode.Unauthorized, oldPasswordResponse.StatusCode);

        using var replacementPassword = await LoginAsync(
            "password-change-user", "replacement-password-456");
        Assert.Equal(
            "Staff",
            replacementPassword.RootElement.GetProperty("role").GetString());
    }

    [Fact]
    public async Task LegacyEnsureCreatedSchemaIsBaselinedWithoutLosingData()
    {
        await fixture.VerifyLegacyDatabaseBaselineAsync();
    }

    private async Task<JsonDocument> LoginAsync(string username, string password)
    {
        using var response = await fixture.Client.PostAsJsonAsync(
            "/api/admin/auth/token",
            new { username, password });
        response.EnsureSuccessStatusCode();
        return await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
    }

    private async Task<HttpResponseMessage> AuthorizedGetAsync(
        string path,
        string token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await fixture.Client.SendAsync(request);
    }

    private static DateOnly NextFriday()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var daysUntilFriday = ((int)DayOfWeek.Friday - (int)today.DayOfWeek + 7) % 7;
        return today.AddDays(daysUntilFriday == 0 ? 7 : daysUntilFriday);
    }
}
