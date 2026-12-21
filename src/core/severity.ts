import type { Severity } from "./types";

export const SEV_ORDER: Severity[] = ["crit", "high", "med", "low", "info"];
export const SEV_LABEL: Record<Severity, string> = {
  crit: "Critical", high: "High", med: "Medium", low: "Low", info: "Info",
};
export const SEV_CLASS: Record<Severity, string> = {
  crit: "sev-crit", high: "sev-high", med: "sev-med", low: "sev-low", info: "sev-info",
};
export function sevRank(s: Severity): number { return SEV_ORDER.indexOf(s); }
export function sortBySeverity<T extends { severity: Severity }>(xs: T[]): T[] {
  return [...xs].sort((a, b) => sevRank(a.severity) - sevRank(b.severity));
}
