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
      { id: "quick",      label: "Quick TCP",        desc: "Top 100 ports, fast.",                         flags: ["-F", "-T4"] },
      { id: "topports",   label: "Top 200 ports",    desc: "The 200 most common TCP ports.",               flags: ["--top-ports", "200", "-T4"] },
      { id: "default",    label: "Service + version", desc: "Top 1000 ports with -sV.",                     flags: ["-sV", "-T4"] },
      { id: "full",       label: "Full TCP + scripts", desc: "All ports, default NSE scripts.",            flags: ["-p-", "-sV", "-sC", "-T4"] },
      { id: "aggressive", label: "Aggressive",       desc: "-A: version, OS, scripts, traceroute. Needs capture permission.", flags: ["-A", "-T4"] },
      { id: "vuln",       label: "Vuln scripts",     desc: "Service scan plus the 'vuln' NSE category.",   flags: ["-sV", "--script", "vuln", "-T4"] },
      { id: "udp",        label: "UDP top ports",    desc: "UDP scan of the top 50 ports. Needs capture permission.", flags: ["-sU", "--top-ports", "50", "-T4"] },
      { id: "ping",       label: "Host discovery",   desc: "Ping sweep, no port scan.",                    flags: ["-sn"] },
    ],
    params: [
      { key: "target", label: "Target", kind: "text", placeholder: "10.0.0.0/24 or host.example.com", isTarget: true, help: "Must be in authorized scope." },
      { key: "pn", label: "Skip host discovery (-Pn)", kind: "bool", default: true, help: "Treat hosts as online and scan anyway. Useful when hosts block ping. Ignored for Host discovery." },
      { key: "extra",  label: "Extra flags", kind: "text", placeholder: "e.g. --top-ports 200", help: "Optional nmap options. Targets go in the Target field.", advanced: true },
    ],
  },
  {
    id: "nuclei", name: "Nuclei", domain: "recon", binary: "nuclei",
    blurb: "Template-based checks for known misconfigurations and CVEs.",
    brew: "brew install nuclei", url: "https://github.com/projectdiscovery/nuclei",
    structured: true, parser: "nuclei", needsScope: true, install: "brew", formula: "nuclei", bundled: true,
    presets: [
      { id: "safe",      label: "Safe templates",      desc: "Info + low/medium severity.",          flags: ["-severity", "info,low,medium"] },
      { id: "critical",  label: "Critical & high",     desc: "Only the most severe findings.",       flags: ["-severity", "critical,high"] },
      { id: "cves",      label: "Known CVEs",          desc: "Templates tagged cve.",                flags: ["-tags", "cve"] },
      { id: "exposures", label: "Exposures & misconfig", desc: "Exposed panels, configs and tokens.", flags: ["-tags", "exposure,misconfig"] },
      { id: "tech",      label: "Tech detect",         desc: "Fingerprint the stack only.",          flags: ["-tags", "tech"] },
    ],
    params: [
      { key: "target", label: "Target URL/host", kind: "text", placeholder: "https://app.example.com", isTarget: true },
    ],
  },
  {
    id: "ffuf", name: "ffuf", domain: "web", binary: "ffuf",
    blurb: "Fast content and parameter fuzzer for web servers.",
    brew: "brew install ffuf", url: "https://github.com/ffuf/ffuf",
    structured: false, needsScope: true, install: "brew", formula: "ffuf", bundled: true,
    presets: [
      { id: "dir",       label: "Directory fuzz", desc: "FUZZ keyword in the path.",                 flags: ["-mc", "200,204,301,302,307,401,403"] },
      { id: "ext",       label: "With extensions", desc: "Try common file extensions on each word.", flags: ["-e", ".php,.bak,.old,.zip,.txt", "-mc", "200,301,302,401,403"] },
      { id: "recursion", label: "Recursive",      desc: "Recurse into found directories (depth 2).", flags: ["-mc", "200,301,302,401,403", "-recursion", "-recursion-depth", "2"] },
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
    structured: false, needsScope: true, install: "brew", formula: "nikto", bundled: true,
    presets: [
      { id: "std", label: "Standard",   desc: "Default checks.",              flags: [] },
      { id: "ssl", label: "Force HTTPS", desc: "Scan over TLS.",              flags: ["-ssl"] },
      { id: "cgi", label: "CGI dirs",   desc: "Check all CGI directories.",   flags: ["-Cgidirs", "all"] },
    ],
    params: [{ key: "target", label: "Host URL", kind: "text", placeholder: "https://app.example.com", isTarget: true }],
  },
  {
    id: "sqlmap", name: "sqlmap", domain: "web", binary: "sqlmap",
    blurb: "Detects and audits SQL injection on authorized endpoints.",
    brew: "brew install sqlmap", url: "https://sqlmap.org",
    structured: false, needsScope: true, install: "brew", formula: "sqlmap", bundled: true,
    presets: [
      { id: "detect",   label: "Detect only",     desc: "--batch, low level/risk.",                flags: ["--batch", "--level", "1", "--risk", "1"] },
      { id: "thorough", label: "Thorough detect", desc: "Higher level and risk (authorized only).", flags: ["--batch", "--level", "3", "--risk", "2"] },
      { id: "dbs",      label: "Enumerate DBs",   desc: "List databases if injectable.",           flags: ["--batch", "--dbs"] },
    ],
    params: [{ key: "target", label: "Target URL", kind: "text", placeholder: "https://app.example.com/item?id=1", isTarget: true }],
  },
  {
    id: "john", name: "John the Ripper", domain: "cracking", binary: "john",
    blurb: "Audit password-hash strength from a local hash file.",
    brew: "brew install john-jumbo", url: "https://www.openwall.com/john/",
    structured: false, needsScope: false, install: "brew", formula: "john-jumbo", bundled: true,
    presets: [
      { id: "wl",          label: "Wordlist",    desc: "Run a wordlist against the file.",   flags: [] },
      { id: "single",      label: "Single crack", desc: "Fast mode using login/GECOS info.", flags: ["--single"] },
      { id: "incremental", label: "Incremental", desc: "Brute force all combinations (slow).", flags: ["--incremental"] },
      { id: "show",        label: "Show cracked", desc: "Print passwords already cracked.",   flags: ["--show"] },
    ],
    params: [
      { key: "hashfile", label: "Hash file path", kind: "text", placeholder: "/path/to/hashes.txt" },
      { key: "wordlist", label: "Wordlist path", kind: "text", placeholder: "/path/to/rockyou.txt" },
    ],
  },
  {
    id: "hashcat", name: "hashcat", domain: "cracking", binary: "hashcat",
    blurb: "GPU-accelerated hash auditing for local hash files.",
    brew: "brew install hashcat", url: "https://hashcat.net/hashcat/",
    structured: false, needsScope: false, install: "brew", formula: "hashcat", bundled: true,
    presets: [
      { id: "wl",    label: "Wordlist (-a 0)",    desc: "Straight wordlist attack.",            flags: ["-a", "0"] },
      { id: "rules", label: "Wordlist + rules",   desc: "Wordlist with the best64 rule set.",   flags: ["-a", "0", "-r", "rules/best64.rule"] },
      { id: "mask",  label: "Mask / brute (-a 3)", desc: "Brute force with a mask — put the mask (e.g. ?a?a?a?a?a?a) in the Wordlist field.", flags: ["-a", "3"] },
    ],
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
  {
    id: "masscan", name: "masscan", domain: "recon", binary: "masscan",
    blurb: "Very fast port scanner for large address ranges.",
    brew: "brew install masscan", url: "https://github.com/robertdavidgraham/masscan",
    structured: false, needsScope: true, install: "brew", formula: "masscan", bundled: true,
    presets: [
      { id: "top",  label: "Top ports",    desc: "Common TCP ports at a safe rate.", flags: ["-p", "21,22,23,80,443,445,3306,3389", "--rate", "1000"] },
      { id: "web",  label: "Web ports",    desc: "80, 443, 8080, 8443.",             flags: ["-p", "80,443,8080,8443", "--rate", "1000"] },
      { id: "full", label: "All TCP ports", desc: "Every port, moderate rate.",      flags: ["-p", "0-65535", "--rate", "2000"] },
    ],
    params: [{ key: "target", label: "Target", kind: "text", placeholder: "10.0.0.0/24", isTarget: true, help: "Must be in authorized scope." }],
  },
  {
    id: "subfinder", name: "subfinder", domain: "recon", binary: "subfinder",
    blurb: "Passive subdomain enumeration.",
    brew: "brew install subfinder", url: "https://github.com/projectdiscovery/subfinder",
    structured: false, needsScope: true, install: "brew", formula: "subfinder", bundled: true,
    presets: [
      { id: "passive",   label: "Passive",     desc: "Passive sources only.",                flags: [] },
      { id: "recursive", label: "Recursive",   desc: "Recurse into discovered subdomains.",  flags: ["-recursive"] },
      { id: "all",       label: "All sources", desc: "Use every source (slower, noisier).",  flags: ["-all"] },
    ],
    params: [{ key: "target", label: "Domain", kind: "text", placeholder: "example.com", isTarget: true }],
  },
  {
    id: "httpx", name: "httpx", domain: "web", binary: "httpx",
    blurb: "Fast HTTP probing: status code, page title, and technology detection.",
    brew: "brew install httpx", url: "https://github.com/projectdiscovery/httpx",
    structured: false, needsScope: true, install: "brew", formula: "httpx", bundled: true,
    presets: [
      { id: "probe",     label: "Probe",            desc: "Status, title, and tech.",                  flags: ["-sc", "-title", "-td"] },
      { id: "full",      label: "Full fingerprint", desc: "Adds server header and content length.",    flags: ["-sc", "-title", "-td", "-server", "-cl"] },
      { id: "redirects", label: "Follow redirects", desc: "Follow redirects and show final location.", flags: ["-sc", "-title", "-fr", "-location"] },
    ],
    params: [{ key: "target", label: "URL/host", kind: "text", placeholder: "https://app.example.com", isTarget: true }],
  },
  {
    id: "sslscan", name: "sslscan", domain: "web", binary: "sslscan",
    blurb: "Check a server's TLS versions and cipher suites.",
    brew: "brew install sslscan", url: "https://github.com/rbsec/sslscan",
    structured: false, needsScope: true, install: "brew", formula: "sslscan", bundled: true,
    presets: [
      { id: "std",      label: "Full",        desc: "Protocols and ciphers.",                      flags: [] },
      { id: "cert",     label: "Certificate", desc: "Show certificate details.",                   flags: ["--show-certificate"] },
      { id: "starttls", label: "STARTTLS",    desc: "Negotiate STARTTLS automatically (mail, etc.).", flags: ["--starttls-auto"] },
    ],
    params: [{ key: "target", label: "Host[:port]", kind: "text", placeholder: "app.example.com:443", isTarget: true }],
  },
  {
    id: "gobuster", name: "Gobuster", domain: "web", binary: "gobuster",
    blurb: "Directory and content brute-forcing.",
    brew: "brew install gobuster", url: "https://github.com/OJ/gobuster",
    structured: false, needsScope: true, install: "brew", formula: "gobuster", bundled: true,
    presets: [
      { id: "dir", label: "Directory",      desc: "Brute-force paths.",              flags: [] },
      { id: "ext", label: "With extensions", desc: "Also try common file extensions.", flags: ["-x", "php,txt,html,bak"] },
    ],
    params: [
      { key: "target", label: "Base URL", kind: "text", placeholder: "https://app.example.com", isTarget: true },
      { key: "wordlist", label: "Wordlist path", kind: "text", placeholder: "/path/to/words.txt" },
    ],
  },
  {
    id: "wafw00f", name: "wafw00f", domain: "web", binary: "wafw00f",
    blurb: "Detect and fingerprint web application firewalls.",
    brew: "uv tool install --managed-python --python 3.12 wafw00f", url: "https://github.com/EnableSecurity/wafw00f",
    structured: false, needsScope: true, install: "uv", formula: "wafw00f", bundled: true,
    presets: [
      { id: "std",     label: "Detect",   desc: "Identify a WAF.",              flags: [] },
      { id: "findall", label: "Find all", desc: "Don't stop at the first match.", flags: ["-a"] },
    ],
    params: [{ key: "target", label: "URL", kind: "text", placeholder: "https://app.example.com", isTarget: true }],
  },
  {
    id: "wpscan", name: "WPScan", domain: "web", binary: "wpscan",
    blurb: "WordPress security scanner.",
    brew: "brew install wpscanteam/tap/wpscan", url: "https://wpscan.com",
    structured: false, needsScope: true, install: "brew", formula: "wpscanteam/tap/wpscan",
    presets: [
      { id: "std",     label: "Enumerate",          desc: "Scan a WordPress site.",            flags: [] },
      { id: "plugins", label: "Vulnerable plugins", desc: "Enumerate installed/vulnerable plugins.", flags: ["--enumerate", "vp"] },
      { id: "users",   label: "Users",              desc: "Enumerate usernames.",              flags: ["--enumerate", "u"] },
      { id: "full",    label: "Full enumerate",     desc: "Plugins, themes and users.",        flags: ["--enumerate", "ap,at,u"] },
    ],
    params: [{ key: "target", label: "Site URL", kind: "text", placeholder: "https://blog.example.com", isTarget: true }],
  },
];

export function toolsByDomain(d: Domain): ToolDef[] {
  return TOOLS.filter((t) => t.domain === d);
}
export function getTool(id: string): ToolDef | undefined {
  return TOOLS.find((t) => t.id === id);
}
