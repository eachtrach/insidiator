import React from "react";
import { Icon } from "./components/Icon";
import { useStore } from "../core/store";
import { inTauri, openExternal } from "../core/api";

export function AppShell({
  title, subtitle, actions, children,
}: { title: string; subtitle?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const { theme, toggleTheme, demoMode, setDemoMode, expertMode, setExpertMode, update, appVersion, dismissUpdate } = useStore();
  return (
    <div className="main">
      <header className="topbar">
        <div>
          <h1>{title}</h1>
          {subtitle ? <div className="sub">{subtitle}</div> : null}
        </div>
        <div className="topbar-right">
          {actions}
          <button className={"btn sm" + (demoMode ? " primary" : " ghost")} onClick={() => setDemoMode(!demoMode)}
            title="Run any tool on built-in sample data, no target or install needed">Demo</button>
          <button className={"btn sm" + (expertMode ? " primary" : " ghost")} onClick={() => setExpertMode(!expertMode)}
            title="Show raw commands and advanced options">Expert</button>
          <button className="btn ghost sm" onClick={toggleTheme} title="Toggle theme">
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
        </div>
      </header>
      <div className="content">
        {update && (
          <div className="banner mt-2" style={{ marginBottom: 16 }}>
            <Icon name="ext" />
            <div style={{ flex: 1 }}>
              <b>Update available: v{update.version}.</b> <span className="muted">You have v{appVersion}.</span>
            </div>
            <button className="btn sm primary" onClick={() => openExternal(update.url)}>Download</button>
            <button className="btn sm ghost" title="Dismiss" onClick={dismissUpdate}><Icon name="x" /></button>
          </div>
        )}
        {!inTauri && (
          <div className="banner warn mt-2" style={{ marginBottom: 16 }}>
            <Icon name="x" />
            <div>
              <b>Preview mode (browser).</b> Tool detection and scanning need the Tauri backend.
              Run <span className="tag-mono">npm run tauri dev</span> on the Mac to enable them. The UI below is fully interactive.
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
