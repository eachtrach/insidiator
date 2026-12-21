import { describe, it, expect } from "vitest";
import { webServicesFromFindings } from "./gallery";
import type { Finding } from "./types";

const f = (title: string, target: string, evidence = "", tags: string[] = []): Finding =>
  ({ id: title + target, title, severity: "info", target, evidence, tags });

describe("gallery", () => {
  it("builds one service per web host and prefers https", () => {
    const ws = webServicesFromFindings([
      f("Open port 443/tcp (https)", "10.0.0.5", "nginx 1.25"),
      f("Open port 22/tcp (ssh)", "10.0.0.5", "OpenSSH"),
    ]);
    expect(ws.length).toBe(1);
    expect(ws[0].url).toBe("https://10.0.0.5");
    expect(ws[0].tech).toContain("nginx 1.25");
  });
  it("defaults to http and ignores non-web ports", () => {
    const ws = webServicesFromFindings([f("Open port 80/tcp (http)", "10.0.0.9")]);
    expect(ws[0].url).toBe("http://10.0.0.9");
  });
  it("enriches tech from nuclei findings on the same host", () => {
    const ws = webServicesFromFindings([
      f("Open port 80/tcp (http)", "10.0.0.9"),
      f("nginx version disclosure", "http://10.0.0.9", "", ["nuclei", "tech"]),
    ]);
    expect(ws[0].tech.some((t) => /nginx version/.test(t))).toBe(true);
  });
});
