import { useRef, useState } from "react";
import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { useStore, uid } from "../../core/store";
import { PLAYBOOKS, webUrlFor } from "../../core/playbooks";
import { runExternalRecon, runScanOnce } from "../../core/playbookRunner";
import { checkScope, validateTarget, scopeValueForTarget } from "../../core/scope";
import { inTauri } from "../../core/api";
import { StackedSeverity, HostPortMap, severityCounts } from "../components/charts";
import { NetworkMap } from "../components/NetworkMap";
import { Gallery } from "../components/Gallery";
import { webServicesFromFindings } from "../../core/gallery";
import { saveSnapshot } from "../../core/history";
import type { Finding } from "../../core/types";

type StepStatus = "pending" | "running" | "done" | "error";
interface StepState { label: string; status: StepStatus; output: string; count: number; }

export function PlaybooksPage() {
  const { scope, addScope, demoMode, upsertRun } = useStore();
  const pb = PLAYBOOKS[0];
  const [target, setTarget] = useState("");
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [steps, setSteps] = useState<StepState[]>(() => pb.steps.map((label) => ({ label, status: "pending", output: "", count: 0 })));
  const consoleRefs = useRef<(HTMLDivElement | null)[]>([]);

  const targetErr = target ? validateTarget(target) : null;
  const scopeRes = checkScope(target, scope);
  const canRun = !running && !!target && !targetErr && (demoMode || (inTauri && scopeRes.allowed));

  function patchStep(i: number, patch: Partial<StepState>) {
    setSteps((s) => s.map((st, idx) => (idx === i ? { ...st, ...patch } : st)));
  }

  async function run() {
    setRunning(true); setDone(false); setFindings([]);
    setSteps(pb.steps.map((label) => ({ label, status: "pending", output: "", count: 0 })));
    const scopeValues = scope.map((s) => s.value);
    const runTarget = demoMode ? (target || "192.168.86.0/24") : target;
    try {
      await runExternalRecon(runTarget, scopeValues, demoMode, {
        stepStart: (i, label) => patchStep(i, { label, status: "running" }),
        line: (i, text) => setSteps((s) => s.map((st, idx) => (idx === i ? { ...st, output: st.output + text + "\n" } : st))),
        stepDone: (i, f) => patchStep(i, { status: "done", count: f.length }),
        complete: ({ nmap, nuclei }) => {
          const all = [...nmap, ...nuclei];
          setFindings(all); setDone(true); setRunning(false);
          const now = Date.now();
          if (all.length) saveSnapshot({ id: uid(), target: runTarget, ts: now, findings: all });
          if (nmap.length) upsertRun({ id: uid(), toolId: "nmap", presetId: "playbook", target: runTarget, argv: [], state: "done", startedAt: now, endedAt: now, output: "", findings: nmap, demo: demoMode });
          if (nuclei.length) upsertRun({ id: uid(), toolId: "nuclei", presetId: "playbook", target: runTarget, argv: [], state: "done", startedAt: now, endedAt: now, output: "", findings: nuclei, demo: demoMode });
        },
      });
    } catch {
      setSteps((s) => s.map((st) => (st.status === "running" ? { ...st, status: "error" } : st)));
      setRunning(false);
    }
  }

  async function pivot(host: string) {
    const url = webUrlFor(host, findings);
    try {
      const r = await runScanOnce(
        { toolId: "nuclei", binary: "nuclei", argv: ["-u", url, "-severity", "info,low,medium,high,critical"], target: url, parser: "nuclei" },
        scope.map((s) => s.value), () => {}, demoMode);
      if (r.findings.length) setFindings((f) => [...f, ...r.findings]);
    } catch { /* ignore */ }
  }

  return (
    <AppShell title="Playbooks" subtitle="Chain tools into one authorized workflow.">
      <div className="content-narrow">
        <div className="card">
          <div className="card-head">
            <h2>{pb.name}</h2>
            <span className="hint">{pb.steps.join("  \u2192  ")}</span>
          </div>
          <p className="dim" style={{ marginTop: 0 }}>{pb.blurb}</p>

          <div className="field mt-3">
            <label>Target{demoMode ? "" : " \u00b7 scope-checked"}</label>
            <input className="input" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="10.0.0.0/24 or host.example.com"
              value={target} onChange={(e) => setTarget(e.target.value)} />
          </div>

          {!demoMode && target && (
            targetErr ? (
              <div className="banner warn"><Icon name="x" /><div>{targetErr}</div></div>
            ) : !scopeRes.allowed ? (
              <div className="banner warn">
                <Icon name="x" />
                <div style={{ flex: 1 }}>{scopeRes.reason}</div>
                <button className="btn sm" onClick={() => addScope(scopeValueForTarget(target))}><Icon name="plus" size={14} /> Add to scope</button>
              </div>
            ) : (
              <div className="banner info"><Icon name="check" /><div>In scope — {scopeRes.reason}</div></div>
            )
          )}

          {demoMode && <div className="banner info"><Icon name="book" /><div>Demo mode: runs the whole chain on built-in sample data.</div></div>}

          <div className="divider" />
          <div className="row">
            <div className="spacer" />
            {running
              ? <button className="btn" disabled><span className="spin" /> Running…</button>
              : <button className="btn primary" disabled={!canRun} onClick={run}><Icon name="play" /> {demoMode ? "Run demo" : "Run playbook"}</button>}
          </div>
          {!demoMode && !inTauri && <div className="help mt-2">Playbooks need the app backend. Turn on Demo mode to try it here.</div>}
        </div>

        {(running || done) && (
          <div className="grid" style={{ gap: 12, marginTop: 16 }}>
            {steps.map((st, i) => (
              <div className="card" key={i}>
                <div className="card-head">
                  <span className="badge" style={{ color: st.status === "done" ? "var(--ok)" : st.status === "error" ? "var(--crit)" : "var(--text-dim)" }}>
                    {st.status === "running" ? <span className="spin" /> : <Icon name={st.status === "done" ? "check" : st.status === "error" ? "x" : "dot"} size={13} />}
                  </span>
                  <h2>Step {i + 1}: {st.label}</h2>
                  {st.status === "done" && <span className="hint">{st.count} findings</span>}
                </div>
                {st.output && (
                  <div className="console" ref={(el) => { consoleRefs.current[i] = el; }} style={{ maxHeight: 200 }}>{st.output}</div>
                )}
              </div>
            ))}
          </div>
        )}

        {done && findings.length > 0 && (
          <div className="grid" style={{ gap: 16, marginTop: 16 }}>
            <div className="card">
              <div className="card-head"><h2>Combined results</h2><span className="hint">{findings.length} findings · added to Findings</span></div>
              <StackedSeverity counts={severityCounts(findings)} />
              <NetworkMap findings={findings} onPivot={pivot} />
            </div>
            <Gallery services={webServicesFromFindings(findings)} />
            <HostPortMap findings={findings} />
          </div>
        )}
        {done && findings.length === 0 && (
          <div className="card" style={{ marginTop: 16 }}><div className="empty">The chain finished with no findings.</div></div>
        )}
      </div>
    </AppShell>
  );
}
