import type { Finding } from "./types";

// Map findings to control frameworks. A control FAILS when any finding whose
// remediation key is listed under it is present. Defensive, framework-aligned.

export interface Control { id: string; title: string; keys: string[]; }
export interface Framework { id: string; name: string; controls: Control[]; }

export const FRAMEWORKS: Framework[] = [
  {
    id: "nist-800-53", name: "NIST SP 800-53",
    controls: [
      { id: "AC-17", title: "Remote Access", keys: ["telnet-open", "rdp-open", "ftp-anon"] },
      { id: "SC-8", title: "Transmission Confidentiality & Integrity", keys: ["telnet-open", "ftp-anon", "http-plain", "tls-outdated", "smb-v1"] },
      { id: "SC-7", title: "Boundary Protection", keys: ["db-exposed", "rdp-open", "smb-v1"] },
      { id: "SI-2", title: "Flaw Remediation", keys: ["smb-v1", "tls-outdated"] },
      { id: "IA-2", title: "Identification & Authentication", keys: ["ftp-anon"] },
    ],
  },
  {
    id: "cis", name: "CIS Controls v8",
    controls: [
      { id: "3", title: "Data Protection", keys: ["http-plain", "tls-outdated", "ftp-anon", "telnet-open"] },
      { id: "4", title: "Secure Configuration", keys: ["smb-v1", "tls-outdated", "telnet-open", "http-plain"] },
      { id: "6", title: "Access Control Management", keys: ["rdp-open", "ftp-anon", "telnet-open"] },
      { id: "12", title: "Network Infrastructure Management", keys: ["db-exposed", "rdp-open"] },
    ],
  },
];

export function getFramework(id: string): Framework | undefined {
  return FRAMEWORKS.find((f) => f.id === id);
}

export type ControlState = "pass" | "fail";
export interface ControlResult { control: Control; state: ControlState; failingFindings: Finding[]; }

export function evaluate(findings: Finding[], frameworkId: string): ControlResult[] {
  const fw = getFramework(frameworkId);
  if (!fw) return [];
  return fw.controls.map((control) => {
    const failing = findings.filter((f) => f.remediationKey && control.keys.includes(f.remediationKey));
    return { control, state: failing.length ? "fail" : "pass", failingFindings: failing };
  });
}
