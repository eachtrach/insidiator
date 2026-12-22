import { useState } from "react";
import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { CommandSteps } from "../components/CommandSteps";
import { KNOWLEDGE } from "../../core/knowledge";
import { SEV_CLASS, SEV_LABEL, sortBySeverity } from "../../core/severity";

export function KnowledgePage() {
  const [q, setQ] = useState("");
  const items = sortBySeverity(KNOWLEDGE).filter((k) => {
    const hay = (k.title + k.summary + k.detection + k.remediation.join(" ")).toLowerCase();
    return hay.includes(q.toLowerCase());
  });
  return (
    <AppShell title="Knowledge base" subtitle="Common findings and how to fix them. nmap findings link straight here.">
      <div className="content-narrow">
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <Icon name="search" />
            <input className="input" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Search findings and remediation…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div className="grid" style={{ gap: 14 }}>
          {items.map((k) => (
            <div className="card" key={k.key}>
              <div className="card-head">
                <span className={"badge " + SEV_CLASS[k.severity]}>{SEV_LABEL[k.severity]}</span>
                <h2 style={{ marginLeft: 4 }}>{k.title}</h2>
                <span className="hint tag-mono">{k.key}</span>
              </div>
              <p className="dim" style={{ marginTop: 0 }}>{k.summary}</p>
              <div className="field"><label>Detection signal</label><div className="muted">{k.detection}</div></div>
              <div className="field"><label>How to verify</label><CommandSteps steps={k.verify} /></div>
              <div className="field"><label>Remediation</label><CommandSteps steps={k.remediation} /></div>
              <div className="field"><label>Retest after fixing</label><CommandSteps steps={k.retest} /></div>
              <div className="pill-row">{k.references.map((ref) => (
                <a key={ref.url} className="badge" href={ref.url} target="_blank" rel="noreferrer">{ref.label} <Icon name="ext" size={11} /></a>
              ))}</div>
            </div>
          ))}
          {items.length === 0 && <div className="card"><div className="empty">No entries match “{q}”.</div></div>}
        </div>
      </div>
    </AppShell>
  );
}
