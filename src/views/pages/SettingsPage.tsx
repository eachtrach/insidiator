import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { useStore } from "../../core/store";
import { inTauri, detectTools } from "../../core/api";
import { TOOLS } from "../../core/tools";
import { ToolInstall } from "../components/ToolInstall";

export function SettingsPage() {
  const { theme, toggleTheme, toolStatus, setToolStatus, scope } = useStore();
  async function recheck() {
    const s = await detectTools(TOOLS.map((t) => t.id));
    setToolStatus(s);
  }
  return (
    <AppShell title="Settings">
      <div className="content-narrow">
        <div className="card">
          <div className="card-head"><h2>Appearance</h2></div>
          <div className="row"><div style={{ flex: 1 }}>Theme</div>
            <button className="btn" onClick={toggleTheme}><Icon name={theme === "dark" ? "moon" : "sun"} /> {theme === "dark" ? "Dark" : "Light"}</button>
          </div>
        </div>

        <div className="card mt-4">
          <div className="card-head"><h2>Installed tools</h2>
            <button className="btn sm hint" onClick={recheck} disabled={!inTauri}>Re-check</button>
          </div>
          {!inTauri && <div className="banner warn" style={{ marginBottom: 10 }}><Icon name="x" />Detection needs the Tauri backend. Launch with <span className="tag-mono">npm run tauri dev</span>.</div>}
          <table className="tbl">
            <thead><tr><th>Tool</th><th>Binary</th><th>Status</th><th>Install</th></tr></thead>
            <tbody>
              {TOOLS.map((t) => {
                const st = toolStatus[t.id];
                return (
                  <tr key={t.id}>
                    <td style={{ fontWeight: 600 }}>{t.name}</td>
                    <td className="mono muted">{t.binary}</td>
                    <td>{st?.installed ? <span className="badge ok"><span className="dot" />{st.version || "ready"}</span> : <span className="badge">not found</span>}</td>
                    <td style={{ minWidth: 220 }}>{st?.installed ? <span className="muted">{t.install === "fetch" ? "managed" : "installed"}</span> : <ToolInstall tool={t} compact />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="card mt-4">
          <div className="card-head"><h2>About</h2></div>
          <p className="dim" style={{ marginTop: 0 }}>
            Insidiator is a front-end for security tools you install yourself. It builds commands, enforces an
            authorized-scope allowlist before running anything, streams output, and parses results into findings.
            It contains no exploit payloads. Scope currently holds {scope.length} {scope.length === 1 ? "entry" : "entries"}.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
