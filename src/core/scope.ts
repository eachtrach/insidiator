import type { ScopeEntry } from "./types";

/**
 * Scope matching for the authorized-targets allowlist.
 * This is the UI-side check. The SAME logic is enforced in Rust
 * (src-tauri/src/scope.rs) before any process is spawned. Both sides are
 * tested against scope-cases.json so they can't drift apart.
 */

function ipToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    // Digits only, no leading zeros: some tools read "010" as octal 8.
    if (!/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255) return null;
    n = (n << 8) | Number(p);
  }
  return n >>> 0;
}

interface Cidr { net: number; bits: number; }

/** Parse "a.b.c.d" (as /32) or "a.b.c.d/n". */
function parseCidr(s: string): Cidr | null {
  const m = s.match(/^([^/]+)(?:\/(\d{1,2}))?$/);
  if (!m) return null;
  const net = ipToInt(m[1]);
  const bits = m[2] === undefined ? 32 : Number(m[2]);
  return net === null || bits > 32 ? null : { net, bits };
}

/** True only when every address in `inner` is also in `outer`. */
function cidrContains(outer: Cidr, inner: Cidr): boolean {
  if (outer.bits > inner.bits) return false;
  if (outer.bits === 0) return true;
  const mask = (0xffffffff << (32 - outer.bits)) >>> 0;
  return ((outer.net & mask) >>> 0) === ((inner.net & mask) >>> 0);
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

const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Strip a scan target down to the host/ip we check against scope. */
export function normalizeTarget(raw: string): string {
  // The host ends at the first / ? or #. Cut there BEFORE looking for "@", or
  // "http://evil.com?@good.com" would be checked as good.com.
  let t = raw.trim().replace(SCHEME, "").split(/[/?#]/)[0];
  t = t.slice(t.lastIndexOf("@") + 1);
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
  const invalid = validateTarget(rawTarget);
  if (invalid) return { allowed: false, reason: invalid };

  // A range must fit entirely inside a scope entry, not just start in one.
  const range = parseCidr(rawTarget.trim()) ?? parseCidr(target);
  for (const e of scope) {
    const v = e.value.trim();
    if (range) {
      const entry = parseCidr(v);
      if (entry && cidrContains(entry, range))
        return { allowed: true, matched: e, reason: v.includes("/") ? `In range ${v}` : `Matches ${v}` };
    } else if (!v.includes("/") && matchHostPattern(target, v)) {
      return { allowed: true, matched: e, reason: `Matches ${v}` };
    }
  }
  const shown = range && range.bits < 32 ? rawTarget.trim() : target;
  return { allowed: false, reason: `"${shown}" is not in authorized scope.` };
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
  if (/[\s\\]/.test(t)) return "A target can't contain spaces or backslashes.";
  if (t.startsWith("-")) return "A target can't start with a dash.";

  // nuclei and httpx split their target on commas and would scan each part.
  if (t.includes(",")) return "Enter one target at a time. In a URL, write a comma as %2C.";

  const host = normalizeTarget(t);
  if (!/^([a-z0-9._-]+|\[[0-9a-f:.]+\])(:\d*)?$/i.test(host)) return `"${host}" is not a valid host name.`;
  // Without a scheme, a trailing /number is a CIDR suffix.
  const suffix = SCHEME.test(t) ? null : t.match(/^([^/]+)\/(\d+)$/);
  if (suffix) {
    if (/^[\d.]+$/.test(suffix[1])) {
      if (!parseCidr(t)) return `"${t}" is not a valid CIDR range (try 192.168.86.0/24).`;
    } else {
      // nmap would expand host/8 to the whole network around that host.
      return `"${t}" is a hostname with a range suffix. Use an IP range, or add http:// if this is a URL.`;
    }
  }
  // dotted-decimal that isn't a valid IPv4 (e.g. 192.168.86.0.0)
  if (/^[\d.]+$/.test(host) && ipToInt(host) === null)
    return `"${host}" is not a valid IPv4 address (did you mean 192.168.86.0/24 or a single host?).`;
  return null;
}

/** The value to add to the allowlist for a given target: keeps a CIDR intact,
 *  otherwise reduces to the bare host. */
export function scopeValueForTarget(raw: string): string {
  const t = raw.trim();
  return t.includes("/") && parseCidr(t) ? t : normalizeTarget(t);
}
