import { useState } from "react";
import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { targetsWithHistory, snapshotsForTarget, diffFindings } from "../../core/history";
import { SEV_CLASS, SEV_LABEL, sortBySeverity } from "../../core/severity";
import type { Finding } from "../../core/types";

function FindingRows({ findings }: { findings: Finding[] }) {
  return (
    <table className="tbl">
      <tbody>
        {sortBySeverity(findings).map((f) => (
          <tr key={f.id + f.title}>
            <td style={{ width: 86 }}><span className={"badge " + SEV_CLASS[f.severity]}>{SEV_LABEL[f.severity]}</span></td>
            <td>{f.title}</td>
            <td className="mono muted">{f.target}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ChangesPage() {
  const targets = targetsWithHistory();
  const [sel, setSel] = useState(targets[0] ?? "");
  const snaps = sel ? snapshotsForTarget(sel) : [];
  const diff = snaps.length >= 2 ? diffFindings(snaps[1].findings, snaps[0].findings) : null;

  return (
    <AppShell title="Changes" subtitle="What changed between scans of the same target.">
      <div className="content-narrow">
        {targets.length === 0 ? (
          <div className="card"><div className="empty"><div className="big">No scan history yet</div>Run a playbook on a target, then run it again to see what changed.</div></div>
        ) : (
          <>
            <div className="pill-row" style={{ marginBottom: 16 }}>
              {targets.map((t) => (
                <button key={t} className={"btn sm" + (t === sel ? " primary" : "")} onClick={() => setSel(t)}>{t}</button>
              ))}
            </div>

            {snaps.length < 2 ? (
              <div className="card"><div className="empty">Only one scan recorded for <span className="tag-mono">{sel}</span>. Run it again to compare.</div></div>
            ) : diff ? (
              <>
                <div className="grid cols-3" style={{ marginBottom: 16 }}>
                  <div className="card stat"><div className="n" style={{ color: "var(--crit)" }}>+{diff.added.length}</div><div className="l">New</div></div>
                  <div className="card stat"><div className="n" style={{ color: "var(--ok)" }}>-{diff.removed.length}</div><div className="l">Resolved</div></div>
                  <div className="card stat"><div className="n">{diff.unchanged.length}</div><div className="l">Unchanged</div></div>
                </div>
                <div className="muted" style={{ fontSize: 12, marginBottom: 16 }}>
                  Comparing the two most recent scans ({new Date(snaps[1].ts).toLocaleString()} \u2192 {new Date(snaps[0].ts).toLocaleString()}).
                </div>
                {diff.added.length > 0 && (
                  <div className="card" style={{ marginBottom: 16 }}>
                    <div className="card-head"><Icon name="plus" /><h2>New findings</h2></div>
                    <FindingRows findings={diff.added} />
                  </div>
                )}
                {diff.removed.length > 0 && (
                  <div className="card">
                    <div className="card-head"><Icon name="check" /><h2>Resolved since last scan</h2></div>
                    <FindingRows findings={diff.removed} />
                  </div>
                )}
                {diff.added.length === 0 && diff.removed.length === 0 && (
                  <div className="card"><div className="empty">No change since the previous scan.</div></div>
                )}
              </>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
