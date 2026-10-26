using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;

namespace Sorrel.Api.Controllers;

// Staff-facing reservation list and status updates for bookings created through ReservationsController.
[ApiController]
[Authorize(Roles = "Admin,Staff")]
[Route("api/admin/reservations")]
public sealed class AdminReservationsController(RestaurantDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ReservationResponse>>> GetAll(
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        CancellationToken cancellationToken = default)
    {
        if (from.HasValue && to.HasValue && from > to)
        {
            return BadRequest(new ProblemDetails { Title = "'from' must be on or before 'to'.", Status = 400 });
        }

        var query = db.Reservations.AsNoTracking();
        if (from.HasValue)
        {
            query = query.Where(reservation => reservation.Date >= from.Value);
        }

        if (to.HasValue)
        {
            query = query.Where(reservation => reservation.Date <= to.Value);
        }

        var reservations = await query
            .OrderBy(reservation => reservation.Date)
            .ThenBy(reservation => reservation.Time)
            .ToListAsync(cancellationToken);
        return Ok(reservations.Select(ReservationResponse.From).ToList());
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<ReservationResponse>> UpdateStatus(
        Guid id,
        ReservationStatusRequest request,
        CancellationToken cancellationToken)
    {
        var status = request.Status.Trim().ToLowerInvariant();
        if (status is not ("pending" or "confirmed" or "cancelled"))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Status must be pending, confirmed, or cancelled.",
                Status = 400
            });
        }

        var reservation = await db.Reservations.FindAsync([id], cancellationToken);
        if (reservation is null)
        {
            return NotFound();
        }

        reservation.Status = status;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ReservationResponse.From(reservation));
    }
}
