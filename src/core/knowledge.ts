import type { RemediationItem } from "./types";

/**
 * Curated remediation reference. Defensive content only: each item maps a
 * common finding to how you fix it, with authoritative references. The nmap
 * parser links findings here via remediationKey.
 */
export const KNOWLEDGE: RemediationItem[] = [
  {
    key: "telnet-open", title: "Telnet service exposed (port 23)", severity: "high",
    summary: "Telnet transmits credentials and session data in cleartext and offers no integrity protection.",
    detection: "Open port 23/tcp, or a service banner identifying telnetd.",
    remediation: [
      "Disable the telnet daemon and remove it from the host.",
      "Replace remote shell access with SSH (OpenSSH) using key-based auth.",
      "If a device only speaks telnet, isolate it on a management VLAN with no internet route.",
    ],
    references: [
      { label: "NIST SP 800-123 (server hardening)", url: "https://csrc.nist.gov/pubs/sp/800/123/final" },
      { label: "CISA: secure remote access", url: "https://www.cisa.gov/" },
    ],
  },
  {
    key: "ftp-anon", title: "FTP allows anonymous access", severity: "med",
    summary: "Anonymous FTP can expose files and, when writable, allow unauthorized uploads. FTP is also cleartext.",
    detection: "Port 21/tcp open with anonymous login permitted.",
    remediation: [
      "Disable anonymous login unless the directory is intentionally public and read-only.",
      "Prefer SFTP/FTPS; retire plain FTP.",
      "Audit directory permissions so no anonymous write is possible.",
    ],
    references: [{ label: "OWASP: transport layer protection", url: "https://owasp.org/www-project-cheat-sheets/" }],
  },
  {
    key: "smb-v1", title: "SMBv1 enabled", severity: "crit",
    summary: "SMBv1 is obsolete and affected by wormable flaws (e.g. MS17-010). It should not be enabled anywhere.",
    detection: "Port 445/tcp with SMBv1 dialect negotiated.",
    remediation: [
      "Disable SMBv1 on all hosts; require SMBv2/3.",
      "Apply current OS patches for the SMB stack.",
      "Restrict 445/tcp to internal management networks only.",
    ],
    references: [{ label: "Microsoft: stop using SMBv1", url: "https://learn.microsoft.com/windows-server/storage/file-server/troubleshoot/detect-enable-and-disable-smbv1-v2-v3" }],
  },
  {
    key: "rdp-open", title: "RDP exposed to untrusted networks (port 3389)", severity: "high",
    summary: "Internet-facing RDP is a leading ransomware entry point via credential stuffing and brute force.",
    detection: "Port 3389/tcp reachable from outside a trusted network.",
    remediation: [
      "Place RDP behind a VPN or ZTNA gateway; never expose it directly.",
      "Enforce MFA and Network Level Authentication.",
      "Apply account lockout and alert on brute-force patterns.",
    ],
    references: [{ label: "CISA guidance on RDP", url: "https://www.cisa.gov/" }],
  },
  {
    key: "tls-outdated", title: "Outdated TLS / weak ciphers", severity: "med",
    summary: "TLS 1.0/1.1 and weak cipher suites are deprecated and vulnerable to downgrade and known attacks.",
    detection: "Service negotiates TLS 1.0/1.1 or offers RC4/3DES/export ciphers.",
    remediation: [
      "Require TLS 1.2+ (prefer 1.3) and disable 1.0/1.1.",
      "Remove RC4, 3DES and export ciphers; prefer AEAD suites.",
      "Enable HSTS for web services.",
    ],
    references: [{ label: "Mozilla TLS config generator", url: "https://ssl-config.mozilla.org/" }],
  },
  {
    key: "http-plain", title: "Cleartext HTTP service (port 80)", severity: "low",
    summary: "Unencrypted HTTP exposes traffic to interception and tampering.",
    detection: "Port 80/tcp serving content without a redirect to HTTPS.",
    remediation: [
      "Redirect all HTTP to HTTPS (301).",
      "Serve the site over TLS with a valid certificate.",
      "Add HSTS once HTTPS is stable.",
    ],
    references: [{ label: "OWASP transport layer protection", url: "https://owasp.org/www-project-cheat-sheets/" }],
  },
  {
    key: "db-exposed", title: "Database port exposed", severity: "high",
    summary: "Directly reachable database ports (3306, 5432, 27017, 6379, 1433) invite unauthorized access and data theft.",
    detection: "A known database port open to an untrusted network.",
    remediation: [
      "Bind databases to localhost or a private subnet; never the public interface.",
      "Require authentication and strong, unique credentials.",
      "Use a firewall/security group to allow only application hosts.",
    ],
    references: [{ label: "CIS Benchmarks", url: "https://www.cisecurity.org/cis-benchmarks" }],
  },
];

export function getRemediation(key?: string): RemediationItem | undefined {
  if (!key) return undefined;
  return KNOWLEDGE.find((k) => k.key === key);
}
