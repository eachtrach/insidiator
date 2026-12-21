import { describe, it, expect } from "vitest";
import { runExternalRecon } from "./playbookRunner";
import type { Finding } from "./types";

describe("runExternalRecon (demo chain)", () => {
  it("runs nmap then nuclei and aggregates findings", async () => {
    const starts: number[] = [];
    let combined: { nmap: Finding[]; nuclei: Finding[] } | null = null;
    await runExternalRecon("192.168.86.0/24", [], true, {
      stepStart: (i) => starts.push(i),
      line: () => {},
      stepDone: () => {},
      complete: (byTool) => { combined = byTool; },
    });
    expect(starts).toContain(0);          // nmap step started
    expect(starts).toContain(1);          // nuclei step started (demo nmap exposes a web host)
    expect(combined).not.toBeNull();
    expect(combined!.nmap.length).toBeGreaterThan(0);
    expect(combined!.nuclei.length).toBeGreaterThan(0);
  });
});
