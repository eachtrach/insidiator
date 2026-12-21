import type { WebService } from "../../core/gallery";

function BrowserTile({ ws }: { ws: WebService }) {
  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 10px", background: "var(--surface-2)", borderBottom: "1px solid var(--line-soft)" }}>
        <span style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--crit)" }} />
        <span style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--med)" }} />
        <span style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--ok)" }} />
        <span className="tag-mono" style={{ marginLeft: 8, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 11 }}>{ws.url}</span>
      </div>
      <div style={{ height: 118, background: "linear-gradient(135deg,var(--bg-sunken),var(--surface))", padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ height: 10, width: "55%", background: "var(--accent-soft)", borderRadius: 4 }} />
        <div style={{ height: 8, width: "82%", background: "var(--surface-3)", borderRadius: 4 }} />
        <div style={{ height: 8, width: "68%", background: "var(--surface-3)", borderRadius: 4 }} />
        <div className="pill-row" style={{ marginTop: "auto" }}>
          {ws.ports.map((p) => <span key={p} className="badge">{p}</span>)}
        </div>
      </div>
      <div style={{ padding: "8px 10px" }}>
        <div className="mono" style={{ fontWeight: 600 }}>{ws.host}</div>
        <div className="muted" style={{ fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ws.tech.join(" \u00b7 ") || "web service"}</div>
      </div>
    </div>
  );
}

export function Gallery({ services }: { services: WebService[] }) {
  if (services.length === 0) return null;
  return (
    <div className="card">
      <div className="card-head"><h2>Web services</h2><span className="hint">{services.length} discovered</span></div>
      <div className="grid cols-3">{services.map((ws) => <BrowserTile key={ws.host} ws={ws} />)}</div>
    </div>
  );
}
