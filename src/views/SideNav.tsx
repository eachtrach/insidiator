import { Icon } from "./components/Icon";
import { useStore } from "../core/store";

export type Page = "dashboard" | "playbooks" | "recon" | "web" | "cracking" | "traffic" | "scope" | "findings" | "changes" | "compliance" | "knowledge" | "settings";

const NAV: { group: string; items: { id: Page; label: string; icon: string }[] }[] = [
  { group: "Overview", items: [
    { id: "dashboard", label: "Dashboard", icon: "shield" },
    { id: "playbooks", label: "Playbooks", icon: "play" },
  ]},
  { group: "Toolkits", items: [
    { id: "recon",    label: "Recon & scanning", icon: "radar" },
    { id: "web",      label: "Web testing",      icon: "globe" },
    { id: "cracking", label: "Hash cracking",    icon: "key" },
    { id: "traffic",  label: "Traffic",          icon: "wave" },
  ]},
  { group: "Workspace", items: [
    { id: "findings",  label: "Findings",  icon: "list" },
    { id: "changes",   label: "Changes",   icon: "history" },
    { id: "compliance", label: "Compliance", icon: "clipboard" },
    { id: "scope",     label: "Scope",     icon: "check" },
    { id: "knowledge", label: "Knowledge", icon: "book" },
    { id: "settings",  label: "Settings",  icon: "gear" },
  ]},
];

export function SideNav({ page, onNav }: { page: Page; onNav: (p: Page) => void }) {
  const { scope, runs } = useStore();
  const findingCount = runs.reduce((n, r) => n + r.findings.length, 0);
  const counts: Partial<Record<Page, number>> = { scope: scope.length, findings: findingCount };
  return (
    <nav className="sidenav">
      <div className="brand">
        <img className="brand-mark" src="/insidiator-mark.png" alt="Insidiator" />
        <div>
          <div className="name">Insidiator</div>
          <div className="ver">authorized testing toolkit</div>
        </div>
      </div>
      {NAV.map((g) => (
        <div key={g.group}>
          <div className="nav-group-label">{g.group}</div>
          {g.items.map((it) => (
            <div key={it.id} className={"nav-item" + (page === it.id ? " active" : "")} onClick={() => onNav(it.id)}>
              <Icon name={it.icon} />
              <span>{it.label}</span>
              {counts[it.id] ? <span className="count">{counts[it.id]}</span> : null}
            </div>
          ))}
        </div>
      ))}
      <div className="nav-spacer" />
      <div className="muted" style={{ fontSize: 11, padding: "0 8px" }}>
        Only runs against targets you add to Scope.
      </div>
    </nav>
  );
}
