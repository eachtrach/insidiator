// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { CommandSteps } from "./CommandSteps";

describe("CommandSteps", () => {
  it("renders a backtick command as a code element", () => {
    const { container, getByText } = render(<CommandSteps steps={["Run `nmap -p23 host` to check."]} />);
    expect(container.querySelector("code")).toBeTruthy();
    expect(getByText(/nmap -p23 host/)).toBeTruthy();
  });
  it("renders nothing for empty steps", () => {
    const { container } = render(<CommandSteps steps={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
