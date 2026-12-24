import manifest from "../../src-tauri/bundled-tools.json";
import { describe, it, expect } from "vitest";
import { TOOLS, DOMAINS, getTool, toolsByDomain } from "./tools";
import { buildArgv } from "./argv";
import { checkNmapFlags } from "./nmapFlags";

describe("tool catalog integrity", () => {
  it("has unique tool ids", () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("each tool is well-formed", () => {
    for (const t of TOOLS) {
      expect(t.binary, t.id).toBeTruthy();
      expect(t.name, t.id).toBeTruthy();
      expect(t.presets.length, t.id).toBeGreaterThan(0);
      expect(t.params.length, t.id).toBeGreaterThan(0);
      expect(["recon", "web", "cracking", "traffic"]).toContain(t.domain);
      expect(["brew", "uv"]).toContain(t.install);
    }
  });
  it("structured tools declare a parser", () => {
    for (const t of TOOLS) if (t.structured) expect(t.parser, t.id).toBeTruthy();
  });
  it("every tool declares an install formula (the fallback when not bundled)", () => {
    for (const t of TOOLS) expect(t.formula, t.id).toBeTruthy();
  });
  it("preset ids are unique within each tool", () => {
    for (const t of TOOLS) {
      const ids = t.presets.map((p) => p.id);
      expect(new Set(ids).size, t.id).toBe(ids.length);
    }
  });
  it("scope-needing tools have exactly one target param", () => {
    for (const t of TOOLS) if (t.needsScope) {
      expect(t.params.filter((p) => p.isTarget).length, t.id).toBe(1);
    }
  });
  it("every tool builds argv for every preset without throwing", () => {
    for (const t of TOOLS) {
      for (const preset of t.presets) {
        const vals: Record<string, string> = {};
        for (const p of t.params) vals[p.key] = p.isTarget ? "10.0.0.5" : "x";
        const { argv } = buildArgv(t, preset, vals);
        expect(Array.isArray(argv), `${t.id}/${preset.id}`).toBe(true);
        expect(argv.every((a) => typeof a === "string"), `${t.id}/${preset.id}`).toBe(true);
      }
    }
  });
  it("every nmap preset uses only allowed flags", () => {
    for (const p of getTool("nmap")!.presets) expect(checkNmapFlags(p.flags), p.id).toBeNull();
  });
  it("all four domains have at least one tool", () => {
    for (const d of DOMAINS) expect(toolsByDomain(d.id).length, d.id).toBeGreaterThan(0);
  });
  it("getTool misses gracefully", () => {
    expect(getTool("nonexistent")).toBeUndefined();
  });

  it("the bundled flag matches exactly what the build ships", () => {
    const flagged = TOOLS.filter((t) => t.bundled).map((t) => t.id).sort();
    expect(flagged).toEqual(Object.keys(manifest.tools).sort());
  });
});
