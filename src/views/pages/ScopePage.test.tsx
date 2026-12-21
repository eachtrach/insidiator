// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { StoreProvider } from "../../core/store";
import { ScopePage } from "./ScopePage";

beforeEach(() => localStorage.clear());

describe("ScopePage", () => {
  it("adds a target then removes it", () => {
    const { getByPlaceholderText, getByText, queryByText, container } = render(
      <StoreProvider><ScopePage /></StoreProvider>
    );
    const input = getByPlaceholderText(/10\.0\.0\.0\/24/);
    fireEvent.change(input, { target: { value: "192.168.1.0/24" } });
    fireEvent.click(getByText("Add"));
    expect(getByText("192.168.1.0/24")).toBeTruthy();

    const removeBtns = container.querySelectorAll("table .btn.ghost");
    fireEvent.click(removeBtns[removeBtns.length - 1]);
    expect(queryByText("192.168.1.0/24")).toBeNull();
  });

  it("rejects an invalid scope value", () => {
    const { getByPlaceholderText, getByText, queryByText } = render(
      <StoreProvider><ScopePage /></StoreProvider>
    );
    fireEvent.change(getByPlaceholderText(/10\.0\.0\.0\/24/), { target: { value: "10.0.0.0/40" } });
    fireEvent.click(getByText("Add"));
    expect(queryByText("10.0.0.0/40")).toBeNull();
  });
});
