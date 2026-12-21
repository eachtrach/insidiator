import { describe, it, expect } from "vitest";
import { evaluate, FRAMEWORKS, getFramework } from "./compliance";
import type { Finding } from "./types";

const f = (key: string): Finding => ({ id: key, title: key, severity: "high", target: "h", evidence: "", remediationKey: key, tags: [] });

describe("compliance", () => {
  it("fails a control with a matching finding", () => {
    const res = evaluate([f("telnet-open")], "nist-800-53");
    const ac17 = res.find((r) => r.control.id === "AC-17")!;
    expect(ac17.state).toBe("fail");
    expect(ac17.failingFindings.length).toBe(1);
  });
  it("passes a control with no matching finding", () => {
    const res = evaluate([f("telnet-open")], "nist-800-53");
    expect(res.find((r) => r.control.id === "IA-2")!.state).toBe("pass");
  });
  it("passes everything with no findings", () => {
    expect(evaluate([], "cis").every((r) => r.state === "pass")).toBe(true);
  });
  it("returns empty for an unknown framework", () => {
    expect(evaluate([], "nope")).toEqual([]);
    expect(getFramework("cis")).toBeTruthy();
    expect(FRAMEWORKS.length).toBeGreaterThan(1);
  });
});
