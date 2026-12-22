import { useEffect, useRef, useState } from "react";
import { installTool, installBundle, onInstallLine, onInstallDone, detectTools, inTauri } from "../core/api";
import { TOOLS } from "../core/tools";
import { useStore } from "../core/store";
import { stripAnsi } from "../core/text";
import type { ToolDef } from "../core/types";

export interface InstallerState {
  installing: boolean;
  log: string;
  note: string | null;
  run: () => void;
  available: boolean;
}

/** Per-tool install controller. Streams output filtered to this tool's id. */
export function useInstaller(tool: ToolDef): InstallerState {
  const { setToolStatus, prereqs } = useStore();
  const [installing, setInstalling] = useState(false);
  const [log, setLog] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const idRef = useRef(tool.id);
  idRef.current = tool.id;

  useEffect(() => {
    let unLine: (() => void) | undefined;
    let unDone: (() => void) | undefined;
    let cancelled = false;
    onInstallLine((l) => { if (l.id === idRef.current) setLog((s) => s + stripAnsi(l.line) + "\n"); })
      .then((f) => { if (cancelled) f(); else unLine = f; });
    onInstallDone((d) => {
      if (d.id !== idRef.current) return;
      setInstalling(false);
      setNote(d.ok ? null : d.note ?? "Install failed.");
      detectTools(TOOLS.map((t) => t.id)).then(setToolStatus).catch(() => {});
    }).then((f) => { if (cancelled) f(); else unDone = f; });
    return () => { cancelled = true; unLine?.(); unDone?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function run() {
    setNote(null);
    // Without Homebrew, the in-app install can't run; bootstrap it in Terminal.
    if ((tool.install === "brew" || tool.install === "uv") && prereqs && !prereqs.brew) {
      setLog("");
      installBundle([{ method: tool.install, formula: tool.formula ?? "" }])
        .then(() => setNote(`Opening Terminal to install Homebrew and ${tool.binary}. Re-check when it finishes.`))
        .catch((e) => setNote(String(e).includes("backend-unavailable")
          ? "Backend unavailable (preview mode). Launch with npm run tauri dev."
          : String(e)));
      return;
    }
    setLog(""); setInstalling(true);
    installTool(tool.id, tool.install, tool.formula ?? "").catch((e) => {
      setInstalling(false);
      setNote(String(e).includes("backend-unavailable")
        ? "Backend unavailable (preview mode). Launch with npm run tauri dev."
        : String(e));
    });
  }

  return { installing, log, note, run, available: inTauri };
}
