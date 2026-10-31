import React, { useMemo, useState } from "react";
import { sortMenuItems } from "../dishCatalog.js";
import { MenuFilters } from "./MenuFilters.jsx";
import { MenuList } from "./MenuList.jsx";
import { PickupOrder } from "./PickupOrder.jsx";

function matchesDietaryFilters(item, activeFilters) {
  const tags = item.dietaryTags || [];
  return activeFilters.every((filter) => {
    if (filter === "NF") return !tags.includes("N");
    if (filter === "V") return tags.includes("V") || tags.includes("VG");
    return tags.includes(filter);
  });
}

export function MenuSection({ items, loading, error, onRetry, pickupOrder }) {
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dietaryFilters, setDietaryFilters] = useState([]);
  const sortedItems = sortMenuItems(items);
  const filteredItems = useMemo(
    () =>
      sortedItems.filter((item) => matchesDietaryFilters(item, dietaryFilters)),
    [sortedItems, dietaryFilters],
  );
  const menuAvailable = !loading && !error;

  function toggleDietaryFilter(filter) {
    setDietaryFilters((current) =>
      current.includes(filter)
        ? current.filter((value) => value !== filter)
        : [...current, filter],
    );
  }

  return (
    <>
      <section className="sec" id="menu">
        <div className="wrap">
          <h2>Tonight&apos;s menu</h2>
          <MenuFilters
            categoryFilter={categoryFilter}
            dietaryFilters={dietaryFilters}
            onCategoryChange={setCategoryFilter}
            onDietaryToggle={toggleDietaryFilter}
          />
          {loading && sortedItems.length === 0 ? (
            <p role="status">Loading the menu…</p>
          ) : error && sortedItems.length === 0 ? (
            <div role="alert">
              <p>The menu could not be loaded. Check that the restaurant service is running.</p>
              <button type="button" onClick={onRetry}>Try again</button>
            </div>
          ) : sortedItems.length === 0 ? (
            <p>The menu is currently empty.</p>
          ) : (
            <>
              {(loading || error) && (
                <p className="menu-notice" role="status">
                  {loading
                    ? "Loading the live menu. Sample dishes are shown in the meantime."
                    : "Showing the sample menu. Start the restaurant service to load the live menu; ordering is disabled while offline."}
                  {error && <>{" "}<button type="button" className="menu-retry" onClick={onRetry}>Retry</button></>}
                </p>
              )}
              <MenuList
                items={filteredItems}
                categoryFilter={categoryFilter}
                canOrder={menuAvailable && !pickupOrder.placingOrder}
                onAdd={pickupOrder.addItem}
              />
            </>
          )}
        </div>
      </section>
      <PickupOrder
        error={error}
        menuAvailable={menuAvailable}
        order={pickupOrder}
      />
    </>
  );
}
