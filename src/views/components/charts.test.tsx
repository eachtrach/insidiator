// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { StackedSeverity, BarList, HostPortMap, severityCounts } from "./charts";
import { NetworkMap } from "./NetworkMap";
import type { Finding } from "../../core/types";

const findings: Finding[] = [
  { id: "1", title: "Open port 23/tcp (telnet)", severity: "high", target: "10.0.0.5", evidence: "telnet", remediationKey: "telnet-open", tags: ["nmap", "open-port"] },
  { id: "2", title: "Open port 445/tcp (microsoft-ds)", severity: "crit", target: "10.0.0.5", evidence: "smb", remediationKey: "smb-v1", tags: ["nmap", "open-port"] },
  { id: "3", title: "Open port 80/tcp (http)", severity: "low", target: "10.0.0.9", evidence: "nginx", remediationKey: "http-plain", tags: ["nmap", "open-port"] },
];

describe("severityCounts", () => {
  it("counts per severity", () => {
    const c = severityCounts(findings);
    expect(c.crit).toBe(1);
    expect(c.high).toBe(1);
    expect(c.low).toBe(1);
    expect(c.med).toBe(0);
  });
});

describe("chart components render", () => {
  it("StackedSeverity shows a Critical label", () => {
    const { getByText } = render(<StackedSeverity counts={severityCounts(findings)} />);
    expect(getByText(/Critical/)).toBeTruthy();
  });
  it("BarList renders labels and values", () => {
    const { getByText } = render(<BarList items={[{ label: "alpha", value: 3 }, { label: "beta", value: 1 }]} />);
    expect(getByText("alpha")).toBeTruthy();
    expect(getByText("3")).toBeTruthy();
  });
  it("HostPortMap groups findings by host", () => {
    const { getByText } = render(<HostPortMap findings={findings} />);
    expect(getByText("10.0.0.5")).toBeTruthy();
    expect(getByText("10.0.0.9")).toBeTruthy();
  });
  it("HostPortMap renders nothing without port findings", () => {
    const { container } = render(<HostPortMap findings={[]} />);
    expect(container.firstChild).toBeNull();
  });
  it("NetworkMap renders host nodes", () => {
    const { getByText } = render(<NetworkMap findings={findings} />);
    expect(getByText("10.0.0.5")).toBeTruthy();
  });
});
