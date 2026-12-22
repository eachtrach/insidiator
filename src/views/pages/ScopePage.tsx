import { useState } from "react";
import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { useStore } from "../../core/store";
import { validateScopeValue } from "../../core/scope";

export function ScopePage() {
  const { scope, addScope, removeScope } = useStore();
  const [val, setVal] = useState("");
  const [label, setLabel] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function add() {
    const e = validateScopeValue(val);
    if (e) { setErr(e); return; }
    addScope(val, label || undefined);
    setVal(""); setLabel(""); setErr(null);
  }

  return (
    <AppShell title="Authorized scope" subtitle="Scans only run against targets listed here. This list is enforced again in the backend before any process starts.">
      <div className="content-narrow">
        <div className="banner info" style={{ marginBottom: 16 }}>
          <Icon name="shield" />
          <div>Add only hosts, ranges and domains you have written authorization to test. Supports a single host
            (<span className="tag-mono">host.example.com</span>), an IPv4 CIDR (<span className="tag-mono">10.0.0.0/24</span>),
            or a wildcard domain (<span className="tag-mono">*.example.com</span>).</div>
        </div>

        <div className="card">
          <div className="row wrap" style={{ alignItems: "flex-end" }}>
            <div className="field" style={{ flex: 2, marginBottom: 0 }}>
              <label>Target value</label>
              <input className="input" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="10.0.0.0/24, host.example.com, *.example.com"
                value={val} onChange={(e) => { setVal(e.target.value); setErr(null); }}
                onKeyDown={(e) => e.key === "Enter" && add()} />
            </div>
            <div className="field" style={{ flex: 1, marginBottom: 0 }}>
              <label>Label (optional)</label>
              <input className="input" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="e.g. staging" value={label} onChange={(e) => setLabel(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && add()} />
            </div>
            <button className="btn primary" onClick={add}><Icon name="plus" /> Add</button>
          </div>
          {err && <div className="help" style={{ color: "var(--high)", marginTop: 8 }}>{err}</div>}
        </div>

        <div className="card mt-4">
          <div className="card-head"><h2>In scope</h2><span className="hint">{scope.length} entries</span></div>
          {scope.length === 0 ? (
            <div className="empty"><div className="big">Nothing in scope yet</div>Add a target above to enable scanning.</div>
          ) : (
            <table className="tbl">
              <thead><tr><th>Value</th><th>Label</th><th>Added</th><th></th></tr></thead>
              <tbody>
                {scope.map((e) => (
                  <tr key={e.id}>
                    <td><span className="tag-mono">{e.value}</span></td>
                    <td className="muted">{e.label || "—"}</td>
                    <td className="muted">{new Date(e.addedAt).toLocaleString()}</td>
                    <td style={{ textAlign: "right" }}>
                      <button className="btn ghost sm" onClick={() => removeScope(e.id)}><Icon name="x" size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  );
}
