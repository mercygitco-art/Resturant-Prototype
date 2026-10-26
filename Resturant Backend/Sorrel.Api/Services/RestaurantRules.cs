using System.Globalization;

namespace Sorrel.Api.Services;

// Shared reservation/pickup rules used by public API validation and covered by backend unit tests.
public static class RestaurantRules
{
    public const int SeatCapacity = 40;

    public static readonly string[] PickupTimes =
        ["6:30 pm", "7:00 pm", "7:30 pm", "8:00 pm", "8:30 pm", "9:00 pm"];

    public static bool TryParseReservationTime(string value, out TimeOnly time) =>
        TimeOnly.TryParseExact(
            value,
            ["h:mm tt", "hh:mm tt"],
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out time);

    public static IReadOnlyList<TimeOnly> ReservationTimes(
        DateOnly date,
        TimeOnly? currentTime = null)
    {
        var (opens, closes) = date.DayOfWeek switch
        {
            DayOfWeek.Sunday => (new TimeOnly(13, 0), new TimeOnly(20, 0)),
            DayOfWeek.Tuesday or DayOfWeek.Wednesday or DayOfWeek.Thursday =>
                (new TimeOnly(18, 0), new TimeOnly(22, 0)),
            DayOfWeek.Friday or DayOfWeek.Saturday =>
                (new TimeOnly(18, 0), new TimeOnly(23, 0)),
            _ => (new TimeOnly(0, 0), new TimeOnly(0, 0))
        };

        if (opens == closes)
        {
            return [];
        }

        var lastStart = closes.AddHours(-2);
        var times = new List<TimeOnly>();
        for (var time = opens; time <= lastStart; time = time.AddMinutes(30))
        {
            times.Add(time);
        }

        return currentTime.HasValue
            ? times.Where(time => time > currentTime.Value).ToList()
            : times;
    }

    public static bool CanAccommodate(
        IEnumerable<ReservationSeatUsage> reservations,
        TimeOnly requestedTime,
        int requestedGuests,
        int seatCapacity = SeatCapacity)
    {
        // Check peak occupancy at each overlapping booking start instead of summing sequential parties.
        var requestedEnd = requestedTime.AddHours(2);
        var overlappingReservations = reservations
            .Where(reservation =>
                reservation.Time < requestedEnd
                && reservation.Time.AddHours(2) > requestedTime)
            .ToArray();
        var checkpoints = overlappingReservations
            .Select(reservation =>
                reservation.Time > requestedTime ? reservation.Time : requestedTime)
            .Append(requestedTime)
            .Where(time => time < requestedEnd)
            .Distinct();

        return checkpoints.All(time =>
            overlappingReservations
                .Where(reservation =>
                    reservation.Time <= time
                    && reservation.Time.AddHours(2) > time)
                .Sum(reservation => reservation.Guests)
            + requestedGuests <= seatCapacity);
    }
}

public sealed record ReservationSeatUsage(TimeOnly Time, int Guests);
