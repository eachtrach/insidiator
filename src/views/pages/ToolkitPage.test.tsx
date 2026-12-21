// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { StoreProvider } from "../../core/store";
import { ToolkitPage } from "./ToolkitPage";

beforeEach(() => localStorage.clear());

describe("ToolkitPage", () => {
  it("renders the first tool and its presets", () => {
    const { getAllByText, getByText } = render(<StoreProvider><ToolkitPage domain="recon" /></StoreProvider>);
    expect(getAllByText("Nmap").length).toBeGreaterThan(0);
    expect(getByText("Quick TCP")).toBeTruthy();
  });
  it("shows the demo run button when demo mode is on", () => {
    localStorage.setItem("wh.demo", "true");
    const { getByText } = render(<StoreProvider><ToolkitPage domain="recon" /></StoreProvider>);
    expect(getByText("Run demo")).toBeTruthy();
  });
});
