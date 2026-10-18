using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;

namespace Sorrel.Api.Controllers;

[ApiController]
[Route("api/menu")]
public sealed class MenuController(RestaurantDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<MenuItemResponse>>> GetMenu(
        CancellationToken cancellationToken)
    {
        var items = await db.MenuItems
            .AsNoTracking()
            .Where(item => item.IsAvailable)
            .OrderBy(item => item.Category)
            .ThenBy(item => item.Name)
            .ToListAsync(cancellationToken);

        return Ok(items.Select(MenuItemResponse.From).ToList());
    }
}
