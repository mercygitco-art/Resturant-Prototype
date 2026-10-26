using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;
using Sorrel.Api.Models;

namespace Sorrel.Api.Controllers;

// Admin-only CRUD for the menu records served publicly by MenuController and used to price pickup orders.
[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/admin/menu")]
public sealed class AdminMenuController(RestaurantDbContext db) : ControllerBase
{
    private static readonly HashSet<string> Categories = ["start", "fire", "end"];
    private static readonly HashSet<string> DietaryTags = ["V", "VG", "GF", "N"];

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<MenuItemResponse>>> GetAll(
        CancellationToken cancellationToken)
    {
        var items = await db.MenuItems
            .AsNoTracking()
            .OrderBy(item => item.Category)
            .ThenBy(item => item.Name)
            .ToListAsync(cancellationToken);
        return Ok(items.Select(MenuItemResponse.From).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<MenuItemResponse>> Create(
        MenuItemRequest request,
        CancellationToken cancellationToken)
    {
        if (!Validate(request, out var error))
        {
            return BadRequest(new ProblemDetails { Title = error, Status = 400 });
        }

        var item = ToEntity(request);
        db.MenuItems.Add(item);
        await db.SaveChangesAsync(cancellationToken);
        return StatusCode(StatusCodes.Status201Created, MenuItemResponse.From(item));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<MenuItemResponse>> Update(
        Guid id,
        MenuItemRequest request,
        CancellationToken cancellationToken)
    {
        if (!Validate(request, out var error))
        {
            return BadRequest(new ProblemDetails { Title = error, Status = 400 });
        }

        var item = await db.MenuItems.FindAsync([id], cancellationToken);
        if (item is null)
        {
            return NotFound();
        }

        item.Name = request.Name.Trim();
        item.Description = request.Description.Trim();
        item.Category = request.Category;
        item.Price = request.Price;
        item.DietaryTagsJson = JsonSerializer.Serialize(request.DietaryTags.Distinct());
        item.IsAvailable = request.IsAvailable;

        await db.SaveChangesAsync(cancellationToken);
        return Ok(MenuItemResponse.From(item));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var item = await db.MenuItems.FindAsync([id], cancellationToken);
        if (item is null)
        {
            return NotFound();
        }

        item.IsAvailable = false;
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private static bool Validate(MenuItemRequest request, out string error)
    {
        if (!Categories.Contains(request.Category))
        {
            error = "Category must be 'start', 'fire', or 'end'.";
            return false;
        }

        if (request.DietaryTags.Any(tag => !DietaryTags.Contains(tag)))
        {
            error = "Dietary tags may only be V, VG, GF, or N.";
            return false;
        }

        error = "";
        return true;
    }

    private static MenuItem ToEntity(MenuItemRequest request) => new()
    {
        Name = request.Name.Trim(),
        Description = request.Description.Trim(),
        Category = request.Category,
        Price = request.Price,
        DietaryTagsJson = JsonSerializer.Serialize(request.DietaryTags.Distinct()),
        IsAvailable = request.IsAvailable
    };
}
