import { useState } from "react";
import { AppShell } from "../AppShell";
import { Icon } from "../components/Icon";
import { useStore } from "../../core/store";
import { inTauri, detectTools, installBundle, openExternal, REPO_URL } from "../../core/api";
import { TOOLS } from "../../core/tools";
import { ToolInstall } from "../components/ToolInstall";

export function SettingsPage() {
  const { theme, toggleTheme, toolStatus, setToolStatus, prereqs, refreshPrereqs, appVersion, update, scope, demoMode, setDemoMode, expertMode, setExpertMode } = useStore();
  const [info, setInfo] = useState<string | null>(null);
  async function recheck() {
    const s = await detectTools(TOOLS.map((t) => t.id));
    setToolStatus(s);
    refreshPrereqs();
  }
  const missing = TOOLS.filter((t) => !toolStatus[t.id]?.installed);
  function installAll() {
    installBundle(missing.map((t) => ({ method: t.install, formula: t.formula ?? "" })))
      .then(() => setInfo(`Opening Terminal to install ${missing.length} tool(s)${prereqs && !prereqs.brew ? " and Homebrew" : ""}. Re-check when it finishes.`))
      .catch((e) => setInfo(String(e)));
  }
  function installBrew() {
    installBundle([])
      .then(() => setInfo("Opening Terminal to install Homebrew. Re-check when it finishes."))
      .catch((e) => setInfo(String(e)));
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
          <div className="card-head"><h2>Modes</h2></div>
          <div className="row" style={{ alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>Demo mode</div>
              <div className="muted" style={{ fontSize: 12 }}>Run any tool on built-in sample data. No target, no installed binary, no permissions. Great for learning what each tool returns.</div>
            </div>
            <button className={"btn" + (demoMode ? " primary" : "")} onClick={() => setDemoMode(!demoMode)}>{demoMode ? "On" : "Off"}</button>
          </div>
          <div className="divider" />
          <div className="row" style={{ alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>Expert mode</div>
              <div className="muted" style={{ fontSize: 12 }}>Show the exact command line and advanced flags. Off keeps the interface focused on presets and plain-language explanations.</div>
            </div>
            <button className={"btn" + (expertMode ? " primary" : "")} onClick={() => setExpertMode(!expertMode)}>{expertMode ? "On" : "Off"}</button>
          </div>
        </div>

        <div className="card mt-4">
          <div className="card-head"><h2>Installed tools</h2>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm" disabled={!inTauri || missing.length === 0} onClick={installAll}>{missing.length ? `Install all missing (${missing.length})` : "All installed"}</button>
              <button className="btn sm hint" onClick={recheck} disabled={!inTauri}>Re-check</button>
            </div>
          </div>
          {prereqs && !prereqs.brew && (
            <div className="banner warn" style={{ marginBottom: 10 }}>
              <Icon name="x" />
              <div style={{ flex: 1 }}>Homebrew isn't installed, and the one-click installs use it. Installing it opens Terminal so macOS can ask for your password.</div>
              <button className="btn sm primary" disabled={!inTauri} onClick={installBrew}>Install Homebrew</button>
            </div>
          )}
          {info && <div className="banner" style={{ marginBottom: 10 }}>{info}</div>}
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
                    <td>{st?.error
                        ? <span className="badge" style={{ color: "var(--high)" }} title={st.error}><span className="dot" style={{ background: "var(--high)" }} />{st.error}</span>
                        : st?.installed
                          ? <span className="badge ok"><span className="dot" />{st.version || "ready"}</span>
                          : <span className="badge">not found</span>}</td>
                    <td style={{ minWidth: 220 }}>{st?.installed ? <span className="muted">{st.path?.includes("/tools/") ? "included" : "installed"}</span> : <ToolInstall tool={t} compact />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="card mt-4">
          <div className="card-head"><h2>About</h2></div>
          <p className="dim" style={{ marginTop: 0 }}>
            Insidiator is a front-end for standard security tools, some included and some you install. It builds commands, enforces an
            authorized-scope allowlist before running anything, streams output, and parses results into findings.
            It contains no exploit payloads. Scope currently holds {scope.length} {scope.length === 1 ? "entry" : "entries"}.
          </p>
          <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 4 }}>
            <span className="badge ok"><span className="dot" />v{appVersion}</span>
            {update
              ? <button className="btn sm primary" onClick={() => openExternal(update.url)}>Update to v{update.version}</button>
              : inTauri ? <span className="muted" style={{ fontSize: 12 }}>Up to date</span> : null}
            <button className="btn sm" onClick={() => openExternal(REPO_URL)}>GitHub <Icon name="ext" size={12} /></button>
          </div>
          <p className="dim" style={{ marginTop: 10, marginBottom: 0 }}>Built by Stephen Burke and Logan Burke.</p>
        </div>
      </div>
    </AppShell>
  );
}
