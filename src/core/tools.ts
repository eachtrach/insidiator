import type { ToolDef, Domain } from "./types";

export const DOMAINS: { id: Domain; label: string; blurb: string }[] = [
  { id: "recon",    label: "Network recon & scanning", blurb: "Discover hosts, ports, services and known-vuln signatures." },
  { id: "web",      label: "Web app testing",          blurb: "Fuzz content, probe injection points, check server hygiene." },
  { id: "cracking", label: "Password & hash cracking", blurb: "Audit local hashes and authorized credentials." },
  { id: "traffic",  label: "Traffic capture & analysis", blurb: "Capture and read packets and flows on an interface." },
];

// Catalog. nmap is fully structured (XML -> findings). The rest run and
// stream raw output; structured parsers are added one at a time on the
// same pattern. Nothing here contains exploit payloads: Insidiator builds
// arguments for binaries the operator installs and runs against
// authorized targets.
export const TOOLS: ToolDef[] = [
  {
    id: "nmap", name: "Nmap", domain: "recon", binary: "nmap",
    blurb: "Port and service discovery with version and OS detection.",
    brew: "brew install nmap", url: "https://nmap.org",
    structured: true, parser: "nmap", needsScope: true, install: "brew", formula: "nmap",
    presets: [
      { id: "quick",   label: "Quick TCP",       desc: "Top 100 ports, fast.",               flags: ["-F", "-T4"] },
      { id: "default", label: "Service + version", desc: "Top 1000 ports with -sV.",          flags: ["-sV", "-T4"] },
      { id: "full",    label: "Full TCP + scripts", desc: "All ports, default NSE scripts.",  flags: ["-p-", "-sV", "-sC", "-T4"] },
      { id: "ping",    label: "Host discovery",  desc: "Ping sweep, no port scan.",           flags: ["-sn"] },
    ],
    params: [
      { key: "target", label: "Target", kind: "text", placeholder: "10.0.0.0/24 or host.example.com", isTarget: true, help: "Must be in authorized scope." },
      { key: "pn", label: "Skip host discovery (-Pn)", kind: "bool", default: true, help: "Treat hosts as online and scan anyway. Useful when hosts block ping. Ignored for Host discovery." },
      { key: "extra",  label: "Extra flags", kind: "text", placeholder: "e.g. --top-ports 200", help: "Optional, appended as-is.", advanced: true },
    ],
  },
  {
    id: "nuclei", name: "Nuclei", domain: "recon", binary: "nuclei",
    blurb: "Template-based checks for known misconfigurations and CVEs.",
    brew: "brew install nuclei", url: "https://github.com/projectdiscovery/nuclei",
    structured: true, parser: "nuclei", needsScope: true, install: "fetch",
    presets: [
      { id: "safe", label: "Safe templates", desc: "Info + low-risk checks.", flags: ["-severity", "info,low,medium"] },
      { id: "tech", label: "Tech detect",    desc: "Fingerprint stack only.", flags: ["-tags", "tech"] },
    ],
    params: [
      { key: "target", label: "Target URL/host", kind: "text", placeholder: "https://app.example.com", isTarget: true },
    ],
  },
  {
    id: "ffuf", name: "ffuf", domain: "web", binary: "ffuf",
    blurb: "Fast content and parameter fuzzer for web servers.",
    brew: "brew install ffuf", url: "https://github.com/ffuf/ffuf",
    structured: false, needsScope: true, install: "fetch",
    presets: [
      { id: "dir", label: "Directory fuzz", desc: "FUZZ keyword in the path.", flags: ["-mc", "200,204,301,302,307,401,403"] },
    ],
    params: [
      { key: "target", label: "Base URL (use FUZZ)", kind: "text", placeholder: "https://app.example.com/FUZZ", isTarget: true },
      { key: "wordlist", label: "Wordlist path", kind: "text", placeholder: "/path/to/wordlist.txt" },
    ],
  },
  {
    id: "nikto", name: "Nikto", domain: "web", binary: "nikto",
    blurb: "Web server scanner for outdated software and common issues.",
    brew: "brew install nikto", url: "https://github.com/sullo/nikto",
    structured: false, needsScope: true, install: "brew", formula: "nikto",
    presets: [{ id: "std", label: "Standard", desc: "Default checks.", flags: [] }],
    params: [{ key: "target", label: "Host URL", kind: "text", placeholder: "https://app.example.com", isTarget: true }],
  },
  {
    id: "sqlmap", name: "sqlmap", domain: "web", binary: "sqlmap",
    blurb: "Detects and audits SQL injection on authorized endpoints.",
    brew: "brew install sqlmap", url: "https://sqlmap.org",
    structured: false, needsScope: true, install: "brew", formula: "sqlmap",
    presets: [{ id: "detect", label: "Detect only", desc: "--batch, low level/risk.", flags: ["--batch", "--level", "1", "--risk", "1"] }],
    params: [{ key: "target", label: "Target URL", kind: "text", placeholder: "https://app.example.com/item?id=1", isTarget: true }],
  },
  {
    id: "john", name: "John the Ripper", domain: "cracking", binary: "john",
    blurb: "Audit password-hash strength from a local hash file.",
    brew: "brew install john-jumbo", url: "https://www.openwall.com/john/",
    structured: false, needsScope: false, install: "brew", formula: "john-jumbo",
    presets: [{ id: "wl", label: "Wordlist", desc: "Run a wordlist against the file.", flags: [] }],
    params: [
      { key: "hashfile", label: "Hash file path", kind: "text", placeholder: "/path/to/hashes.txt" },
      { key: "wordlist", label: "Wordlist path", kind: "text", placeholder: "/path/to/rockyou.txt" },
    ],
  },
  {
    id: "hashcat", name: "hashcat", domain: "cracking", binary: "hashcat",
    blurb: "GPU-accelerated hash auditing for local hash files.",
    brew: "brew install hashcat", url: "https://hashcat.net/hashcat/",
    structured: false, needsScope: false, install: "brew", formula: "hashcat",
    presets: [{ id: "wl", label: "Wordlist (-a 0)", desc: "Straight wordlist attack.", flags: ["-a", "0"] }],
    params: [
      { key: "mode", label: "Hash mode (-m)", kind: "text", placeholder: "0 = MD5, 1000 = NTLM ..." },
      { key: "hashfile", label: "Hash file path", kind: "text", placeholder: "/path/to/hashes.txt" },
      { key: "wordlist", label: "Wordlist path", kind: "text", placeholder: "/path/to/wordlist.txt" },
    ],
  },
  {
    id: "tshark", name: "tshark", domain: "traffic", binary: "tshark",
    blurb: "Capture or read packets on an interface (Wireshark CLI).",
    brew: "brew install wireshark", url: "https://www.wireshark.org",
    structured: false, needsScope: false, install: "brew", formula: "wireshark",
    presets: [
      { id: "live", label: "Live capture", desc: "Capture packets on an interface.", flags: [] },
      { id: "read", label: "Read pcap", desc: "Summarize an existing capture.", flags: [] },
    ],
    params: [
      { key: "iface", label: "Interface", kind: "text", placeholder: "en0", help: "Network interface to capture on, e.g. en0 for Wi-Fi." },
      { key: "count", label: "Packet count", kind: "number", default: 100,
        help: "How many packets to capture before stopping. 0 = keep going until you press Stop.",
        quick: [{ label: "50", value: "50" }, { label: "100", value: "100" }, { label: "500", value: "500" }, { label: "1000", value: "1000" }, { label: "Until stopped", value: "0" }] },
      { key: "filter", label: "Capture filter", kind: "text", placeholder: "tcp port 443", advanced: true, help: "Optional BPF filter." },
    ],
  },
];

export function toolsByDomain(d: Domain): ToolDef[] {
  return TOOLS.filter((t) => t.domain === d);
}
export function getTool(id: string): ToolDef | undefined {
  return TOOLS.find((t) => t.id === id);
}
