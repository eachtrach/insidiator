import type { Finding, Severity } from "./types";
import { SEV_ORDER, SEV_LABEL, sortBySeverity } from "./severity";
import { getRemediation } from "./knowledge";

const SEV_HEX: Record<Severity, string> = {
  crit: "#d6303f", high: "#c96a16", med: "#a7820a", low: "#2f6fd0", info: "#6c6a76",
};

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
}

export interface ReportMeta { target?: string; generatedAt?: number; }

export function reportFileName(meta: ReportMeta = {}): string {
  const d = new Date(meta.generatedAt ?? Date.now()).toISOString().slice(0, 10);
  return `insidiator-report-${d}.html`;
}

export function buildReportHtml(findings: Finding[], meta: ReportMeta = {}): string {
  const counts: Record<Severity, number> = { crit: 0, high: 0, med: 0, low: 0, info: 0 };
  for (const f of findings) counts[f.severity]++;
  const total = findings.length;
  const when = new Date(meta.generatedAt ?? Date.now()).toLocaleString();
  const hosts = [...new Set(findings.map((f) => f.target).filter(Boolean))];

  const summaryBar = SEV_ORDER.filter((s) => counts[s] > 0)
    .map((s) => `<span style="display:inline-block;height:10px;width:${Math.max(6, (counts[s] / Math.max(1, total)) * 420)}px;background:${SEV_HEX[s]};border-radius:3px;margin-right:2px" title="${SEV_LABEL[s]}"></span>`)
    .join("");

  const legend = SEV_ORDER.map((s) =>
    `<span class="chip" style="color:${SEV_HEX[s]}">● ${SEV_LABEL[s]}: <b>${counts[s]}</b></span>`).join(" ");

  const sections = SEV_ORDER.filter((s) => counts[s] > 0).map((s) => {
    const rows = sortBySeverity(findings.filter((f) => f.severity === s)).map((f) => {
      const rem = getRemediation(f.remediationKey);
      const codeify = (x: string) => esc(x).replace(/`([^`]+)`/g, "<code>$1</code>");
      const list = (label: string, items: string[]) =>
        items.length ? `<div class="sub"><b>${label}.</b><ul>${items.map((i) => `<li>${codeify(i)}</li>`).join("")}</ul></div>` : "";
      const fix = rem
        ? `<div class="fix">${list("Verify", rem.verify)}${list("Remediation", rem.remediation)}${list("Retest", rem.retest)}` +
          `<div class="refs">${rem.references.map((r) => `<a href="${esc(r.url)}">${esc(r.label)}</a>`).join(" \u00b7 ")}</div></div>`
        : "";
      return `<tr><td class="t">${esc(f.title)}</td><td class="m">${esc(f.target)}</td><td class="m">${esc(f.evidence)}</td></tr>` +
        (fix ? `<tr><td colspan="3">${fix}</td></tr>` : "");
    }).join("");
    return `<h2 style="color:${SEV_HEX[s]}">${SEV_LABEL[s]} (${counts[s]})</h2>
      <table class="findings"><thead><tr><th>Finding</th><th>Target</th><th>Evidence</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Insidiator Security Assessment${meta.target ? " — " + esc(meta.target) : ""}</title>
<style>
  :root{--red:#ef2b35}
  *{box-sizing:border-box}
  body{font:14px/1.5 -apple-system,system-ui,"Segoe UI",sans-serif;color:#1d1c22;margin:0;padding:40px;max-width:900px;margin:0 auto}
  header{border-bottom:3px solid var(--red);padding-bottom:16px;margin-bottom:24px;display:flex;align-items:baseline;gap:12px}
  header .brand{font-weight:800;font-size:24px;letter-spacing:-.5px}
  header .brand .i{color:var(--red)}
  header .sub{color:#6c6a76}
  .meta{color:#6c6a76;font-size:12px;margin-bottom:20px}
  .summary{background:#f6f5f3;border:1px solid #e0dfdb;border-radius:10px;padding:16px 18px;margin-bottom:24px}
  .summary h1{font-size:16px;margin:0 0 10px}
  .chip{font-size:12px;font-weight:600;margin-right:10px;white-space:nowrap}
  h2{font-size:14px;margin:26px 0 8px;border-bottom:1px solid #eee;padding-bottom:4px}
  table.findings{width:100%;border-collapse:collapse;font-size:13px}
  table.findings th{text-align:left;color:#8c8a95;font-size:11px;text-transform:uppercase;letter-spacing:.5px;padding:6px 8px;border-bottom:1px solid #eee}
  table.findings td{padding:8px;border-bottom:1px solid #f1f0ee;vertical-align:top}
  td.t{font-weight:600}
  td.m{font-family:ui-monospace,Menlo,monospace;font-size:12px;color:#56545f}
  .fix{background:#faf9f7;border-left:3px solid var(--red);padding:8px 12px;margin:4px 0;border-radius:4px}
  .fix ul{margin:6px 0 6px 18px}
  .fix .sub{margin:6px 0}
  .fix code{background:#f1f0ee;border:1px solid #e0dfdb;border-radius:4px;padding:0 4px;font-family:ui-monospace,Menlo,monospace;font-size:12px}
  .refs{font-size:11px;color:#6c6a76}
  .refs a{color:#2f6fd0;text-decoration:none}
  table.hosts{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}
  table.hosts td{padding:4px 8px;border-bottom:1px solid #f1f0ee;font-family:ui-monospace,Menlo,monospace}
  footer{margin-top:40px;color:#8c8a95;font-size:11px;border-top:1px solid #eee;padding-top:12px}
  @media print{body{padding:0}a{color:#1d1c22}}
</style></head><body>
<header><div class="brand"><span class="i">●</span> INSIDIATOR</div><div class="sub">Security Assessment Report</div></header>
<div class="meta">${meta.target ? "Scope target: <b>" + esc(meta.target) + "</b> &nbsp;·&nbsp; " : ""}Generated ${esc(when)} &nbsp;·&nbsp; ${hosts.length} host(s) &nbsp;·&nbsp; ${total} finding(s)</div>
<div class="summary">
  <h1>Executive summary</h1>
  <div>${total === 0 ? "No findings were recorded." : `This assessment recorded <b>${total}</b> finding(s) across <b>${hosts.length}</b> host(s).`}</div>
  <div style="margin:12px 0 10px">${summaryBar || ""}</div>
  <div>${legend}</div>
</div>
${total ? `<h2>Hosts</h2><table class="hosts"><tbody>${hosts.map((h) => {
    const hf = findings.filter((f) => f.target === h);
    const worst = SEV_ORDER.find((s) => hf.some((f) => f.severity === s));
    return `<tr><td>${esc(h)}</td><td>${hf.length} finding(s)</td><td style="color:${worst ? SEV_HEX[worst] : "#6c6a76"}">worst: ${worst ? SEV_LABEL[worst] : "—"}</td></tr>`;
  }).join("")}</tbody></table>` : ""}
${sections}
<footer>Generated by Insidiator. Findings reflect the tools run against the authorized scope at the time of assessment.</footer>
</body></html>`;
}
