// Shared domain types. These mirror the serde structs in src-tauri/src/model.rs.

export type Domain = "recon" | "web" | "cracking" | "traffic";
export type Severity = "crit" | "high" | "med" | "low" | "info";

export interface ToolParam {
  key: string;
  label: string;
  kind: "text" | "number" | "select" | "bool";
  placeholder?: string;
  default?: string | number | boolean;
  options?: { value: string; label: string }[];
  help?: string;
  /** If true, this param's value is treated as the scan target and scope-checked. */
  isTarget?: boolean;
  /** Hidden in novice mode (shown in expert mode). */
  advanced?: boolean;
  /** Quick-set chips for number fields. */
  quick?: { label: string; value: string }[];
}

export interface ToolPreset {
  id: string;
  label: string;
  desc: string;
  /** Static flags inserted before the built params. */
  flags: string[];
}

export interface ToolDef {
  id: string;
  name: string;
  domain: Domain;
  binary: string;              // the executable we shell out to
  blurb: string;
  brew?: string;               // homebrew install hint
  url?: string;
  /** Does Insidiator parse this tool's output into structured findings yet? */
  structured: boolean;
  parser?: string;             // parser id used by the Rust backend
  presets: ToolPreset[];
  params: ToolParam[];
  /** Requires a target inside authorized scope before it may run. */
  needsScope: boolean;
  /** How the app installs it on request when it isn't already present. */
  install: "brew" | "uv";
  /** True if the build ships a copy inside the app (see bundled-tools.json). */
  bundled?: boolean;
  /** Package name for brew/uv install. */
  formula?: string;
}

export interface ToolStatus {
  id: string;
  installed: boolean;
  version?: string;
  path?: string;
  error?: string;
}

export interface Finding {
  id: string;
  title: string;
  severity: Severity;
  target: string;
  evidence: string;
  /** Links into the remediation knowledge base, e.g. "telnet-open". */
  remediationKey?: string;
  tags: string[];
}

export type RunState = "idle" | "running" | "done" | "error" | "cancelled" | "blocked";

export interface ScanRun {
  id: string;
  toolId: string;
  presetId: string;
  target: string;
  argv: string[];
  state: RunState;
  startedAt: number;
  endedAt?: number;
  exitCode?: number;
  output: string;
  findings: Finding[];
  note?: string;
  demo?: boolean;
}

export interface ScopeEntry {
  id: string;
  value: string;      // host, CIDR, or domain (wildcard ok: *.example.com)
  label?: string;
  addedAt: number;
}

export interface RemediationItem {
  key: string;
  title: string;
  severity: Severity;
  summary: string;
  detection: string;   // what signal flags this
  verify: string[];    // safe steps to confirm the exposure is real
  remediation: string[];
  retest: string[];    // how to confirm it is fixed
  references: { label: string; url: string }[];
}

export interface PrereqStatus { brew: boolean; uv: boolean; }
export interface InstallSpec { method: string; formula: string; }
