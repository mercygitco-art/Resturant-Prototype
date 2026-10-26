namespace Sorrel.Api.Models;

// An order stores immutable item-name/price snapshots so later menu edits do not change past receipts.
public sealed class PickupOrder
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string CustomerName { get; set; } = "";
    public string PickupTime { get; set; } = "";
    public decimal Total { get; set; }
    public string Status { get; set; } = "pending";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public List<PickupOrderItem> Items { get; set; } = [];
}

public sealed class PickupOrderItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PickupOrderId { get; set; }
    public Guid MenuItemId { get; set; }
    public string Name { get; set; } = "";
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
}
