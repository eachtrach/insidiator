// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { StoreProvider } from "../../core/store";
import { PlaybooksPage } from "./PlaybooksPage";

beforeEach(() => localStorage.clear());

describe("PlaybooksPage", () => {
  it("renders the playbook and the run button", () => {
    const { getByText } = render(<StoreProvider><PlaybooksPage /></StoreProvider>);
    expect(getByText("External recon")).toBeTruthy();
    expect(getByText("Run playbook")).toBeTruthy();
  });
});
