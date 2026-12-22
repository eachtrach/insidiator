import type { Finding, InstallSpec, PrereqStatus, ScopeEntry, ToolStatus } from "./types";

/** True when running inside the Tauri shell (real backend available). */
export const inTauri: boolean =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

type InvokeFn = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
type ListenFn = (event: string, cb: (e: { payload: unknown }) => void) => Promise<() => void>;

let _invoke: InvokeFn | null = null;
let _listen: ListenFn | null = null;

async function core() {
  if (!_invoke) {
    const c = await import("@tauri-apps/api/core");
    _invoke = c.invoke as InvokeFn;
  }
  if (!_listen) {
    const e = await import("@tauri-apps/api/event");
    _listen = e.listen as ListenFn;
  }
  return { invoke: _invoke!, listen: _listen! };
}

export interface StartScanReq {
  runId: string;
  binary: string;
  argv: string[];
  target: string;
  scope: string[];
  parser?: string;
}

export interface ScanLine { runId: string; line: string; stream: "out" | "err"; }
export interface ScanDone { runId: string; exitCode: number | null; findings: Finding[]; note?: string; }

export async function detectTools(ids: string[]): Promise<ToolStatus[]> {
  if (!inTauri) return ids.map((id) => ({ id, installed: false }));
  const { invoke } = await core();
  return invoke<ToolStatus[]>("detect_tools", { ids });
}

export async function startScan(req: StartScanReq): Promise<void> {
  if (!inTauri) throw new Error("backend-unavailable");
  const { invoke } = await core();
  // Rust re-checks scope before spawning; a block comes back as an error.
  await invoke("start_scan", { req });
}

export async function cancelScan(runId: string): Promise<void> {
  if (!inTauri) return;
  const { invoke } = await core();
  await invoke("cancel_scan", { runId });
}

export async function onScanLine(cb: (l: ScanLine) => void): Promise<() => void> {
  if (!inTauri) return () => {};
  const { listen } = await core();
  return listen("scan:line", (e) => cb(e.payload as ScanLine));
}

export async function onScanDone(cb: (d: ScanDone) => void): Promise<() => void> {
  if (!inTauri) return () => {};
  const { listen } = await core();
  return listen("scan:done", (e) => cb(e.payload as ScanDone));
}

/** Server-side scope check mirror (optional preflight). */
export async function scopeCheck(target: string, scope: ScopeEntry[]): Promise<boolean> {
  if (!inTauri) return false;
  const { invoke } = await core();
  return invoke<boolean>("scope_check", { target, scope: scope.map((s) => s.value) });
}

export interface InstallLine { id: string; line: string; }
export interface InstallDone { id: string; ok: boolean; note?: string; }

export async function installTool(id: string, method: string, formula = ""): Promise<void> {
  if (!inTauri) throw new Error("backend-unavailable");
  const { invoke } = await core();
  await invoke("install_tool", { id, method, formula });
}

export async function onInstallLine(cb: (l: InstallLine) => void): Promise<() => void> {
  if (!inTauri) return () => {};
  const { listen } = await core();
  return listen("install:line", (e) => cb(e.payload as InstallLine));
}

export async function onInstallDone(cb: (d: InstallDone) => void): Promise<() => void> {
  if (!inTauri) return () => {};
  const { listen } = await core();
  return listen("install:done", (e) => cb(e.payload as InstallDone));
}

export const CHMODBPF_CMD = "brew install --cask wireshark-chmodbpf";

export async function setupBpfPermissions(): Promise<void> {
  if (!inTauri) throw new Error("backend-unavailable");
  const { invoke } = await core();
  await invoke("setup_bpf_permissions");
}

/** Open a URL in the system browser. In the Tauri shell a plain anchor can't
 *  escape the webview, so route through the opener plugin. */
export async function openExternal(url: string): Promise<void> {
  if (inTauri) {
    try {
      const m = await import("@tauri-apps/plugin-opener");
      await m.openUrl(url);
      return;
    } catch { /* fall through to window.open */ }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Which package managers (Homebrew, uv) are present on this machine. */
export async function prereqStatus(): Promise<PrereqStatus> {
  if (!inTauri) return { brew: false, uv: false };
  const { invoke } = await core();
  return invoke<PrereqStatus>("prereq_status");
}

/** Install Homebrew if missing, then the given tools, in Terminal. */
export async function installBundle(specs: InstallSpec[]): Promise<void> {
  if (!inTauri) throw new Error("backend-unavailable");
  const { invoke } = await core();
  await invoke("install_bundle", { specs });
}

const REPO = "eachtrach/insidiator";
export const REPO_URL = `https://github.com/${REPO}`;

/** The running app's version (from tauri.conf), or "dev" outside the shell. */
export async function getAppVersion(): Promise<string> {
  if (!inTauri) return "dev";
  try {
    const m = await import("@tauri-apps/api/app");
    return await m.getVersion();
  } catch {
    return "dev";
  }
}

export interface UpdateInfo { version: string; url: string; }

function isNewer(a: string, b: string): boolean {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0, y = pb[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/** Latest GitHub release that ships a .dmg, if it is newer than `current`. */
export async function checkForUpdate(current: string): Promise<UpdateInfo | null> {
  if (!inTauri || current === "dev") return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return null;
    const rel = (await res.json()) as { tag_name?: string; html_url?: string; assets?: { name: string }[] };
    const tag = (rel.tag_name ?? "").replace(/^v/, "");
    const hasDmg = (rel.assets ?? []).some((a) => a.name.toLowerCase().endsWith(".dmg"));
    if (tag && hasDmg && isNewer(tag, current)) {
      return { version: tag, url: rel.html_url ?? `${REPO_URL}/releases/latest` };
    }
    return null;
  } catch {
    return null;
  }
}
