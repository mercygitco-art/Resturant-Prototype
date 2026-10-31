import React, { useState } from "react";
import { formatPrice } from "../dishCatalog.js";

export function PickupOrder({ error, menuAvailable, order }) {
  const [customerName, setCustomerName] = useState("");
  const [pickupTime, setPickupTime] = useState("6:30 pm");
  const canOrder = menuAvailable && !order.placingOrder;

  return (
    <>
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
        <div aria-live="polite">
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
                <b aria-label={`${item.quantity} ordered`}>{item.quantity}</b>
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
