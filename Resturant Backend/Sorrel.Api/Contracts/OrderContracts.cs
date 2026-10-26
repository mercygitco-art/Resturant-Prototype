using System.ComponentModel.DataAnnotations;
using Sorrel.Api.Models;

namespace Sorrel.Api.Contracts;

// Request/response JSON shared by public pickup-order submission and the staff order dashboard.
public sealed class PickupOrderRequest
{
    [Required, StringLength(120, MinimumLength = 2)]
    public string CustomerName { get; init; } = "";

    [Required]
    public string PickupTime { get; init; } = "";

    [Required, MinLength(1), MaxLength(30)]
    public List<PickupOrderLineRequest> Items { get; init; } = [];
}

public sealed class PickupOrderLineRequest
{
    public Guid MenuItemId { get; init; }

    [Range(1, 20)]
    public int Quantity { get; init; }
}

public sealed record PickupOrderLineResponse(
    Guid MenuItemId,
    string Name,
    decimal UnitPrice,
    int Quantity);

public sealed record PickupOrderResponse(
    Guid Id,
    string CustomerName,
    string PickupTime,
    decimal Total,
    string Status,
    DateTime CreatedAtUtc,
    IReadOnlyList<PickupOrderLineResponse> Items)
{
    public static PickupOrderResponse From(PickupOrder order) => new(
        order.Id,
        order.CustomerName,
        order.PickupTime,
        order.Total,
        order.Status,
        order.CreatedAtUtc,
        order.Items.Select(item => new PickupOrderLineResponse(
            item.MenuItemId, item.Name, item.UnitPrice, item.Quantity)).ToList());
}

public sealed class PickupOrderStatusRequest
{
    [Required]
    public string Status { get; init; } = "";
}
