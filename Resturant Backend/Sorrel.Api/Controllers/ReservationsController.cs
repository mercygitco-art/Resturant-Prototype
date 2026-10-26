using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;
using Sorrel.Api.Models;
using Sorrel.Api.Services;

namespace Sorrel.Api.Controllers;

// Public booking API used by ReservationSection for availability checks and persisted requests.
[ApiController]
[Route("api/reservations")]
public sealed class ReservationsController(
    RestaurantDbContext db,
    TimeZoneInfo restaurantTimeZone) : ControllerBase
{
    [HttpGet("availability")]
    public async Task<ActionResult<IReadOnlyList<AvailabilitySlotResponse>>> GetAvailability(
        [FromQuery] DateOnly date,
        [FromQuery] int guests = 2,
        CancellationToken cancellationToken = default)
    {
        // Combine restaurant opening rules with persisted bookings to return selectable slots to the browser.
        if (guests is < 1 or > 8)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Guest count must be between 1 and 8.",
                Status = 400
            });
        }

        var now = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, restaurantTimeZone);
        var today = DateOnly.FromDateTime(now.DateTime);
        if (date < today)
        {
            return BadRequest(new ProblemDetails { Title = "Date must be today or later.", Status = 400 });
        }

        TimeOnly? currentTime = date == today ? TimeOnly.FromDateTime(now.DateTime) : null;
        var times = RestaurantRules.ReservationTimes(date, currentTime);
        var reservations = await db.Reservations
            .AsNoTracking()
            .Where(reservation => reservation.Date == date && reservation.Status != "cancelled")
            .Select(reservation => new ReservationSeatUsage(reservation.Time, reservation.Guests))
            .ToListAsync(cancellationToken);

        return Ok(times
            .Select(time => new AvailabilitySlotResponse(
                FormatTime(time),
                RestaurantRules.CanAccommodate(reservations, time, guests)))
            .ToList());
    }

    [HttpPost]
    public async Task<ActionResult<ReservationResponse>> Create(
        ReservationRequest request,
        CancellationToken cancellationToken)
    {
        // Revalidate client-selected values and use a serializable transaction to prevent overbooking under concurrency.
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Email))
        {
            return BadRequest(new ProblemDetails { Title = "Name and email are required.", Status = 400 });
        }

        var now = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, restaurantTimeZone);
        var today = DateOnly.FromDateTime(now.DateTime);
        if (request.Date < today)
        {
            return BadRequest(new ProblemDetails { Title = "Date must be today or later.", Status = 400 });
        }

        if (!RestaurantRules.TryParseReservationTime(request.Time, out var time)
            || !RestaurantRules.ReservationTimes(request.Date).Contains(time))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Choose a reservation time during the restaurant's opening hours.",
                Status = 400
            });
        }

        if (request.Date == today && time <= TimeOnly.FromDateTime(now.DateTime))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Choose a reservation time that has not passed.",
                Status = 400
            });
        }

        for (var attempt = 0; attempt < 3; attempt++)
        {
            var retry = false;
            await using (var transaction = await db.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Serializable, cancellationToken))
            {
                var reservations = await db.Reservations
                    .AsNoTracking()
                    .Where(reservation =>
                        reservation.Date == request.Date
                        && reservation.Status != "cancelled")
                    .Select(reservation =>
                        new ReservationSeatUsage(reservation.Time, reservation.Guests))
                    .ToListAsync(cancellationToken);

                if (!RestaurantRules.CanAccommodate(reservations, time, request.Guests))
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return CapacityConflict();
                }

                var reservation = new Reservation
                {
                    Name = request.Name.Trim(),
                    Email = request.Email.Trim(),
                    Date = request.Date,
                    Time = time,
                    Guests = request.Guests
                };

                db.Reservations.Add(reservation);
                try
                {
                    await db.SaveChangesAsync(cancellationToken);
                    await transaction.CommitAsync(cancellationToken);
                    return StatusCode(
                        StatusCodes.Status201Created,
                        ReservationResponse.From(reservation));
                }
                catch (Exception exception) when (IsRetryableTransactionFailure(exception))
                {
                    db.ChangeTracker.Clear();
                    if (attempt == 2)
                    {
                        return CapacityConflict();
                    }

                    retry = true;
                }
            }

            if (!retry)
            {
                break;
            }
        }

        return CapacityConflict();
    }

    private ConflictObjectResult CapacityConflict() => Conflict(new ProblemDetails
    {
        Title = "That time is fully booked or busy. Please choose another time.",
        Status = StatusCodes.Status409Conflict
    });

    // PostgreSQL may abort concurrent serializable transactions; retry those conflicts before returning capacity busy.
    private static bool IsRetryableTransactionFailure(Exception exception)
    {
        for (Exception? cause = exception; cause is not null; cause = cause.InnerException)
        {
            if (cause is PostgresException
                {
                    SqlState: PostgresErrorCodes.SerializationFailure
                        or PostgresErrorCodes.DeadlockDetected
                })
            {
                return true;
            }
        }

        return false;
    }

    private static string FormatTime(TimeOnly time) =>
        time.ToString("h:mm tt", CultureInfo.InvariantCulture).ToLowerInvariant();
}
