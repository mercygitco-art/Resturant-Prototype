import { describe, expect, it } from "vitest";
import { formatPrice, hasDishImage, imageForDish, sortMenuItems } from "./dishCatalog.js";

describe("dish catalog utilities", () => {
  it("sorts menu items by category and then name without mutating input", () => {
    const items = [
      { id: "c", category: "end", name: "Tart" },
      { id: "b", category: "start", name: "Beetroot" },
      { id: "a", category: "start", name: "Asparagus" },
    ];

    expect(sortMenuItems(items).map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(items.map((item) => item.id)).toEqual(["c", "b", "a"]);
  });

  it("matches known dish images and falls back for unknown dishes", () => {
    expect(hasDishImage("Oak-grilled lamb shoulder")).toBe(true);
    expect(imageForDish("Oak-grilled lamb shoulder")).toBe("/images/dish-lamb.jpg");
    expect(hasDishImage("Seasonal salad")).toBe(false);
    expect(imageForDish("Seasonal salad")).toBe("/images/chef-flame.png");
  });

  it("formats prices as US currency", () => {
    expect(formatPrice(12.5)).toBe("$12.50");
  });
});
