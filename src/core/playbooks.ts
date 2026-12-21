import type { Finding } from "./types";

// Playbooks chain several tools into one authorized workflow. Each step runs
// a real tool (behind the same scope gate) and feeds the next. No new
// capabilities beyond the tools already wrapped — just orchestration.

export interface Playbook {
  id: string;
  name: string;
  blurb: string;
  steps: string[]; // human-readable step outline
  needsScope: boolean;
}

export const PLAYBOOKS: Playbook[] = [
  {
    id: "external-recon",
    name: "External recon",
    blurb: "Scan a host or range with nmap, then automatically check every web service it finds with nuclei. One target in, a full picture out.",
    steps: ["nmap service scan", "nuclei on discovered web hosts"],
    needsScope: true,
  },
];

export function getPlaybook(id: string): Playbook | undefined {
  return PLAYBOOKS.find((p) => p.id === id);
}

export const WEB_PORTS = new Set(["80", "443", "8080", "8443", "8000", "8008", "8081", "8888"]);

/** Hosts that exposed a web port, derived from nmap findings. */
export function webHostsFromFindings(findings: Finding[]): string[] {
  const hosts = new Set<string>();
  for (const f of findings) {
    const m = f.title.match(/port (\d+)\//i);
    if (m && WEB_PORTS.has(m[1])) hosts.add(f.target);
  }
  return [...hosts];
}

/** Prefer https for the known TLS web ports when building a nuclei URL. */
export function webUrlFor(host: string, findings: Finding[]): string {
  const tls = findings.some((f) => f.target === host && /port (443|8443)\//.test(f.title));
  return `${tls ? "https" : "http"}://${host}`;
}
