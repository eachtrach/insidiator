import type { Severity, Finding } from "../../core/types";
import { SEV_ORDER, SEV_LABEL, SEV_CLASS } from "../../core/severity";

export const SEV_COLOR: Record<Severity, string> = {
  crit: "var(--crit)", high: "var(--high)", med: "var(--med)", low: "var(--low)", info: "var(--info)",
};

export function severityCounts(findings: { severity: Severity }[]): Record<Severity, number> {
  const c: Record<Severity, number> = { crit: 0, high: 0, med: 0, low: 0, info: 0 };
  for (const f of findings) c[f.severity]++;
  return c;
}

/** One stacked bar across severities + a labelled legend. Status colors always
 *  carry a text label, so identity never rests on color alone. */
export function StackedSeverity({ counts }: { counts: Record<Severity, number> }) {
  const total = SEV_ORDER.reduce((n, s) => n + counts[s], 0);
  if (!total) return null;
  return (
    <div>
      <div style={{ display: "flex", height: 12, borderRadius: 6, overflow: "hidden", gap: 2, background: "var(--surface-2)" }}>
        {SEV_ORDER.map((s) => (counts[s] > 0 ? (
          <div key={s} title={`${SEV_LABEL[s]}: ${counts[s]}`} style={{ flex: counts[s], background: SEV_COLOR[s], borderRadius: 3 }} />
        ) : null))}
      </div>
      <div className="pill-row" style={{ marginTop: 10 }}>
        {SEV_ORDER.map((s) => (
          <span key={s} className="badge" style={{ color: SEV_COLOR[s], opacity: counts[s] ? 1 : 0.4 }}>
            <span className="dot" />{SEV_LABEL[s]} {counts[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Horizontal magnitude bars, sorted desc. Values wear text ink, not series color. */
export function BarList({ items, max = 8, color }: { items: { label: string; value: number; color?: string }[]; max?: number; color?: string }) {
  const top = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value).slice(0, max);
  if (top.length === 0) return <div className="muted" style={{ fontSize: 12 }}>No data yet.</div>;
  const peak = Math.max(1, ...top.map((i) => i.value));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      {top.map((i) => (
        <div key={i.label} className="row" style={{ gap: 10 }}>
          <div className="mono" title={i.label} style={{ width: 150, flex: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12 }}>{i.label}</div>
          <div style={{ flex: 1, height: 8, background: "var(--surface-2)", borderRadius: 5 }}>
            <div style={{ width: `${(i.value / peak) * 100}%`, minWidth: 4, height: "100%", background: i.color || color || "var(--accent)", borderRadius: 5 }} title={String(i.value)} />
          </div>
          <div className="muted" style={{ width: 30, textAlign: "right", fontSize: 12 }}>{i.value}</div>
        </div>
      ))}
    </div>
  );
}

interface PortCell { port: string; proto: string; svc: string; sev: Severity; }

/** Visual map of hosts and their open ports (from nmap findings). */
export function HostPortMap({ findings }: { findings: Finding[] }) {
  const hosts = new Map<string, PortCell[]>();
  for (const f of findings) {
    const m = f.title.match(/port (\d+)\/(\w+)\s*\(([^)]*)\)/i);
    if (!m) continue;
    const arr = hosts.get(f.target) ?? [];
    arr.push({ port: m[1], proto: m[2], svc: m[3], sev: f.severity });
    hosts.set(f.target, arr);
  }
  if (hosts.size === 0) return null;
  return (
    <div className="grid cols-2">
      {[...hosts.entries()].map(([host, ports]) => (
        <div className="card" key={host} style={{ background: "var(--surface-2)" }}>
          <div className="row">
            <b className="mono">{host}</b>
            <span className="spacer" />
            <span className="muted" style={{ fontSize: 12 }}>{ports.length} open</span>
          </div>
          <div className="pill-row" style={{ marginTop: 12 }}>
            {ports.sort((a, b) => +a.port - +b.port).map((p) => (
              <span key={p.port + p.proto} className={"badge " + SEV_CLASS[p.sev]} title={`${p.svc} · ${p.proto}`}>
                {p.port}<span style={{ opacity: 0.65, marginLeft: 4 }}>{p.svc}</span>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
