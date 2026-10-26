using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;
using Sorrel.Api.Models;
using Sorrel.Api.Services;

namespace Sorrel.Api.Controllers;

// Public pickup-order API called by the frontend basket when a guest submits an order.
[ApiController]
[Route("api/orders")]
public sealed class OrdersController(RestaurantDbContext db) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<PickupOrderResponse>> Create(
        PickupOrderRequest request,
        CancellationToken cancellationToken)
    {
        // Resolve item IDs against the live menu so stored snapshots and totals cannot be chosen by the browser.
        if (request.Items is null || request.Items.Count is < 1 or > 30
            || request.Items.Any(item => item is null || item.Quantity is < 1 or > 20))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Add between 1 and 30 menu lines, with quantities from 1 to 20.",
                Status = 400
            });
        }

        if (string.IsNullOrWhiteSpace(request.CustomerName))
        {
            return BadRequest(new ProblemDetails { Title = "Customer name is required.", Status = 400 });
        }

        var pickupTime = request.PickupTime.Trim().ToLowerInvariant();
        if (!RestaurantRules.PickupTimes.Contains(pickupTime, StringComparer.Ordinal))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Choose a pickup time between 6:30 pm and 9:00 pm.",
                Status = 400
            });
        }

        var quantities = request.Items
            .GroupBy(item => item.MenuItemId)
            .Select(group => new { MenuItemId = group.Key, Quantity = group.Sum(item => item.Quantity) })
            .ToList();
        if (quantities.Any(item => item.MenuItemId == Guid.Empty || item.Quantity > 20))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Each menu item quantity must be between 1 and 20.",
                Status = 400
            });
        }

        var menuItems = await db.MenuItems
            .Where(item => item.IsAvailable && quantities.Select(line => line.MenuItemId).Contains(item.Id))
            .ToDictionaryAsync(item => item.Id, cancellationToken);

        if (menuItems.Count != quantities.Count)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "One or more menu items are unavailable. Refresh the menu and try again.",
                Status = 400
            });
        }

        var order = new PickupOrder
        {
            CustomerName = request.CustomerName.Trim(),
            PickupTime = pickupTime,
            Items = quantities.Select(line =>
            {
                var menuItem = menuItems[line.MenuItemId];
                return new PickupOrderItem
                {
                    MenuItemId = menuItem.Id,
                    Name = menuItem.Name,
                    UnitPrice = menuItem.Price,
                    Quantity = line.Quantity
                };
            }).ToList()
        };
        order.Total = PickupOrderPricing.CalculateTotal(order.Items);

        db.PickupOrders.Add(order);
        await db.SaveChangesAsync(cancellationToken);
        return StatusCode(StatusCodes.Status201Created, PickupOrderResponse.From(order));
    }
}
