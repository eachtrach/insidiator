import { describe, it, expect } from "vitest";
import { buildReportHtml, reportFileName } from "./report";
import type { Finding } from "./types";

const findings: Finding[] = [
  { id: "1", title: "Open port 23/tcp (telnet)", severity: "high", target: "10.0.0.5", evidence: "telnet", remediationKey: "telnet-open", tags: [] },
  { id: "2", title: "Open port 80/tcp (http)", severity: "low", target: "10.0.0.9", evidence: "nginx", remediationKey: "http-plain", tags: [] },
];

describe("report", () => {
  it("builds a full branded HTML document with remediation", () => {
    const html = buildReportHtml(findings, { generatedAt: 0 });
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("INSIDIATOR");
    expect(html).toContain("Open port 23/tcp (telnet)");
    expect(html).toContain("Remediation");
    expect(html).toContain("High (1)");
  });
  it("escapes HTML in finding fields", () => {
    const evil: Finding[] = [{ id: "x", title: "<script>alert(1)</script>", severity: "info", target: "h", evidence: "", tags: [] }];
    const html = buildReportHtml(evil);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });
  it("names the file with a date", () => {
    expect(reportFileName({ generatedAt: 0 })).toMatch(/insidiator-report-\d{4}-\d{2}-\d{2}\.html/);
  });
  it("handles zero findings", () => {
    expect(buildReportHtml([])).toContain("No findings");
  });
});

describe("report verify/retest", () => {
  it("includes verify steps and renders commands as code", () => {
    const html = buildReportHtml(findings, { generatedAt: 0 });
    expect(html).toContain("Verify");
    expect(html).toContain("Retest");
    expect(html).toContain("<code>");
  });
});
