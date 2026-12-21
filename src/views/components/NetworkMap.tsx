import { useState } from "react";
import type { Finding, Severity } from "../../core/types";
import { SEV_LABEL, SEV_CLASS, SEV_ORDER, sevRank } from "../../core/severity";
import { SEV_COLOR } from "./charts";
import { Icon } from "./Icon";

interface PortCell { port: string; proto: string; svc: string; sev: Severity; }
interface HostNode { host: string; ports: PortCell[]; sev: Severity; }

function build(findings: Finding[]): HostNode[] {
  const map = new Map<string, HostNode>();
  for (const f of findings) {
    const m = f.title.match(/port (\d+)\/(\w+)\s*\(([^)]*)\)/i);
    if (!m) continue;
    const h = map.get(f.target) ?? { host: f.target, ports: [], sev: "info" as Severity };
    h.ports.push({ port: m[1], proto: m[2], svc: m[3], sev: f.severity });
    if (sevRank(f.severity) < sevRank(h.sev)) h.sev = f.severity;
    map.set(f.target, h);
  }
  return [...map.values()];
}

function subnetLabel(hosts: HostNode[]): string {
  const ips = hosts.map((h) => h.host).filter((h) => /^\d+\.\d+\.\d+\.\d+$/.test(h));
  if (ips.length === hosts.length && ips.length > 0) {
    const pre = ips[0].split(".").slice(0, 3).join(".");
    if (ips.every((ip) => ip.split(".").slice(0, 3).join(".") === pre)) return `${pre}.0/24`;
  }
  return hosts.length === 1 ? hosts[0].host : "Targets";
}

export function NetworkMap({ findings, onPivot }: { findings: Finding[]; onPivot?: (host: string) => void }) {
  const hosts = build(findings);
  const [sel, setSel] = useState<string | null>(null);
  if (hosts.length === 0) return null;

  const W = 680, H = 460, cx = W / 2, cy = H / 2;
  const n = hosts.length;
  const R = Math.max(120, Math.min(190, 110 + n * 5));

  const nodes = hosts.map((h, i) => {
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { h, x: cx + R * Math.cos(angle), y: cy + R * Math.sin(angle), r: 9 + Math.min(h.ports.length, 7) };
  });
  const selected = hosts.find((h) => h.host === sel) || null;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
        {nodes.map((p) => (
          <line key={"e" + p.h.host} x1={cx} y1={cy} x2={p.x} y2={p.y} style={{ stroke: "var(--line-soft)" }} strokeWidth={1.5} />
        ))}
        <circle cx={cx} cy={cy} r={30} style={{ fill: "var(--accent-soft)", stroke: "var(--accent-line)" }} strokeWidth={1.5} />
        <text x={cx} y={cy - 2} textAnchor="middle" style={{ fill: "var(--text)" }} fontSize={11} fontWeight={600}>scan</text>
        <text x={cx} y={cy + 12} textAnchor="middle" style={{ fill: "var(--text-dim)" }} fontSize={9} className="mono">{subnetLabel(hosts)}</text>

        {nodes.map((p) => {
          const isSel = sel === p.h.host;
          return (
            <g key={p.h.host} className="nmap-node" onClick={() => setSel(isSel ? null : p.h.host)}>
              <title>{`${p.h.host} — ${p.h.ports.length} open — worst: ${SEV_LABEL[p.h.sev]}`}</title>
              <circle cx={p.x} cy={p.y} r={p.r}
                style={{ fill: SEV_COLOR[p.h.sev], fillOpacity: 0.9, stroke: isSel ? "var(--text)" : "var(--surface)" }}
                strokeWidth={isSel ? 3 : 2} />
              <text x={p.x} y={p.y + p.r + 13} textAnchor="middle" style={{ fill: "var(--text-dim)" }} fontSize={10.5} className="mono">
                {p.h.host.length > 18 ? p.h.host.slice(0, 17) + "…" : p.h.host}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="pill-row" style={{ marginTop: 8 }}>
        {SEV_ORDER.map((s) => (
          <span key={s} className="badge" style={{ color: SEV_COLOR[s] }}><span className="dot" />{SEV_LABEL[s]}</span>
        ))}
        <span className="muted" style={{ fontSize: 11.5, marginLeft: "auto" }}>node size = open ports · click a host for detail</span>
      </div>

      {selected && (
        <div className="card" style={{ marginTop: 12, background: "var(--surface-2)" }}>
          <div className="row"><b className="mono">{selected.host}</b><span className="spacer" />{onPivot && <button className="btn sm" onClick={() => onPivot(selected.host)}><Icon name="play" size={13} /> Scan this host</button>}<span className="muted" style={{ fontSize: 12 }}>{selected.ports.length} open ports</span></div>
          <div className="pill-row" style={{ marginTop: 10 }}>
            {selected.ports.sort((a, b) => +a.port - +b.port).map((p) => (
              <span key={p.port + p.proto} className={"badge " + SEV_CLASS[p.sev]} title={`${p.svc} · ${p.proto}`}>
                {p.port}<span style={{ opacity: 0.65, marginLeft: 4 }}>{p.svc}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
