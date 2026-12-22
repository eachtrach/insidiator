import { Icon } from "./Icon";
import { useInstaller } from "../../features/useInstaller";
import type { ToolDef } from "../../core/types";

/** Install button + streamed output. */
export function ToolInstall({ tool, compact }: { tool: ToolDef; compact?: boolean }) {
  const { installing, log, note, run, available } = useInstaller(tool);

  if (tool.install === "bundled") {
    return <span className="muted">{tool.binary} should be included but is missing from this build. Reinstall Insidiator.</span>;
  }

  const label = tool.install === "uv" ? "Install with uv" : "Install with Homebrew";
  const sub = `Runs ${tool.brew}.`;

  return (
    <div className={compact ? "" : "banner warn"} style={compact ? {} : { flexDirection: "column", alignItems: "stretch" }}>
      {!compact && (
        <div className="row" style={{ alignItems: "flex-start" }}>
          <Icon name="x" />
          <div style={{ flex: 1 }}>
            <b>{tool.binary} not detected.</b> <span className="muted">{sub}</span>
          </div>
        </div>
      )}
      <div className="row" style={compact ? {} : { marginTop: 10 }}>
        <button className="btn primary sm" disabled={installing || !available} onClick={run}>
          {installing ? <span className="spin" /> : <Icon name="plus" size={14} />} {label}
        </button>
        {!available && <span className="muted" style={{ fontSize: 11.5 }}>needs the Tauri backend</span>}
        {note && <span style={{ color: "var(--high)", fontSize: 12 }}>{note}</span>}
      </div>
      {(installing || log) && (
        <div className="console" style={{ marginTop: 10, maxHeight: 180 }}>{log || "Starting…"}</div>
      )}
    </div>
  );
}
