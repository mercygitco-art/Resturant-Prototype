import React, { useState } from "react";
import { formatPrice, sortMenuItems } from "../dishCatalog.js";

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

function matchesDietaryFilters(item, activeFilters) {
  const tags = item.dietaryTags || [];
  return activeFilters.every((filter) => {
    if (filter === "NF") return !tags.includes("N");
    if (filter === "V") return tags.includes("V") || tags.includes("VG");
    return tags.includes(filter);
  });
}

export function MenuSection({
  items,
  loading,
  error,
  onRetry,
  pickupOrder,
}) {
  // Filters and menu cards render the same API-backed items that App passes to the dish gallery.
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dietaryFilters, setDietaryFilters] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [pickupTime, setPickupTime] = useState("6:30 pm");
  const sortedItems = sortMenuItems(items);
  const order = pickupOrder;
  const menuAvailable = !loading && !error;
  const canOrder = menuAvailable && !order.placingOrder;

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
          <div className="tabs" role="group" aria-label="Filter menu">
            <button
              type="button"
              aria-pressed={categoryFilter === "all"}
              onClick={() => setCategoryFilter("all")}
            >
              All
            </button>
            {categories.map(([category, label]) => (
              <button
                type="button"
                key={category}
                aria-pressed={categoryFilter === category}
                onClick={() => setCategoryFilter(category)}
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
                onClick={() => toggleDietaryFilter(filter)}
              >
                {label}
              </button>
            ))}
            <small>Tags are a guide. Tell us about allergies when you book.</small>
          </div>

          {loading && sortedItems.length === 0 ? (
            <p role="status">Loading the menu…</p>
          ) : error && sortedItems.length === 0 ? (
            <div role="alert">
              <p>The menu could not be loaded. Check that the restaurant service is running.</p>
              <button type="button" onClick={onRetry}>
                Try again
              </button>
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
                  {error && (
                    <>
                      {" "}
                      <button
                        type="button"
                        className="menu-retry"
                        onClick={onRetry}
                      >
                        Retry
                      </button>
                    </>
                  )}
                </p>
              )}
              <div className="menu">
                {categories.map(([category, label]) => {
                  const categoryItems = sortedItems.filter(
                    (item) =>
                      item.category === category &&
                      matchesDietaryFilters(item, dietaryFilters),
                  );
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
                                onClick={() => order.addItem(item)}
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
            </>
          )}
        </div>
      </section>

      <button
        className="cbtn"
        type="button"
        aria-expanded={order.cartOpen}
        aria-controls="pickup-order"
        onClick={() => order.setCartOpen((open) => !open)}
      >
        Order ahead <b>{order.itemCount}</b>
      </button>
      <aside
        className="cd"
        id="pickup-order"
        data-lenis-prevent
        hidden={!order.cartOpen}
        role="region"
        aria-label="Your order"
      >
        <div className="cdh">
          <h3>Your order</h3>
          <button
            className="sm"
            type="button"
            onClick={() => order.setCartOpen(false)}
          >
            Close
          </button>
        </div>
        <div>
          {order.orderItems.length === 0 ? (
            <p>Nothing yet. Add a dish from the menu.</p>
          ) : (
            order.orderItems.map((item) => (
              <div className="cr" key={item.id}>
                <span>{item.name}</span>
                <button
                  className="sm"
                  type="button"
                  aria-label={`Remove one ${item.name}`}
                  disabled={order.placingOrder}
                  onClick={() => order.changeQuantity(item.id, -1)}
                >
                  -
                </button>
                <b>{item.quantity}</b>
                <button
                  className="sm"
                  type="button"
                  aria-label={`Add one ${item.name}`}
                  disabled={order.placingOrder}
                  onClick={() => order.changeQuantity(item.id, 1)}
                >
                  +
                </button>
              </div>
            ))
          )}
        </div>
        <p className="ct">
          Total <b>{formatPrice(order.total)}</b>
        </p>
        <label>
          Pickup time
          <select
            value={pickupTime}
            onChange={(event) => setPickupTime(event.target.value)}
          >
            {["6:30 pm", "7:00 pm", "7:30 pm", "8:00 pm", "8:30 pm", "9:00 pm"].map(
              (time) => (
                <option key={time}>{time}</option>
              ),
            )}
          </select>
        </label>
        <label>
          Name
          <input
            autoComplete="name"
            minLength={2}
            required
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={!canOrder}
          onClick={() => order.submitOrder(customerName, pickupTime)}
        >
          {order.placingOrder
            ? "Placing order…"
            : menuAvailable
              ? "Place order"
              : "Ordering unavailable offline"}
        </button>
        <p className="order-message" role="status">
          {order.message ||
            (error ? "Connect to the restaurant service to submit an order." : "") ||
            (order.storageError ? "Your basket could not be saved on this device." : "")}
        </p>
      </aside>
    </>
  );
}
