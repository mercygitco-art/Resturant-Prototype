namespace Sorrel.Api.Models;

// Persisted menu row shared by public menu reads, admin edits, and server-side order pricing.
public sealed class MenuItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Category { get; set; } = "";
    public decimal Price { get; set; }
    public string DietaryTagsJson { get; set; } = "[]";
    public bool IsAvailable { get; set; } = true;
}
