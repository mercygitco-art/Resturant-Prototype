using Sorrel.Api.Models;

namespace Sorrel.Api.Services;

// Calculates order totals from database-priced line items; called by OrdersController, never trusted from the browser.
public static class PickupOrderPricing
{
    public static decimal CalculateTotal(IEnumerable<PickupOrderItem> items) =>
        items.Sum(item => item.UnitPrice * item.Quantity);
}
