using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Models;

namespace Sorrel.Api.Data;

// Inserts starter menu content only for an empty database; public reads and admin edits use the same DbSet.
public sealed class MenuSeeder(RestaurantDbContext db)
{
    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        if (await db.MenuItems.AnyAsync(cancellationToken))
        {
            return;
        }

        db.MenuItems.AddRange(
            Item("Charred sourdough", "Cultured butter, smoked sea salt", "start", 6, ["V"]),
            Item("Sorrel & pea soup", "Crème fraîche, chive oil", "start", 9, ["V", "GF"]),
            Item("Ember beetroot", "Whipped goat's cheese, hazelnut", "start", 11, ["V", "GF", "N"]),
            Item("Whole sea bream", "Fennel, lemon, salsa verde", "fire", 34, ["GF"]),
            Item("Oak-grilled lamb shoulder", "Wild garlic, anchovy, new potatoes", "fire", 29, ["GF"]),
            Item("Hen of the woods", "Charred leek, miso, sourdough crumb", "fire", 22, ["V", "VG"]),
            Item("Burnt honey tart", "Thyme cream", "end", 9, ["V"]),
            Item("Smoked chocolate pot", "Olive oil, sea salt", "end", 8, ["V", "GF"]),
            Item("Rhubarb & sorrel sorbet", "Served with shortbread", "end", 7, ["V", "VG"]));

        await db.SaveChangesAsync(cancellationToken);
    }

    private static MenuItem Item(
        string name,
        string description,
        string category,
        decimal price,
        string[] tags) => new()
    {
        Name = name,
        Description = description,
        Category = category,
        Price = price,
        DietaryTagsJson = System.Text.Json.JsonSerializer.Serialize(tags)
    };
}
