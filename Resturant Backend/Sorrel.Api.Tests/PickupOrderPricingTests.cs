using Sorrel.Api.Models;
using Sorrel.Api.Services;
using Xunit;

namespace Sorrel.Api.Tests;

public sealed class PickupOrderPricingTests
{
    [Fact]
    public void CalculateTotalUsesServerSideUnitPricesAndQuantities()
    {
        PickupOrderItem[] items =
        [
            new() { UnitPrice = 12.50m, Quantity = 2 },
            new() { UnitPrice = 8.25m, Quantity = 1 }
        ];

        Assert.Equal(33.25m, PickupOrderPricing.CalculateTotal(items));
    }
}
