using Sorrel.Api.Models;

namespace Sorrel.Api.Services;

public static class PickupOrderPricing
{
    public static decimal CalculateTotal(IEnumerable<PickupOrderItem> items) =>
        items.Sum(item => item.UnitPrice * item.Quantity);
}
