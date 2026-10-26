using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using Sorrel.Api.Models;

namespace Sorrel.Api.Contracts;

// Maps database menu entities to public/admin API responses and validates menu writes from the dashboard.
public sealed record MenuItemResponse(
    Guid Id,
    string Name,
    string Description,
    string Category,
    decimal Price,
    string[] DietaryTags,
    bool IsAvailable)
{
    public static MenuItemResponse From(MenuItem item) => new(
        item.Id,
        item.Name,
        item.Description,
        item.Category,
        item.Price,
        JsonSerializer.Deserialize<string[]>(item.DietaryTagsJson) ?? [],
        item.IsAvailable);
}

public sealed class MenuItemRequest
{
    [Required, StringLength(120, MinimumLength = 1)]
    public string Name { get; init; } = "";

    [Required, StringLength(500)]
    public string Description { get; init; } = "";

    [Required]
    public string Category { get; init; } = "";

    [Range(typeof(decimal), "0.01", "9999.99")]
    public decimal Price { get; init; }

    [Required]
    public string[] DietaryTags { get; init; } = [];

    public bool IsAvailable { get; init; } = true;
}
