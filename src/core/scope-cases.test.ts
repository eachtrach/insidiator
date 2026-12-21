import { describe, it, expect } from "vitest";
import cases from "./scope-cases.json";
import { checkScope, scopeValueForTarget, validateTarget } from "./scope";
import { TOOLS } from "./tools";

// The same cases run against the backend check in src-tauri/src/scope.rs.
describe("scope cases shared with the backend", () => {
  it.each(cases)("$target in $scope -> $allowed", ({ target, scope, allowed }) => {
    const entries = scope.map((value) => ({ id: value, value, addedAt: 0 }));
    expect(checkScope(target, entries).allowed).toBe(allowed);
  });
});

describe("URL targets", () => {
  it("accepts every tool's own example target", () => {
    for (const t of TOOLS) {
      const example = t.params.find((p) => p.isTarget)?.placeholder?.split(" or ")[0];
      if (example) expect(validateTarget(example), `${t.id}: ${example}`).toBeNull();
    }
  });
  it("adds the host, not the path, to scope", () => {
    expect(scopeValueForTarget("https://good.com/FUZZ")).toBe("good.com");
    expect(scopeValueForTarget("https://good.com?next=a@b.com")).toBe("good.com");
  });
});
