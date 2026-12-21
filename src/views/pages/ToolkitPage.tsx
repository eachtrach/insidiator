import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { useStore, uid } from "../../core/store";
import { toolsByDomain, DOMAINS } from "../../core/tools";
import type { Domain, ToolDef, ScanRun } from "../../core/types";
import { buildArgv } from "../../core/argv";
import { checkScope, validateTarget, scopeValueForTarget } from "../../core/scope";
import { SEV_CLASS, SEV_LABEL, sortBySeverity } from "../../core/severity";
import { startScan, cancelScan, onScanLine, onScanDone, inTauri, setupBpfPermissions, CHMODBPF_CMD } from "../../core/api";
import { getRemediation } from "../../core/knowledge";
import { ToolInstall } from "../components/ToolInstall";
import { stripAnsi } from "../../core/text";
import { StackedSeverity, HostPortMap, severityCounts } from "../components/charts";
import { NetworkMap } from "../components/NetworkMap";

export function ToolkitPage({ domain }: { domain: Domain }) {
  const meta = DOMAINS.find((d) => d.id === domain)!;
  const tools = toolsByDomain(domain);
  const [selId, setSel] = useState(tools[0]?.id ?? "");
  const tool = tools.find((t) => t.id === selId) ?? tools[0];
  return (
    <AppShell title={meta.label} subtitle={meta.blurb}>
      <div className="grid" style={{ gridTemplateColumns: "260px 1fr", alignItems: "start" }}>
        <div className="card" style={{ padding: 8 }}>
          {tools.map((t) => <ToolRow key={t.id} tool={t} active={t.id === selId} onClick={() => setSel(t.id)} />)}
        </div>
        {tool ? <RunPanel tool={tool} /> : <div className="card">No tools in this domain.</div>}
      </div>
    </AppShell>
  );
}

function ToolRow({ tool, active, onClick }: { tool: ToolDef; active: boolean; onClick: () => void }) {
  const { toolStatus } = useStore();
  const st = toolStatus[tool.id];
  return (
    <div className={"nav-item" + (active ? " active" : "")} onClick={onClick} style={{ margin: 2 }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600 }}>{tool.name}</div>
        <div className="muted" style={{ fontSize: 11.5 }}>{tool.binary}</div>
      </div>
      {st?.installed
        ? <span className="badge ok"><span className="dot" />ready</span>
        : <span className="badge"><span className="dot" style={{ background: "var(--text-mute)" }} />missing</span>}
    </div>
  );
}

function RunPanel({ tool }: { tool: ToolDef }) {
  const { scope, toolStatus, runs, upsertRun, patchRun, appendOutput, addScope } = useStore();
  const [presetId, setPresetId] = useState(tool.presets[0]?.id ?? "");
  const [vals, setVals] = useState<Record<string, string>>({});
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const consoleRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setPresetId(tool.presets[0]?.id ?? ""); setVals({}); setActiveRunId(null); }, [tool.id]);

  const preset = tool.presets.find((p) => p.id === presetId) ?? tool.presets[0];
  const built = useMemo(() => (preset ? buildArgv(tool, preset, vals) : { argv: [], target: "", missing: [] }), [tool, preset, vals]);
  const scopeRes = tool.needsScope ? checkScope(built.target, scope) : { allowed: true, reason: "No scope required." };
  const targetErr = tool.needsScope && built.target ? validateTarget(built.target) : null;
  const st = toolStatus[tool.id];
  const activeRun = runs.find((r) => r.id === activeRunId) || null;
  const running = activeRun?.state === "running";

  useEffect(() => {
    if (consoleRef.current) consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
  }, [activeRun?.output]);

  // Wire scan event listeners once. The cancelled guard makes teardown safe
  // even though the unlisten handle resolves asynchronously (otherwise
  // StrictMode remounts leak listeners and every line is duplicated).
  useEffect(() => {
    let unLine: (() => void) | undefined;
    let unDone: (() => void) | undefined;
    let cancelled = false;
    onScanLine(({ runId, line }) => {
      appendOutput(runId, stripAnsi(line) + "\n");
    }).then((f) => { if (cancelled) f(); else unLine = f; });
    onScanDone(({ runId, exitCode, findings, note }) => {
      patchRun(runId, { state: exitCode === 0 ? "done" : "error", exitCode: exitCode ?? undefined, findings, note, endedAt: Date.now() });
    }).then((f) => { if (cancelled) f(); else unDone = f; });
    return () => { cancelled = true; unLine?.(); unDone?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run() {
    if (!preset) return;
    if (tool.needsScope && !scopeRes.allowed) return;
    const runId = uid();
    const newRun: ScanRun = {
      id: runId, toolId: tool.id, presetId: preset.id, target: built.target,
      argv: built.argv, state: "running", startedAt: Date.now(), output: "", findings: [],
    };
    upsertRun(newRun);
    setActiveRunId(runId);
    try {
      await startScan({ runId, binary: tool.binary, argv: built.argv, target: built.target, scope: scope.map((s) => s.value), parser: tool.parser });
    } catch (e) {
      const msg = String(e);
      patchRun(runId, { state: msg.includes("backend-unavailable") ? "blocked" : "error",
        note: msg.includes("backend-unavailable") ? "Backend unavailable (preview mode). Launch with npm run tauri dev." : msg,
        endedAt: Date.now() });
    }
  }

  const canRun = inTauri && st?.installed && built.missing.length === 0 && !targetErr && (!tool.needsScope || scopeRes.allowed) && !running;

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div className="card-head">
          <h2>{tool.name}</h2>
          <a className="hint" href={tool.url} target="_blank" rel="noreferrer">{tool.url?.replace(/^https?:\/\//, "")} <Icon name="ext" size={12} /></a>
        </div>
        <p className="dim" style={{ marginTop: 0 }}>{tool.blurb}</p>

        {!st?.installed && <ToolInstall tool={tool} />}

        <div className="field mt-3">
          <label>Preset</label>
          <div className="pill-row">
            {tool.presets.map((p) => (
              <button key={p.id} className={"btn sm" + (p.id === presetId ? " primary" : "")} onClick={() => setPresetId(p.id)} title={p.desc}>
                {p.label}
              </button>
            ))}
          </div>
          {preset && <div className="help mt-2">{preset.desc}</div>}
        </div>

        {tool.params.map((p) => (
          p.kind === "bool" ? (
            <div className="field" key={p.key}>
              <label className="row" style={{ gap: 8, cursor: "pointer" }}>
                <input type="checkbox" style={{ accentColor: "var(--accent)", width: 16, height: 16 }}
                  checked={(vals[p.key] ?? String(p.default ?? false)) !== "false"}
                  onChange={(e) => setVals((s) => ({ ...s, [p.key]: e.target.checked ? "true" : "false" }))} />
                {p.label}
              </label>
              {p.help && <div className="help">{p.help}</div>}
            </div>
          ) : (
            <div className="field" key={p.key}>
              <label>{p.label}{p.isTarget ? " · scope-checked" : ""}</label>
              <input className="input" placeholder={p.placeholder}
                value={vals[p.key] ?? ""} onChange={(e) => setVals((s) => ({ ...s, [p.key]: e.target.value }))} />
              {p.help && <div className="help">{p.help}</div>}
            </div>
          )
        ))}

        {tool.needsScope && built.target && (
          targetErr ? (
            <div className="banner warn"><Icon name="x" /><div>{targetErr}</div></div>
          ) : (
            <div className={"banner " + (scopeRes.allowed ? "info" : "warn")}>
              <Icon name={scopeRes.allowed ? "check" : "x"} />
              <div style={{ flex: 1 }}>{scopeRes.allowed ? `In scope — ${scopeRes.reason}` : scopeRes.reason}</div>
              {!scopeRes.allowed && (
                <button className="btn sm" onClick={() => addScope(scopeValueForTarget(built.target))}>
                  <Icon name="plus" size={14} /> Add to scope
                </button>
              )}
            </div>
          )
        )}

        <div className="divider" />
        <div className="row wrap">
          <div className="tag-mono" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {tool.binary} {built.argv.join(" ") || "…"}
          </div>
          {running
            ? <button className="btn danger" onClick={() => activeRunId && cancelScan(activeRunId)}><Icon name="stop" /> Stop</button>
            : <button className="btn primary" disabled={!canRun} onClick={run}><Icon name="play" /> Run scan</button>}
        </div>
        {built.missing.length > 0 && <div className="help mt-2">Fill in: {built.missing.join(", ")}.</div>}
      </div>

      {activeRun && <RunOutput run={activeRun} consoleRef={consoleRef} />}
    </div>
  );
}

function needsBpfFix(run: ScanRun): boolean {
  if (run.toolId !== "tshark") return false;
  return /\/dev\/bpf|permission denied|BPF device/i.test(run.output);
}

function BpfFixBanner() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="card">
      <div className="banner warn" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <Icon name="x" />
          <div><b>Capture blocked by macOS.</b> tshark can't open <span className="tag-mono">/dev/bpf</span> without the ChmodBPF helper. This is a one-time setup, and it needs your admin password.</div>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn primary sm" disabled={!inTauri} onClick={() => setupBpfPermissions().catch(() => {})}>
            <Icon name="play" size={14} /> Set up capture permissions
          </button>
          <button className="btn sm" onClick={() => { navigator.clipboard?.writeText(CHMODBPF_CMD); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {copied ? "Copied" : "Copy command"}
          </button>
        </div>
        <div className="help" style={{ marginTop: 8 }}>
          Opens Terminal to run <span className="tag-mono">{CHMODBPF_CMD}</span>. You authorize it there with your Mac password, then log out and back in once. Reading a saved pcap needs none of this.
        </div>
      </div>
    </div>
  );
}

function RunOutput({ run, consoleRef }: { run: ScanRun; consoleRef: React.RefObject<HTMLDivElement | null> }) {
  const findings = sortBySeverity(run.findings);
  return (
    <>
      {needsBpfFix(run) && <BpfFixBanner />}
      {findings.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Results overview</h2><span className="hint">{findings.length} findings</span></div>
          <StackedSeverity counts={severityCounts(findings)} />
          <NetworkMap findings={findings} />
          <HostPortMap findings={findings} />
        </div>
      )}
      {findings.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Findings</h2><span className="hint">{findings.length} from this run</span></div>
          <table className="tbl">
            <tbody>
              {findings.map((f) => {
                const rem = getRemediation(f.remediationKey);
                return (
                  <tr key={f.id}>
                    <td style={{ width: 86 }}><span className={"badge " + SEV_CLASS[f.severity]}>{SEV_LABEL[f.severity]}</span></td>
                    <td><div style={{ fontWeight: 600 }}>{f.title}</div><div className="muted mono" style={{ fontSize: 11.5 }}>{f.evidence}</div></td>
                    <td className="mono muted" style={{ width: 160 }}>{f.target}</td>
                    <td style={{ width: 120 }}>{rem && <span className="badge ok">has fix</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="card">
        <div className="card-head">
          <h2>Output</h2>
          <span className="hint">
            {run.state === "running" ? <span className="row"><span className="spin" /> running</span>
              : run.state === "done" ? `exit ${run.exitCode}`
              : run.state === "blocked" ? "blocked"
              : run.state}
          </span>
        </div>
        {run.note && <div className="banner warn" style={{ marginBottom: 10 }}><Icon name="x" />{run.note}</div>}
        <div className="console" ref={consoleRef}>{run.output || "(no output yet)"}</div>
      </div>
    </>
  );
}
