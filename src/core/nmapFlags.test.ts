import { describe, it, expect } from "vitest";
import cases from "./nmap-cases.json";
import { buildArgv } from "./argv";
import { getTool } from "./tools";

// The same cases run against the backend check in src-tauri/src/nmap_args.rs.
describe("nmap extra flags", () => {
  const nmap = getTool("nmap")!;
  it.each(cases)('"$extra" -> $ok', ({ extra, ok }) => {
    const { error } = buildArgv(nmap, nmap.presets[0], { target: "10.0.0.5", extra });
    expect(!error).toBe(ok);
  });
});
