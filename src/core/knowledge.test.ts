import { describe, it, expect } from "vitest";
import { KNOWLEDGE, getRemediation } from "./knowledge";
import { demoFor } from "./demo";

describe("remediation knowledge base", () => {
  it("has unique keys", () => {
    const keys = KNOWLEDGE.map((k) => k.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("every entry has steps and valid references", () => {
    for (const k of KNOWLEDGE) {
      expect(k.remediation.length, k.key).toBeGreaterThan(0);
      expect(k.references.length, k.key).toBeGreaterThan(0);
      for (const r of k.references) expect(r.url.startsWith("http"), k.key).toBe(true);
      expect(["crit", "high", "med", "low", "info"]).toContain(k.severity);
    }
  });
  it("getRemediation resolves known keys and misses gracefully", () => {
    expect(getRemediation("telnet-open")?.key).toBe("telnet-open");
    expect(getRemediation("does-not-exist")).toBeUndefined();
    expect(getRemediation(undefined)).toBeUndefined();
  });
  it("every remediationKey emitted by nmap demo exists in the KB", () => {
    const keys = demoFor("nmap").findings.map((f) => f.remediationKey).filter(Boolean) as string[];
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(getRemediation(k), `missing KB entry: ${k}`).toBeTruthy();
  });
});

describe("verify and retest", () => {
  it("every entry has verify and retest steps", () => {
    for (const k of KNOWLEDGE) {
      expect(k.verify.length, k.key).toBeGreaterThan(0);
      expect(k.retest.length, k.key).toBeGreaterThan(0);
    }
  });
});
