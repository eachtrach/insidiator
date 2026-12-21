import type { Finding } from "./types";

// Scan history + diff ("what changed since last time").

export interface Snapshot { id: string; target: string; ts: number; findings: Finding[]; }

const KEY = "wh.history";

/** Stable identity of a finding across scans (host + title, not the run id). */
export function findingKey(f: Finding): string {
  return `${f.target}|${f.title}`;
}

export function loadSnapshots(): Snapshot[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}

export function saveSnapshot(snap: Snapshot, keepPerTarget = 10): void {
  const all = [snap, ...loadSnapshots()];
  const seen: Record<string, number> = {};
  const kept = all.filter((s) => {
    seen[s.target] = (seen[s.target] || 0) + 1;
    return seen[s.target] <= keepPerTarget;
  });
  try { localStorage.setItem(KEY, JSON.stringify(kept.slice(0, 100))); } catch { /* ignore */ }
}

export function snapshotsForTarget(target: string): Snapshot[] {
  return loadSnapshots().filter((s) => s.target === target);
}

export function targetsWithHistory(): string[] {
  return [...new Set(loadSnapshots().map((s) => s.target))];
}

export interface Diff { added: Finding[]; removed: Finding[]; unchanged: Finding[]; }

export function diffFindings(prev: Finding[], curr: Finding[]): Diff {
  const prevKeys = new Set(prev.map(findingKey));
  const currKeys = new Set(curr.map(findingKey));
  return {
    added: curr.filter((f) => !prevKeys.has(findingKey(f))),
    removed: prev.filter((f) => !currKeys.has(findingKey(f))),
    unchanged: curr.filter((f) => prevKeys.has(findingKey(f))),
  };
}
