import React from "react";

const categories = [
  ["start", "To start"],
  ["fire", "From the fire"],
  ["end", "To finish"],
];

const dietaryOptions = [
  ["V", "Vegetarian"],
  ["VG", "Vegan"],
  ["GF", "Gluten-free"],
  ["NF", "Nut-free"],
];

export { categories };

export function MenuFilters({
  categoryFilter,
  dietaryFilters,
  onCategoryChange,
  onDietaryToggle,
}) {
  return (
    <>
      <div className="tabs" role="group" aria-label="Filter menu">
        <button
          type="button"
          aria-pressed={categoryFilter === "all"}
          onClick={() => onCategoryChange("all")}
        >
          All
        </button>
        {categories.map(([category, label]) => (
          <button
            type="button"
            key={category}
            aria-pressed={categoryFilter === category}
            onClick={() => onCategoryChange(category)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="dtabs" role="group" aria-label="Dietary filters">
        {dietaryOptions.map(([filter, label]) => (
          <button
            type="button"
            key={filter}
            aria-pressed={dietaryFilters.includes(filter)}
            onClick={() => onDietaryToggle(filter)}
          >
            {label}
          </button>
        ))}
        <small>Tags are a guide. Tell us about allergies when you book.</small>
      </div>
    </>
  );
}
