import { startScan, onScanLine, onScanDone, inTauri } from "./api";
import { demoFor } from "./demo";
import { stripAnsi } from "./text";
import { uid } from "./store";
import type { Finding } from "./types";
import { webHostsFromFindings, webUrlFor } from "./playbooks";

export interface StepReq {
  toolId: string;
  binary: string;
  argv: string[];
  target: string;
  parser?: string;
}
export interface StepResult { findings: Finding[]; output: string; exitCode: number | null; }

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Run one tool to completion and resolve with its findings and output.
 *  In demo mode it synthesizes from the demo data; otherwise it drives the
 *  backend and awaits the matching scan:done event. */
export async function runScanOnce(
  req: StepReq, scopeValues: string[], onLine: (s: string) => void, demo: boolean,
): Promise<StepResult> {
  const runId = uid();
  if (demo) {
    const d = demoFor(req.toolId);
    for (const l of d.lines) onLine(l);
    await delay(60);
    return { findings: d.findings, output: d.lines.join("\n"), exitCode: 0 };
  }
  if (!inTauri) throw new Error("backend-unavailable");
  return new Promise<StepResult>((resolve, reject) => {
    let output = "";
    let offLine = () => {};
    let offDone = () => {};
    let settled = false;
    const cleanup = () => { offLine(); offDone(); };
    onScanLine((e) => {
      if (e.runId !== runId) return;
      const c = stripAnsi(e.line);
      output += c + "\n";
      onLine(c);
    }).then((f) => { if (settled) f(); else offLine = f; });
    onScanDone((e) => {
      if (e.runId !== runId || settled) return;
      settled = true; cleanup();
      resolve({ findings: e.findings, output, exitCode: e.exitCode });
    }).then((f) => { if (settled) f(); else offDone = f; });
    startScan({ runId, binary: req.binary, argv: req.argv, target: req.target, scope: scopeValues, parser: req.parser })
      .catch((err) => { if (!settled) { settled = true; cleanup(); reject(err); } });
  });
}

export interface PlaybookHooks {
  stepStart: (index: number, label: string) => void;
  line: (index: number, text: string) => void;
  stepDone: (index: number, findings: Finding[]) => void;
  complete: (byTool: { nmap: Finding[]; nuclei: Finding[] }) => void;
}

export async function runExternalRecon(
  target: string, scopeValues: string[], demo: boolean, hooks: PlaybookHooks,
): Promise<void> {
  // Step 1 — nmap service scan
  hooks.stepStart(0, `Scanning ${target} with nmap`);
  const s1 = await runScanOnce(
    { toolId: "nmap", binary: "nmap", argv: ["-sV", "-T4", "-Pn", target], target, parser: "nmap" },
    scopeValues, (l) => hooks.line(0, l), demo);
  hooks.stepDone(0, s1.findings);

  // Step 2 — nuclei on each discovered web host
  const webHosts = webHostsFromFindings(s1.findings);
  const nucleiFindings: Finding[] = [];
  if (webHosts.length === 0) {
    hooks.complete({ nmap: s1.findings, nuclei: [] });
    return;
  }
  hooks.stepStart(1, `Checking ${webHosts.length} web host${webHosts.length > 1 ? "s" : ""} with nuclei`);
  for (const host of webHosts) {
    const url = webUrlFor(host, s1.findings);
    hooks.line(1, `\u2192 ${url}`);
    const r = await runScanOnce(
      { toolId: "nuclei", binary: "nuclei", argv: ["-u", url, "-severity", "info,low,medium,high,critical"], target: url, parser: "nuclei" },
      scopeValues, (l) => hooks.line(1, l), demo);
    nucleiFindings.push(...r.findings);
  }
  hooks.stepDone(1, nucleiFindings);
  hooks.complete({ nmap: s1.findings, nuclei: nucleiFindings });
}
