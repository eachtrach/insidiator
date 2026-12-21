import type { Finding } from "./types";
import { WEB_PORTS } from "./playbooks";

// Web services discovered during recon, for the gallery view.
export interface WebService { host: string; url: string; ports: string[]; tech: string[]; }

export function webServicesFromFindings(findings: Finding[]): WebService[] {
  const map = new Map<string, WebService>();
  for (const f of findings) {
    const m = f.title.match(/port (\d+)\/\w+ \(([^)]*)\)/i);
    if (!m || !WEB_PORTS.has(m[1])) continue;
    const ws = map.get(f.target) ?? { host: f.target, url: "", ports: [], tech: [] };
    if (!ws.ports.includes(m[1])) ws.ports.push(m[1]);
    const ev = f.evidence.trim();
    if (ev && !ws.tech.includes(ev)) ws.tech.push(ev);
    map.set(f.target, ws);
  }
  // enrich with nuclei template names on a matching host
  for (const f of findings) {
    if (!f.tags.includes("nuclei")) continue;
    const host = f.target.replace(/^https?:\/\//, "").split(/[/:]/)[0];
    const ws = map.get(host);
    if (ws && f.title && !ws.tech.includes(f.title)) ws.tech.push(f.title);
  }
  for (const ws of map.values()) {
    const tls = ws.ports.includes("443") || ws.ports.includes("8443");
    ws.url = `${tls ? "https" : "http"}://${ws.host}`;
    ws.ports.sort((a, b) => +a - +b);
  }
  return [...map.values()];
}
