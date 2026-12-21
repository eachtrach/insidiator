import { describe, it, expect } from "vitest";
import { checkScope, validateTarget, scopeValueForTarget, normalizeTarget } from "./scope";
import type { ScopeEntry } from "./types";

const entry = (value: string): ScopeEntry => ({ id: value, value, addedAt: 0 });

describe("normalizeTarget", () => {
  it("strips scheme, path and port", () => {
    expect(normalizeTarget("https://app.example.com:8443/login")).toBe("app.example.com");
  });
});

describe("checkScope", () => {
  it("blocks when scope is empty", () => {
    expect(checkScope("10.0.0.5", []).allowed).toBe(false);
  });
  it("matches a CIDR range", () => {
    expect(checkScope("192.168.86.42", [entry("192.168.86.0/24")]).allowed).toBe(true);
  });
  it("rejects an IP outside the CIDR", () => {
    expect(checkScope("192.168.87.1", [entry("192.168.86.0/24")]).allowed).toBe(false);
  });
  it("matches a wildcard domain", () => {
    expect(checkScope("api.example.com", [entry("*.example.com")]).allowed).toBe(true);
  });
  it("matches an exact host", () => {
    expect(checkScope("host.example.com", [entry("host.example.com")]).allowed).toBe(true);
  });
});

describe("validateTarget", () => {
  it("flags a malformed IPv4", () => {
    expect(validateTarget("192.168.86.0.0")).toMatch(/not a valid IPv4/);
  });
  it("accepts a valid CIDR", () => {
    expect(validateTarget("192.168.86.0/24")).toBeNull();
  });
  it("accepts a hostname", () => {
    expect(validateTarget("app.example.com")).toBeNull();
  });
  it("flags a bad CIDR suffix", () => {
    expect(validateTarget("10.0.0.0/40")).toMatch(/CIDR/);
  });
});

describe("scopeValueForTarget", () => {
  it("keeps a CIDR intact", () => {
    expect(scopeValueForTarget("192.168.86.0/24")).toBe("192.168.86.0/24");
  });
  it("reduces a URL to its host", () => {
    expect(scopeValueForTarget("https://app.example.com/x")).toBe("app.example.com");
  });
});
