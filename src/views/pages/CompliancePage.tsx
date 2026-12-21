import { useState } from "react";
import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { useStore } from "../../core/store";
import { FRAMEWORKS, evaluate } from "../../core/compliance";
import { SEV_CLASS, SEV_LABEL } from "../../core/severity";

export function CompliancePage() {
  const { runs } = useStore();
  const findings = runs.flatMap((r) => r.findings);
  const [fwId, setFwId] = useState(FRAMEWORKS[0].id);
  const results = evaluate(findings, fwId);
  const passed = results.filter((r) => r.state === "pass").length;

  return (
    <AppShell title="Compliance" subtitle="Findings mapped to control frameworks.">
      <div className="content-narrow">
        <div className="pill-row" style={{ marginBottom: 16 }}>
          {FRAMEWORKS.map((f) => (
            <button key={f.id} className={"btn sm" + (f.id === fwId ? " primary" : "")} onClick={() => setFwId(f.id)}>{f.name}</button>
          ))}
        </div>

        {findings.length === 0 ? (
          <div className="card"><div className="empty"><div className="big">No findings to evaluate</div>Run a scan or playbook, then controls are marked pass/fail from the results.</div></div>
        ) : (
          <>
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="row">
                <div className="stat"><div className="n">{passed}/{results.length}</div><div className="l">controls passing</div></div>
                <div className="spacer" />
                <div className="muted" style={{ fontSize: 12 }}>Based on {findings.length} finding(s) in this session.</div>
              </div>
            </div>
            <div className="grid" style={{ gap: 10 }}>
              {results.map((r) => (
                <div className="card" key={r.control.id}>
                  <div className="row">
                    <span className="badge" style={{ color: r.state === "pass" ? "var(--ok)" : "var(--crit)" }}>
                      <Icon name={r.state === "pass" ? "check" : "x"} size={13} /> {r.state === "pass" ? "Pass" : "Fail"}
                    </span>
                    <b className="mono">{r.control.id}</b>
                    <span>{r.control.title}</span>
                  </div>
                  {r.failingFindings.length > 0 && (
                    <div className="pill-row" style={{ marginTop: 10 }}>
                      {r.failingFindings.map((f) => (
                        <span key={f.id} className={"badge " + SEV_CLASS[f.severity]} title={f.target}>{SEV_LABEL[f.severity]}: {f.title}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
