import React, { useState } from "react";
import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { useStore } from "../../core/store";
import { getTool } from "../../core/tools";
import { SEV_CLASS, SEV_LABEL, sortBySeverity, SEV_ORDER } from "../../core/severity";
import { getRemediation } from "../../core/knowledge";
import { StackedSeverity, BarList, HostPortMap, severityCounts } from "../components/charts";
import { NetworkMap } from "../components/NetworkMap";
import { buildReportHtml, reportFileName } from "../../core/report";
import { CommandSteps } from "../components/CommandSteps";
import type { Severity } from "../../core/types";

function NetworkMapCard({ findings }: { findings: import("../../core/types").Finding[] }) {
  if (!findings.some((f) => /open port/i.test(f.title))) return null;
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-head"><h2>Network map</h2><span className="hint">hosts and open ports</span></div>
      <NetworkMap findings={findings} />
    </div>
  );
}

export function FindingsPage() {
  const { runs, clearRuns } = useStore();
  const [sev, setSev] = useState<Severity | "all">("all");
  const [open, setOpen] = useState<string | null>(null);

  const all = runs.flatMap((r) => r.findings.map((f) => ({ ...f, toolId: r.toolId, runAt: r.startedAt })));
  const filtered = sortBySeverity(all.filter((f) => sev === "all" || f.severity === sev));

  const hostCounts = new Map<string, number>();
  all.forEach((f) => hostCounts.set(f.target || "—", (hostCounts.get(f.target || "—") || 0) + 1));
  const hostItems = [...hostCounts].map(([label, value]) => ({ label, value }));
  const toolCounts = new Map<string, number>();
  all.forEach((f) => { const n = getTool(f.toolId)?.name || f.toolId; toolCounts.set(n, (toolCounts.get(n) || 0) + 1); });
  const toolItems = [...toolCounts].map(([label, value]) => ({ label, value }));

  function exportReport() {
    const html = buildReportHtml(all, { generatedAt: Date.now() });
    const blob = new Blob([html], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = reportFileName();
    a.click();
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(all, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `insidiator-findings-${Date.now()}.json`;
    a.click();
  }

  return (
    <AppShell title="Findings" subtitle="Everything surfaced across this session's scans."
      actions={<>
        <button className="btn sm" onClick={exportReport} disabled={all.length === 0}>Export report</button>
        <button className="btn sm" onClick={exportJson} disabled={all.length === 0}>Export JSON</button>
        <button className="btn ghost sm" onClick={clearRuns} disabled={runs.length === 0}>Clear</button>
      </>}>
      <div className="pill-row" style={{ marginBottom: 16 }}>
        <button className={"btn sm" + (sev === "all" ? " primary" : "")} onClick={() => setSev("all")}>All · {all.length}</button>
        {SEV_ORDER.map((s) => {
          const n = all.filter((f) => f.severity === s).length;
          return <button key={s} className={"btn sm" + (sev === s ? " primary" : "")} onClick={() => setSev(s)}>{SEV_LABEL[s]} · {n}</button>;
        })}
      </div>

      {all.length > 0 && (
        <>
          <div className="grid cols-2" style={{ marginBottom: 16 }}>
            <div className="card">
              <div className="card-head"><h2>Severity distribution</h2></div>
              <StackedSeverity counts={severityCounts(all)} />
            </div>
            <div className="card">
              <div className="card-head"><h2>Findings by host</h2></div>
              <BarList items={hostItems} />
            </div>
          </div>
          <div className="grid cols-2" style={{ marginBottom: 16 }}>
            <div className="card">
              <div className="card-head"><h2>Findings by tool</h2></div>
              <BarList items={toolItems} color="var(--low)" />
            </div>
          </div>
          <NetworkMapCard findings={all} />
          <HostPortMap findings={all} />
          <div style={{ height: 16 }} />
        </>
      )}

      {filtered.length === 0 ? (
        <div className="card"><div className="empty"><div className="big">No findings</div>Run a scan from a toolkit to collect findings here.</div></div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <table className="tbl">
            <thead><tr><th style={{ width: 90 }}>Severity</th><th>Finding</th><th style={{ width: 170 }}>Target</th><th style={{ width: 90 }}>Tool</th></tr></thead>
            <tbody>
              {filtered.map((f) => {
                const rem = getRemediation(f.remediationKey);
                const isOpen = open === f.id;
                return (
                  <React.Fragment key={f.id}>
                    <tr style={{ cursor: rem ? "pointer" : "default" }} onClick={() => rem && setOpen(isOpen ? null : f.id)}>
                      <td><span className={"badge " + SEV_CLASS[f.severity]}>{SEV_LABEL[f.severity]}</span></td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{f.title}</div>
                        <div className="muted mono" style={{ fontSize: 11.5 }}>{f.evidence}</div>
                      </td>
                      <td className="mono muted">{f.target}</td>
                      <td className="muted">{getTool(f.toolId)?.name ?? f.toolId}{rem && <Icon name="book" size={13} className="mt-2" />}</td>
                    </tr>
                    {isOpen && rem && (
                      <tr>
                        <td></td>
                        <td colSpan={3} style={{ background: "var(--surface-2)" }}>
                          <div style={{ fontWeight: 600, marginBottom: 6 }}>{rem.title}</div>
                          <div className="dim" style={{ marginBottom: 8 }}>{rem.summary}</div>
                          <div className="fix-block"><div className="fix-label">1 · Verify it's real</div><CommandSteps steps={rem.verify} /></div>
                          <div className="fix-block"><div className="fix-label">2 · Fix</div><CommandSteps steps={rem.remediation} /></div>
                          <div className="fix-block"><div className="fix-label">3 · Retest</div><CommandSteps steps={rem.retest} /></div>
                          <div className="pill-row" style={{ marginTop: 10 }}>{rem.references.map((ref) => (
                            <a key={ref.url} className="badge" href={ref.url} target="_blank" rel="noreferrer">{ref.label} <Icon name="ext" size={11} /></a>
                          ))}</div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
