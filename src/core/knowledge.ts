import type { RemediationItem } from "./types";

/**
 * Curated remediation reference. Defensive content only: each item pairs a
 * finding with how to verify it is real (safe, read-only confirmation, never
 * exploitation), how to fix it, and how to retest after fixing. Commands are
 * written inside `backticks` so the UI can offer one-click copy. The nmap
 * parser links findings here via remediationKey.
 */
export const KNOWLEDGE: RemediationItem[] = [
  {
    key: "telnet-open", title: "Telnet service exposed (port 23)", severity: "high",
    summary: "Telnet transmits credentials and session data in cleartext and offers no integrity protection.",
    detection: "Open port 23/tcp, or a service banner identifying telnetd.",
    verify: [
      "Confirm the service and banner: `nmap -p23 -sV <host>` (a telnet banner confirms it is live).",
      "Do not attempt to log in — an open telnet port is itself the finding.",
    ],
    remediation: [
      "Disable the telnet daemon and remove it from the host.",
      "Replace remote shell access with SSH (OpenSSH) using key-based auth.",
      "If a device only speaks telnet, isolate it on a management VLAN with no internet route.",
    ],
    retest: ["Re-run `nmap -p23 <host>`: port 23 should report closed or filtered."],
    references: [
      { label: "NIST SP 800-123 (server hardening)", url: "https://csrc.nist.gov/pubs/sp/800/123/final" },
      { label: "CISA: secure remote access", url: "https://www.cisa.gov/" },
    ],
  },
  {
    key: "ftp-anon", title: "FTP allows anonymous access", severity: "med",
    summary: "Anonymous FTP can expose files and, when writable, allow unauthorized uploads. FTP is also cleartext.",
    detection: "Port 21/tcp open with anonymous login permitted.",
    verify: [
      "Check whether anonymous login is allowed: `nmap -p21 --script ftp-anon <host>`.",
      "Note the result only — do not upload or download files.",
    ],
    remediation: [
      "Disable anonymous login unless the directory is intentionally public and read-only.",
      "Prefer SFTP/FTPS; retire plain FTP.",
      "Audit directory permissions so no anonymous write is possible.",
    ],
    retest: ["Re-run `nmap -p21 --script ftp-anon <host>`: it should report anonymous login denied."],
    references: [{ label: "OWASP: transport layer protection", url: "https://owasp.org/www-project-cheat-sheets/" }],
  },
  {
    key: "smb-v1", title: "SMBv1 enabled", severity: "crit",
    summary: "SMBv1 is obsolete and affected by wormable flaws (e.g. MS17-010). It should not be enabled anywhere.",
    detection: "Port 445/tcp with SMBv1 dialect negotiated.",
    verify: [
      "List supported dialects: `nmap -p445 --script smb-protocols <host>`.",
      "SMBv1 appearing in the output is the finding.",
    ],
    remediation: [
      "Disable SMBv1 on all hosts; require SMBv2/3.",
      "Apply current OS patches for the SMB stack.",
      "Restrict 445/tcp to internal management networks only.",
    ],
    retest: ["Re-run `nmap -p445 --script smb-protocols <host>`: only SMB2/SMB3 should be listed."],
    references: [{ label: "Microsoft: stop using SMBv1", url: "https://learn.microsoft.com/windows-server/storage/file-server/troubleshoot/detect-enable-and-disable-smbv1-v2-v3" }],
  },
  {
    key: "rdp-open", title: "RDP exposed to untrusted networks (port 3389)", severity: "high",
    summary: "Internet-facing RDP is a leading ransomware entry point via credential stuffing and brute force.",
    detection: "Port 3389/tcp reachable from outside a trusted network.",
    verify: [
      "Confirm reachability: `nmap -p3389 <host>` shows the port open.",
      "Check whether Network Level Authentication is required: `nmap -p3389 --script rdp-ntlm-info <host>`.",
    ],
    remediation: [
      "Place RDP behind a VPN or ZTNA gateway; never expose it directly.",
      "Enforce MFA and Network Level Authentication.",
      "Apply account lockout and alert on brute-force patterns.",
    ],
    retest: ["From an untrusted network, re-run `nmap -p3389 <host>`: the port should be filtered."],
    references: [{ label: "CISA guidance on RDP", url: "https://www.cisa.gov/" }],
  },
  {
    key: "tls-outdated", title: "Outdated TLS / weak ciphers", severity: "med",
    summary: "TLS 1.0/1.1 and weak cipher suites are deprecated and vulnerable to downgrade and known attacks.",
    detection: "Service negotiates TLS 1.0/1.1 or offers RC4/3DES/export ciphers.",
    verify: [
      "Enumerate protocols and ciphers: `nmap --script ssl-enum-ciphers -p443 <host>` or `sslscan <host>`.",
      "TLS 1.0/1.1 or weak ciphers in the output is the finding.",
    ],
    remediation: [
      "Require TLS 1.2+ (prefer 1.3) and disable 1.0/1.1.",
      "Remove RC4, 3DES and export ciphers; prefer AEAD suites.",
      "Enable HSTS for web services.",
    ],
    retest: ["Re-run `sslscan <host>`: only TLS 1.2+ with strong ciphers should remain."],
    references: [{ label: "Mozilla TLS config generator", url: "https://ssl-config.mozilla.org/" }],
  },
  {
    key: "http-plain", title: "Cleartext HTTP service (port 80)", severity: "low",
    summary: "Unencrypted HTTP exposes traffic to interception and tampering.",
    detection: "Port 80/tcp serving content without a redirect to HTTPS.",
    verify: ["Check the response: `curl -sI http://<host>` returns content without redirecting to HTTPS."],
    remediation: [
      "Redirect all HTTP to HTTPS (301).",
      "Serve the site over TLS with a valid certificate.",
      "Add HSTS once HTTPS is stable.",
    ],
    retest: ["Re-run `curl -sI http://<host>`: it should return a 301 to the https:// URL."],
    references: [{ label: "OWASP transport layer protection", url: "https://owasp.org/www-project-cheat-sheets/" }],
  },
  {
    key: "db-exposed", title: "Database port exposed", severity: "high",
    summary: "Directly reachable database ports (3306, 5432, 27017, 6379, 1433) invite unauthorized access and data theft.",
    detection: "A known database port open to an untrusted network.",
    verify: [
      "Confirm the port is reachable: `nmap -p<port> <host>` shows it open.",
      "Do not authenticate — reachability from an untrusted network is the finding.",
    ],
    remediation: [
      "Bind databases to localhost or a private subnet; never the public interface.",
      "Require authentication and strong, unique credentials.",
      "Use a firewall/security group to allow only application hosts.",
    ],
    retest: ["From an untrusted network, re-run `nmap -p<port> <host>`: the port should be filtered."],
    references: [{ label: "CIS Benchmarks", url: "https://www.cisecurity.org/cis-benchmarks" }],
  },
];

export function getRemediation(key?: string): RemediationItem | undefined {
  if (!key) return undefined;
  return KNOWLEDGE.find((k) => k.key === key);
}
