import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "./api.js";

const storageKey = "sorrel-cart";

// Restores a display-only basket; authoritative menu IDs and prices are checked by the API on submission.
function readSavedOrder() {
  try {
    const savedOrder = JSON.parse(localStorage.getItem(storageKey) || "{}");
    return savedOrder && typeof savedOrder === "object" ? savedOrder : {};
  } catch (error) {
    console.error("Saved pickup order could not be loaded.", error);
    return {};
  }
}

function quantityFromSavedEntry(entry) {
  const quantity = typeof entry === "number" ? entry : entry?.q;
  return Number.isInteger(quantity) && quantity > 0 && quantity <= 20
    ? quantity
    : 0;
}

export function usePickupOrder(items, menuLoading, menuError) {
  const [savedOrder] = useState(readSavedOrder);
  const [quantities, setQuantities] = useState({});
  const [orderRestored, setOrderRestored] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Reconcile saved names/IDs with the live menu before exposing quantities to the ordering UI.
  useEffect(() => {
    if (menuLoading || menuError || items.length === 0) return;

    const normalizedOrder = {};
    for (const [savedId, entry] of Object.entries(savedOrder)) {
      const savedQuantity = quantityFromSavedEntry(entry);
      const item = items.find(
        (candidate) =>
          candidate.id === savedId ||
          candidate.name === savedId ||
          candidate.name ===
            (savedId === "Oak-grilled lamb"
              ? "Oak-grilled lamb shoulder"
              : savedId),
      );
      if (item && savedQuantity) normalizedOrder[item.id] = savedQuantity;
    }
    setQuantities(normalizedOrder);
    setOrderRestored(true);
  }, [items, menuError, menuLoading, savedOrder]);

  useEffect(() => {
    if (!orderRestored || menuLoading || menuError) return;

    try {
      localStorage.setItem(storageKey, JSON.stringify(quantities));
      setStorageError(false);
    } catch (error) {
      console.error("Pickup basket could not be saved.", error);
      setStorageError(true);
    }
  }, [menuError, menuLoading, orderRestored, quantities]);

  // This hook is shared by the dish gallery and menu cart; the backend recalculates the final total.
  const orderItems = useMemo(
    () =>
      items
        .filter((item) => quantities[item.id] > 0)
        .map((item) => ({ ...item, quantity: quantities[item.id] })),
    [items, quantities],
  );
  const itemCount = orderItems.reduce((total, item) => total + item.quantity, 0);
  const total = orderItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  function addItem(item) {
    if (placingOrder) return;
    if (!items.some((availableItem) => availableItem.id === item.id)) {
      setMessage("This dish is not available for pickup.");
      return;
    }
    if ((quantities[item.id] || 0) >= 20) {
      setMessage("You can order up to 20 of each dish.");
      return;
    }

    setMessage("");
    setQuantities((current) => ({
      ...current,
      [item.id]: (current[item.id] || 0) + 1,
    }));
  }

  function changeQuantity(itemId, change) {
    if (placingOrder) return;
    setMessage("");
    setQuantities((current) => {
      const nextQuantity = (current[itemId] || 0) + change;
      const next = { ...current };
      if (nextQuantity > 20) return current;
      if (nextQuantity < 1) {
        delete next[itemId];
      } else {
        next[itemId] = nextQuantity;
      }
      return next;
    });
  }

  async function submitOrder(customerName, pickupTime) {
    if (orderItems.length === 0) {
      setMessage("Add a dish first.");
      return;
    }
    if (customerName.trim().length < 2) {
      setMessage("Enter your name to place the order.");
      return;
    }

    setPlacingOrder(true);
    setMessage("Sending your pickup order...");
    try {
      // POST only item IDs and quantities so client-side prices are never trusted for order totals.
      const order = await apiRequest("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: customerName.trim(),
          pickupTime,
          items: orderItems.map((item) => ({
            menuItemId: item.id,
            quantity: item.quantity,
          })),
        }),
      });
      setMessage(
        `Thanks, ${order.customerName}. Your pickup order has been received for ${order.pickupTime}. Total: $${Number(order.total).toFixed(2)}.`,
      );
      setQuantities({});
    } catch (error) {
      setMessage(
        error.message || "Your pickup order could not be submitted. Try again.",
      );
    } finally {
      setPlacingOrder(false);
    }
  }

  return {
    addItem,
    cartOpen,
    changeQuantity,
    itemCount,
    message,
    orderItems,
    placingOrder,
    setCartOpen,
    storageError,
    submitOrder,
    total,
  };
}
