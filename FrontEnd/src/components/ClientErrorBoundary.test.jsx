import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientErrorBoundary } from "./ClientErrorBoundary.jsx";
import { reportClientError } from "../observability.js";

vi.mock("../observability.js", () => ({ reportClientError: vi.fn() }));

function BrokenView() {
  throw new Error("Render failed");
}

describe("ClientErrorBoundary", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("reports render failures and presents a recovery message", () => {
    render(
      <ClientErrorBoundary>
        <BrokenView />
      </ClientErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(reportClientError).toHaveBeenCalledWith(
      "react-render",
      expect.objectContaining({ message: "Render failed" }),
    );
  });
});
