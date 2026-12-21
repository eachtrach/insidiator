import { describe, it, expect } from "vitest";
import { sortBySeverity, sevRank } from "./severity";
import type { Severity } from "./types";

describe("severity ordering", () => {
  it("ranks crit above info", () => {
    expect(sevRank("crit")).toBeLessThan(sevRank("info"));
  });
  it("sorts most severe first", () => {
    const xs = [{ severity: "low" as Severity }, { severity: "crit" as Severity }, { severity: "med" as Severity }];
    expect(sortBySeverity(xs).map((x) => x.severity)).toEqual(["crit", "med", "low"]);
  });
});
