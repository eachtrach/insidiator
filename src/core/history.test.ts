import { describe, it, expect } from "vitest";
import { diffFindings, findingKey } from "./history";
import type { Finding } from "./types";

const f = (title: string, target: string): Finding => ({ id: title + target, title, severity: "info", target, evidence: "", tags: [] });

describe("history diff", () => {
  it("keys by host and title", () => {
    expect(findingKey(f("a", "h"))).toBe("h|a");
  });
  it("computes added, removed and unchanged", () => {
    const d = diffFindings([f("a", "h"), f("b", "h")], [f("b", "h"), f("c", "h")]);
    expect(d.added.map((x) => x.title)).toEqual(["c"]);
    expect(d.removed.map((x) => x.title)).toEqual(["a"]);
    expect(d.unchanged.map((x) => x.title)).toEqual(["b"]);
  });
  it("treats everything as added against an empty baseline", () => {
    const d = diffFindings([], [f("a", "h")]);
    expect(d.added.length).toBe(1);
    expect(d.removed.length).toBe(0);
  });
});
