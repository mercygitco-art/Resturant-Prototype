import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MenuSection } from "./MenuSection.jsx";

const menuItems = [
  {
    id: "vegan-start",
    name: "Beetroot",
    description: "Roasted beetroot",
    category: "start",
    price: 12,
    dietaryTags: ["VG", "GF"],
  },
  {
    id: "meat-fire",
    name: "Lamb",
    description: "Wood-fired lamb",
    category: "fire",
    price: 28,
    dietaryTags: ["N"],
  },
];

function renderMenu(overrides = {}) {
  const pickupOrder = {
    addItem: vi.fn(),
    cartOpen: false,
    changeQuantity: vi.fn(),
    itemCount: 0,
    message: "",
    orderItems: [],
    placingOrder: false,
    setCartOpen: vi.fn(),
    storageError: false,
    submitOrder: vi.fn(),
    total: 0,
    ...overrides.pickupOrder,
  };
  render(
    <MenuSection
      items={menuItems}
      loading={false}
      error=""
      onRetry={vi.fn()}
      pickupOrder={pickupOrder}
      {...overrides}
    />,
  );
  return pickupOrder;
}

describe("MenuSection", () => {
  it("filters dishes by category and dietary tags", () => {
    renderMenu();

    fireEvent.click(screen.getByRole("button", { name: "From the fire" }));
    const startCategory = document.querySelector('.col[data-c="start"]');
    expect(within(startCategory).getByText("Beetroot")).toBeVisible();
    expect(startCategory).toHaveClass("dim");

    fireEvent.click(screen.getByRole("button", { name: "Vegan" }));
    expect(screen.getByText("Beetroot")).toBeVisible();
    expect(screen.queryByText("Lamb")).not.toBeInTheDocument();
  });

  it("adds a dish from the menu and disables ordering while offline", () => {
    const pickupOrder = renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Add Beetroot to order" }));
    expect(pickupOrder.addItem).toHaveBeenCalledWith(menuItems[0]);

    render(
      <MenuSection
        items={menuItems}
        loading={false}
        error="offline"
        onRetry={vi.fn()}
        pickupOrder={{ ...pickupOrder, addItem: vi.fn() }}
      />,
    );
    expect(screen.getAllByRole("button", { name: "Add Beetroot to order" })[1]).toBeDisabled();
  });

  it("shows loading and retry states accessibly", () => {
    const onRetry = vi.fn();
    const pickupOrder = {
      addItem: vi.fn(),
      cartOpen: false,
      changeQuantity: vi.fn(),
      itemCount: 0,
      message: "",
      orderItems: [],
      placingOrder: false,
      setCartOpen: vi.fn(),
      storageError: false,
      submitOrder: vi.fn(),
      total: 0,
    };

    const { rerender } = render(
      <MenuSection items={[]} loading={true} error="" onRetry={onRetry} pickupOrder={pickupOrder} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading the menu");

    rerender(
      <MenuSection items={[]} loading={false} error="offline" onRetry={onRetry} pickupOrder={pickupOrder} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
