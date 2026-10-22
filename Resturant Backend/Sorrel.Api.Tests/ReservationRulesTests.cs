using Sorrel.Api.Services;
using Xunit;

namespace Sorrel.Api.Tests;

public sealed class ReservationRulesTests
{
    [Fact]
    public void CanAccommodateCountsReservationsThatOverlapTheRequestedTwoHourWindow()
    {
        ReservationSeatUsage[] existing =
        [
            new(new TimeOnly(18, 30), 20),
            new(new TimeOnly(20, 0), 15)
        ];

        Assert.False(RestaurantRules.CanAccommodate(existing, new TimeOnly(19, 0), 6));
    }

    [Fact]
    public void CanAccommodateAllowsReservationsThatOnlyTouchAtTheTwoHourBoundary()
    {
        ReservationSeatUsage[] existing =
        [
            new(new TimeOnly(18, 30), 40)
        ];

        Assert.True(RestaurantRules.CanAccommodate(existing, new TimeOnly(20, 30), 8));
    }

    [Fact]
    public void CanAccommodateChecksPeakOccupancyInsteadOfSummingSequentialReservations()
    {
        ReservationSeatUsage[] existing =
        [
            new(new TimeOnly(18, 0), 30),
            new(new TimeOnly(20, 0), 30)
        ];

        Assert.True(RestaurantRules.CanAccommodate(existing, new TimeOnly(18, 30), 10));
    }

    [Fact]
    public void ReservationTimesOmitsTimesThatHavePassedToday()
    {
        var times = RestaurantRules.ReservationTimes(
            new DateOnly(2026, 10, 23),
            new TimeOnly(19, 0));

        Assert.DoesNotContain(new TimeOnly(18, 0), times);
        Assert.DoesNotContain(new TimeOnly(19, 0), times);
        Assert.Contains(new TimeOnly(19, 30), times);
    }

    [Fact]
    public void ReservationTimesKeepsAllValidSlotsForFutureDates()
    {
        var times = RestaurantRules.ReservationTimes(new DateOnly(2026, 10, 23));

        Assert.Contains(new TimeOnly(18, 0), times);
        Assert.Contains(new TimeOnly(21, 0), times);
        Assert.DoesNotContain(new TimeOnly(21, 30), times);
    }
}
