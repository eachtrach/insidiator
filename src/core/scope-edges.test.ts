import { describe, it, expect } from "vitest";
import { checkScope, validateScopeValue, normalizeTarget } from "./scope";
import type { ScopeEntry } from "./types";

const e = (value: string): ScopeEntry => ({ id: value, value, addedAt: 0 });

describe("scope CIDR edges", () => {
  it("/0 matches any address", () => {
    expect(checkScope("8.8.8.8", [e("0.0.0.0/0")]).allowed).toBe(true);
  });
  it("/32 matches only the exact host", () => {
    expect(checkScope("10.0.0.5", [e("10.0.0.5/32")]).allowed).toBe(true);
    expect(checkScope("10.0.0.6", [e("10.0.0.5/32")]).allowed).toBe(false);
  });
  it("host match ignores trailing dot and case", () => {
    expect(checkScope("Host.Example.com.", [e("host.example.com")]).allowed).toBe(true);
  });
  it("a hostname is not matched by a CIDR entry", () => {
    expect(checkScope("example.com", [e("10.0.0.0/8")]).allowed).toBe(false);
  });
});

describe("normalizeTarget edges", () => {
  it("strips userinfo", () => {
    expect(normalizeTarget("ftp://user:pass@host.example.com/x")).toBe("host.example.com");
  });
  it("handles a bare host", () => {
    expect(normalizeTarget("host.example.com")).toBe("host.example.com");
  });
});

describe("validateScopeValue", () => {
  it("rejects an out-of-range CIDR suffix", () => {
    expect(validateScopeValue("10.0.0.0/40")).toBeTruthy();
  });
  it("rejects whitespace", () => {
    expect(validateScopeValue("a b")).toBeTruthy();
  });
  it("accepts a valid CIDR and host", () => {
    expect(validateScopeValue("10.0.0.0/24")).toBeNull();
    expect(validateScopeValue("host.example.com")).toBeNull();
  });
});
