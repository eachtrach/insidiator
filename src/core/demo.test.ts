import { describe, it, expect } from "vitest";
import { demoFor } from "./demo";

describe("demoFor", () => {
  it("nmap yields findings with open-port titles", () => {
    const r = demoFor("nmap");
    expect(r.findings.length).toBeGreaterThan(0);
    expect(r.findings.every((f) => /open port \d+\//i.test(f.title))).toBe(true);
    expect(r.findings.some((f) => f.severity === "crit")).toBe(true);
  });
  it("nuclei yields findings", () => {
    expect(demoFor("nuclei").findings.length).toBeGreaterThan(0);
  });
  it("tshark respects the count in its output", () => {
    const r = demoFor("tshark", { count: 10 });
    const captured = r.lines.filter((l) => /->/.test(l)).length;
    expect(captured).toBe(10);
  });
  it("raw tools yield output lines and no findings", () => {
    const r = demoFor("john");
    expect(r.lines.length).toBeGreaterThan(0);
    expect(r.findings.length).toBe(0);
  });
});
