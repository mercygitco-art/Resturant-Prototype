using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;
using Sorrel.Api.Models;
using Sorrel.Api.Services;

namespace Sorrel.Api.Controllers;

[ApiController]
[Route("api/reservations")]
public sealed class ReservationsController(RestaurantDbContext db) : ControllerBase
{
    [HttpGet("availability")]
    public async Task<ActionResult<IReadOnlyList<AvailabilitySlotResponse>>> GetAvailability(
        [FromQuery] DateOnly date,
        [FromQuery] int guests = 2,
        CancellationToken cancellationToken = default)
    {
        if (guests is < 1 or > 8)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Guest count must be between 1 and 8.",
                Status = 400
            });
        }

        if (date < DateOnly.FromDateTime(DateTime.UtcNow))
        {
            return BadRequest(new ProblemDetails { Title = "Date must be today or later.", Status = 400 });
        }

        var times = RestaurantRules.ReservationTimes(date);
        var reservedSeats = await db.Reservations
            .AsNoTracking()
            .Where(reservation => reservation.Date == date && reservation.Status != "cancelled")
            .GroupBy(reservation => reservation.Time)
            .Select(group => new { Time = group.Key, Seats = group.Sum(reservation => reservation.Guests) })
            .ToDictionaryAsync(item => item.Time, item => item.Seats, cancellationToken);

        return Ok(times.Select(time => new AvailabilitySlotResponse(
            FormatTime(time),
            !reservedSeats.TryGetValue(time, out var seats)
                || seats + guests <= RestaurantRules.SeatCapacity)).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<ReservationResponse>> Create(
        ReservationRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Email))
        {
            return BadRequest(new ProblemDetails { Title = "Name and email are required.", Status = 400 });
        }

        if (request.Date < DateOnly.FromDateTime(DateTime.UtcNow))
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

        await using var transaction = await db.Database.BeginTransactionAsync(
            System.Data.IsolationLevel.Serializable, cancellationToken);

        var reservedSeats = await db.Reservations
            .Where(reservation =>
                reservation.Date == request.Date
                && reservation.Time == time
                && reservation.Status != "cancelled")
            .SumAsync(reservation => (int?)reservation.Guests, cancellationToken) ?? 0;

        if (reservedSeats + request.Guests > RestaurantRules.SeatCapacity)
        {
            await transaction.RollbackAsync(cancellationToken);
            return Conflict(new ProblemDetails
            {
                Title = "That time is fully booked. Please choose another time.",
                Status = StatusCodes.Status409Conflict
            });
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
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return StatusCode(StatusCodes.Status201Created, ReservationResponse.From(reservation));
    }

    private static string FormatTime(TimeOnly time) =>
        time.ToString("h:mm tt", CultureInfo.InvariantCulture).ToLowerInvariant();
}
