using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;

namespace Sorrel.Api.Controllers;

// Staff-facing order queue; state changes here are reflected in the public ordering workflow.
[ApiController]
[Authorize(Roles = "Admin,Staff")]
[Route("api/admin/orders")]
public sealed class AdminOrdersController(RestaurantDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PickupOrderResponse>>> GetAll(
        CancellationToken cancellationToken)
    {
        var orders = await db.PickupOrders
            .AsNoTracking()
            .Include(order => order.Items)
            .OrderByDescending(order => order.CreatedAtUtc)
            .ToListAsync(cancellationToken);
        return Ok(orders.Select(PickupOrderResponse.From).ToList());
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<PickupOrderResponse>> UpdateStatus(
        Guid id,
        PickupOrderStatusRequest request,
        CancellationToken cancellationToken)
    {
        var status = request.Status.Trim().ToLowerInvariant();
        if (status is not ("pending" or "accepted" or "ready" or "completed" or "cancelled"))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Status must be pending, accepted, ready, completed, or cancelled.",
                Status = 400
            });
        }

        var order = await db.PickupOrders
            .Include(item => item.Items)
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (order is null)
        {
            return NotFound();
        }

        order.Status = status;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(PickupOrderResponse.From(order));
    }
}
