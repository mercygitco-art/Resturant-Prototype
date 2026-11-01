import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePickupOrder } from "./usePickupOrder.js";
import { apiRequest } from "./api.js";

vi.mock("./api.js", () => ({ apiRequest: vi.fn() }));

const items = [
  { id: "dish-1", name: "Beetroot", price: 12, category: "start" },
  { id: "dish-2", name: "Lamb", price: 28, category: "fire" },
];

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("usePickupOrder", () => {
  it("adds items and calculates totals from the current menu", async () => {
    const { result } = renderHook(() => usePickupOrder(items, false, ""));
    await waitFor(() => expect(result.current.orderItems).toHaveLength(0));

    act(() => {
      result.current.addItem(items[0]);
      result.current.addItem(items[0]);
    });

    expect(result.current.itemCount).toBe(2);
    expect(result.current.total).toBe(24);
    expect(result.current.orderItems[0].quantity).toBe(2);
  });

  it("submits IDs and quantities, then clears the basket", async () => {
    apiRequest.mockResolvedValue({
      customerName: "Alex",
      pickupTime: "6:30 pm",
      total: 12,
    });
    const { result } = renderHook(() => usePickupOrder(items, false, ""));
    await waitFor(() => expect(result.current.orderItems).toHaveLength(0));
    act(() => result.current.addItem(items[0]));

    await act(async () => {
      await result.current.submitOrder(" Alex ", "6:30 pm");
    });

    expect(apiRequest).toHaveBeenCalledWith(
      "/api/orders",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          customerName: "Alex",
          pickupTime: "6:30 pm",
          items: [{ menuItemId: "dish-1", quantity: 1 }],
        }),
      }),
    );
    expect(result.current.itemCount).toBe(0);
    expect(result.current.message).toContain("Thanks, Alex");
  });

  it("does not submit empty or invalid-name orders", async () => {
    const { result } = renderHook(() => usePickupOrder(items, false, ""));
    await waitFor(() => expect(result.current.orderItems).toHaveLength(0));

    await act(async () => result.current.submitOrder("", "6:30 pm"));
    expect(apiRequest).not.toHaveBeenCalled();
    expect(result.current.message).toBe("Add a dish first.");

    act(() => result.current.addItem(items[0]));
    await act(async () => result.current.submitOrder("A", "6:30 pm"));
    expect(apiRequest).not.toHaveBeenCalled();
    expect(result.current.message).toBe("Enter your name to place the order.");
  });
});
