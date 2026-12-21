import { describe, it, expect } from "vitest";
import { webHostsFromFindings, webUrlFor, getPlaybook, PLAYBOOKS } from "./playbooks";
import type { Finding } from "./types";

const f = (title: string, target: string): Finding =>
  ({ id: title + target, title, severity: "info", target, evidence: "", tags: [] });

describe("playbook helpers", () => {
  it("extracts only hosts with a web port", () => {
    const findings = [
      f("Open port 22/tcp (ssh)", "10.0.0.1"),
      f("Open port 80/tcp (http)", "10.0.0.1"),
      f("Open port 443/tcp (https)", "10.0.0.2"),
      f("Open port 3306/tcp (mysql)", "10.0.0.3"),
    ];
    expect(webHostsFromFindings(findings).sort()).toEqual(["10.0.0.1", "10.0.0.2"]);
  });
  it("picks https when a TLS port is present", () => {
    const findings = [f("Open port 443/tcp (https)", "10.0.0.2")];
    expect(webUrlFor("10.0.0.2", findings)).toBe("https://10.0.0.2");
  });
  it("defaults to http otherwise", () => {
    const findings = [f("Open port 80/tcp (http)", "10.0.0.1")];
    expect(webUrlFor("10.0.0.1", findings)).toBe("http://10.0.0.1");
  });
  it("has a well-formed external-recon playbook", () => {
    const pb = getPlaybook("external-recon");
    expect(pb).toBeTruthy();
    expect(pb!.steps.length).toBeGreaterThan(0);
    expect(PLAYBOOKS.length).toBeGreaterThan(0);
  });
});
