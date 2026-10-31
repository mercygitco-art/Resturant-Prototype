import React from "react";
import { formatPrice } from "../dishCatalog.js";
import { categories } from "./MenuFilters.jsx";

export function MenuList({ items, categoryFilter, canOrder, onAdd }) {
  return (
    <div className="menu">
      {categories.map(([category, label]) => {
        const categoryItems = items.filter((item) => item.category === category);
        const isFilteredOut =
          categoryFilter !== "all" && categoryFilter !== category;

        return (
          <div
            className={`col${isFilteredOut ? " dim" : ""}`}
            data-c={category}
            key={category}
          >
            <h3>{label}</h3>
            {categoryItems.map((item) => (
              <p className="dish" key={item.id}>
                <b>
                  {item.name}
                  <span className="pr2">
                    <em style={{ fontStyle: "normal" }}>
                      {formatPrice(item.price)}
                    </em>
                    <button
                      className="add"
                      type="button"
                      aria-label={`Add ${item.name} to order`}
                      disabled={!canOrder}
                      onClick={() => onAdd(item)}
                    >
                      +
                    </button>
                  </span>
                </b>
                <span>
                  {item.description}
                  {(item.dietaryTags || []).map((tag) => (
                    <i className="bd" key={tag}>
                      {tag}
                    </i>
                  ))}
                </span>
              </p>
            ))}
          </div>
        );
      })}
    </div>
  );
}
