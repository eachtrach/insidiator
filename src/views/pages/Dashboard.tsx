import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { useStore } from "../../core/store";
import { TOOLS, DOMAINS } from "../../core/tools";
import { SEV_CLASS, SEV_LABEL, sortBySeverity } from "../../core/severity";
import type { Page } from "../SideNav";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function Dashboard({ onNav }: { onNav: (p: Page) => void }) {
  const { scope, runs, toolStatus } = useStore();
  const findings = runs.flatMap((r) => r.findings);
  const installed = TOOLS.filter((t) => toolStatus[t.id]?.installed).length;
  const sevCounts = (["crit", "high", "med", "low", "info"] as const).map(
    (s) => ({ s, n: findings.filter((f) => f.severity === s).length }));
  const recent = sortBySeverity(findings).slice(0, 6);

  return (
    <AppShell title={greeting()} subtitle="Authorized security testing workspace">
      <div className="grid cols-4">
        <div className="card stat"><div className="n">{scope.length}</div><div className="l">Scope entries</div></div>
        <div className="card stat"><div className="n">{installed}/{TOOLS.length}</div><div className="l">Tools installed</div></div>
        <div className="card stat"><div className="n">{runs.length}</div><div className="l">Scans this session</div></div>
        <div className="card stat"><div className="n">{findings.length}</div><div className="l">Findings</div></div>
      </div>

      <div className="grid cols-2 mt-4">
        <div className="card">
          <div className="card-head"><h2>Findings by severity</h2></div>
          {findings.length === 0 ? (
            <div className="empty"><div className="big">No findings yet</div>Run a scan from a toolkit to populate this.</div>
          ) : (
            <div className="pill-row">
              {sevCounts.map(({ s, n }) => (
                <span key={s} className={"badge " + SEV_CLASS[s]}><span className="dot" />{SEV_LABEL[s]} · {n}</span>
              ))}
            </div>
          )}
          {recent.length > 0 && (
            <>
              <div className="divider" />
              <table className="tbl">
                <tbody>
                  {recent.map((f) => (
                    <tr key={f.id} style={{ cursor: "pointer" }} onClick={() => onNav("findings")}>
                      <td style={{ width: 90 }}><span className={"badge " + SEV_CLASS[f.severity]}>{SEV_LABEL[f.severity]}</span></td>
                      <td>{f.title}</td>
                      <td className="mono muted">{f.target}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>

        <div className="card">
          <div className="card-head"><h2>Toolkits</h2></div>
          <div className="grid" style={{ gap: 8 }}>
            {DOMAINS.map((d) => {
              const n = TOOLS.filter((t) => t.domain === d.id).length;
              const ok = TOOLS.filter((t) => t.domain === d.id && toolStatus[t.id]?.installed).length;
              return (
                <div key={d.id} className="banner" style={{ cursor: "pointer" }} onClick={() => onNav(d.id as Page)}>
                  <Icon name={d.id === "recon" ? "radar" : d.id === "web" ? "globe" : d.id === "cracking" ? "key" : "wave"} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{d.label}</div>
                    <div className="muted" style={{ fontSize: 12 }}>{d.blurb}</div>
                  </div>
                  <span className="badge">{ok}/{n}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {scope.length === 0 && (
        <div className="banner info mt-4">
          <Icon name="check" />
          <div>
            Start by adding the hosts or ranges you are authorized to test under{" "}
            <a onClick={() => onNav("scope")}>Scope</a>. Scans are blocked until a target is in scope.
          </div>
        </div>
      )}
    </AppShell>
  );
}
