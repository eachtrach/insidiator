import type { ScopeEntry } from "./types";

/**
 * Scope matching for the authorized-targets allowlist.
 * This is the UI-side check. The SAME logic is enforced in Rust
 * (src-tauri/src/scope.rs) before any process is spawned, so a scan
 * can never fire at a target the operator has not authorized, even if
 * the UI is bypassed.
 */

function ipToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isInteger(v) || v < 0 || v > 255) return null;
    n = (n << 8) | v;
  }
  return n >>> 0;
}

function matchCidr(ip: string, cidr: string): boolean {
  const [net, bitsStr] = cidr.split("/");
  const bits = Number(bitsStr);
  const ipN = ipToInt(ip);
  const netN = ipToInt(net);
  if (ipN === null || netN === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  if (bits === 0) return true;
  const mask = (0xffffffff << (32 - bits)) >>> 0;
  return (ipN & mask) === (netN & mask);
}

function matchHostPattern(host: string, pattern: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  const p = pattern.toLowerCase().replace(/\.$/, "");
  if (p.startsWith("*.")) {
    const suffix = p.slice(1); // ".example.com"
    return h === p.slice(2) || h.endsWith(suffix);
  }
  return h === p;
}

/** Strip a scan target down to the host/ip we check against scope. */
export function normalizeTarget(raw: string): string {
  let t = raw.trim();
  t = t.replace(/^[a-z]+:\/\//i, "");  // scheme
  t = t.split("/")[0];                  // path
  t = t.split("@").pop() || t;          // userinfo
  // strip :port but keep IPv6 brackets intact
  if (!t.includes("]")) t = t.split(":")[0];
  return t;
}

export interface ScopeResult {
  allowed: boolean;
  matched?: ScopeEntry;
  reason: string;
}

export function checkScope(rawTarget: string, scope: ScopeEntry[]): ScopeResult {
  const target = normalizeTarget(rawTarget);
  if (!target) return { allowed: false, reason: "No target provided." };
  if (scope.length === 0)
    return { allowed: false, reason: "Scope is empty. Add an authorized target first." };

  const isIp = ipToInt(target) !== null;
  for (const e of scope) {
    const v = e.value.trim();
    if (v.includes("/") && isIp && matchCidr(target, v)) return { allowed: true, matched: e, reason: `In range ${v}` };
    if (!v.includes("/") && matchHostPattern(target, v)) return { allowed: true, matched: e, reason: `Matches ${v}` };
    // allow a hostname entry typed as plain value to match the same literal ip string
    if (!v.includes("/") && v === target) return { allowed: true, matched: e, reason: `Matches ${v}` };
  }
  return { allowed: false, reason: `"${target}" is not in authorized scope.` };
}

export function validateScopeValue(v: string): string | null {
  const s = v.trim();
  if (!s) return "Enter a value.";
  if (s.includes("/")) {
    const [, bits] = s.split("/");
    const b = Number(bits);
    if (!Number.isInteger(b) || b < 0 || b > 32) return "CIDR suffix must be 0-32.";
    if (ipToInt(s.split("/")[0]) === null) return "Invalid network address.";
    return null;
  }
  if (/\s/.test(s)) return "No spaces allowed.";
  return null;
}

/** Validate a scan target's shape before the scope check, so a malformed
 *  address gets an accurate message instead of a generic scope error. */
export function validateTarget(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  const noScheme = t.replace(/^[a-z]+:\/\//i, "");
  // CIDR
  if (noScheme.includes("/")) {
    const [net, bits] = noScheme.split("/");
    const b = Number(bits);
    if (ipToInt(net) === null || !Number.isInteger(b) || b < 0 || b > 32)
      return `"${noScheme}" is not a valid CIDR range (try 192.168.86.0/24).`;
    return null;
  }
  const hostOnly = (noScheme.split("@").pop() || noScheme).replace(/\].*$/, "]");
  const host = hostOnly.includes("]") ? hostOnly : hostOnly.split(":")[0].split("/")[0];
  // dotted-decimal that isn't a valid IPv4 (e.g. 192.168.86.0.0)
  if (/^[0-9.]+$/.test(host) && ipToInt(host) === null)
    return `"${host}" is not a valid IPv4 address (did you mean 192.168.86.0/24 or a single host?).`;
  return null;
}

/** The value to add to the allowlist for a given target: keeps a CIDR intact,
 *  otherwise reduces to the bare host. */
export function scopeValueForTarget(raw: string): string {
  const noScheme = raw.trim().replace(/^[a-z]+:\/\//i, "");
  const slash = noScheme.indexOf("/");
  if (slash > -1) {
    const net = noScheme.slice(0, slash);
    const bits = noScheme.slice(slash + 1);
    if (ipToInt(net) !== null && /^\d{1,2}$/.test(bits)) return `${net}/${bits}`;
  }
  return normalizeTarget(raw);
}
