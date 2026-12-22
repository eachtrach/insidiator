import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import type { PrereqStatus, ScanRun, ScopeEntry, ToolStatus } from "./types";
import { prereqStatus, getAppVersion, checkForUpdate, inTauri, type UpdateInfo } from "./api";

type Theme = "dark" | "light";

interface Store {
  theme: Theme;
  toggleTheme: () => void;
  scope: ScopeEntry[];
  addScope: (value: string, label?: string) => void;
  removeScope: (id: string) => void;
  runs: ScanRun[];
  upsertRun: (r: ScanRun) => void;
  patchRun: (id: string, patch: Partial<ScanRun>) => void;
  appendOutput: (id: string, chunk: string) => void;
  clearRuns: () => void;
  toolStatus: Record<string, ToolStatus>;
  setToolStatus: (s: ToolStatus[]) => void;
  prereqs: PrereqStatus | null;
  refreshPrereqs: () => void;
  appVersion: string;
  update: UpdateInfo | null;
  dismissUpdate: () => void;
  demoMode: boolean;
  setDemoMode: (v: boolean) => void;
  expertMode: boolean;
  setExpertMode: (v: boolean) => void;
}

const Ctx = createContext<Store | null>(null);

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; }
  catch { return fallback; }
}
function save<T>(key: string, v: T) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ }
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => load<Theme>("wh.theme", "dark"));
  const [scope, setScope] = useState<ScopeEntry[]>(() => load<ScopeEntry[]>("wh.scope", []));
  const [runs, setRuns] = useState<ScanRun[]>([]);
  const [toolStatus, setStatus] = useState<Record<string, ToolStatus>>({});
  const [prereqs, setPrereqs] = useState<PrereqStatus | null>(null);
  const [appVersion, setAppVersion] = useState("dev");
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [demoMode, setDemoModeS] = useState<boolean>(() => load<boolean>("wh.demo", false));
  const [expertMode, setExpertModeS] = useState<boolean>(() => load<boolean>("wh.expert", false));

  useEffect(() => { document.documentElement.setAttribute("data-theme", theme); save("wh.theme", theme); }, [theme]);
  useEffect(() => { save("wh.scope", scope); }, [scope]);
  useEffect(() => { save("wh.demo", demoMode); }, [demoMode]);
  useEffect(() => { save("wh.expert", expertMode); }, [expertMode]);
  useEffect(() => { prereqStatus().then(setPrereqs).catch(() => {}); }, []);
  const refreshPrereqs = useCallback(() => { prereqStatus().then(setPrereqs).catch(() => {}); }, []);
  useEffect(() => {
    if (!inTauri) return;
    getAppVersion().then((v) => {
      setAppVersion(v);
      checkForUpdate(v).then(setUpdate).catch(() => {});
    }).catch(() => {});
  }, []);
  const dismissUpdate = useCallback(() => setUpdate(null), []);

  const addScope = useCallback((value: string, label?: string) => {
    setScope((s) => {
      const v = value.trim();
      if (!v || s.some((e) => e.value === v)) return s;
      return [...s, { id: uid(), value: v, label, addedAt: Date.now() }];
    });
  }, []);
  const removeScope = useCallback((id: string) => setScope((s) => s.filter((e) => e.id !== id)), []);

  const upsertRun = useCallback((r: ScanRun) =>
    setRuns((rs) => { const i = rs.findIndex((x) => x.id === r.id); if (i < 0) return [r, ...rs]; const copy = [...rs]; copy[i] = r; return copy; }), []);
  const patchRun = useCallback((id: string, patch: Partial<ScanRun>) =>
    setRuns((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r))), []);
  const appendOutput = useCallback((id: string, chunk: string) =>
    setRuns((rs) => rs.map((r) => (r.id === id ? { ...r, output: r.output + chunk } : r))), []);
  const clearRuns = useCallback(() => setRuns([]), []);

  const setToolStatus = useCallback((list: ToolStatus[]) =>
    setStatus(Object.fromEntries(list.map((s) => [s.id, s]))), []);

  const value = useMemo<Store>(() => ({
    theme, toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
    scope, addScope, removeScope,
    runs, upsertRun, patchRun, appendOutput, clearRuns,
    toolStatus, setToolStatus, prereqs, refreshPrereqs, appVersion, update, dismissUpdate,
    demoMode, setDemoMode: setDemoModeS, expertMode, setExpertMode: setExpertModeS,
  }), [theme, scope, runs, toolStatus, addScope, removeScope, upsertRun, patchRun, appendOutput, clearRuns, setToolStatus, prereqs, refreshPrereqs, appVersion, update, dismissUpdate, demoMode, expertMode]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used within StoreProvider");
  return s;
}
