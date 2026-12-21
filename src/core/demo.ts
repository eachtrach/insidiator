import type { Finding } from "./types";

// Synthetic results for demo mode. Structured tools (nmap, nuclei) yield
// findings so the tables and visuals populate; raw-output tools yield
// representative console lines, matching what each really returns.

export interface DemoResult {
  target: string;
  lines: string[];
  findings: Finding[];
}

function f(id: string, title: string, severity: Finding["severity"], target: string, evidence: string, remediationKey?: string, tags: string[] = []): Finding {
  return { id, title, severity, target, evidence, remediationKey, tags };
}

function nmapDemo(): DemoResult {
  const hosts = [
    { ip: "192.168.86.10", ports: [
      ["22", "tcp", "ssh", "info", undefined, "OpenSSH 9.6"],
      ["80", "tcp", "http", "low", "http-plain", "nginx 1.25.3"],
      ["443", "tcp", "https", "info", undefined, "nginx 1.25.3"],
    ]},
    { ip: "192.168.86.20", ports: [
      ["23", "tcp", "telnet", "high", "telnet-open", "Linux telnetd"],
      ["445", "tcp", "microsoft-ds", "crit", "smb-v1", "Samba smbd 4.x"],
      ["3306", "tcp", "mysql", "high", "db-exposed", "MySQL 8.0.36"],
    ]},
    { ip: "192.168.86.30", ports: [
      ["3389", "tcp", "ms-wbt-server", "high", "rdp-open", "Microsoft Terminal Services"],
      ["21", "tcp", "ftp", "med", "ftp-anon", "vsftpd 3.0.5"],
    ]},
  ];
  const lines: string[] = ["Starting Nmap 7.95 ( https://nmap.org )"];
  const findings: Finding[] = [];
  for (const h of hosts) {
    lines.push("", `Nmap scan report for ${h.ip}`, "Host is up (0.0012s latency).", "PORT     STATE SERVICE       VERSION");
    for (const [port, proto, svc, sev, rem, ver] of h.ports) {
      lines.push(`${port}/${proto}`.padEnd(9) + "open  " + String(svc).padEnd(13) + " " + ver);
      findings.push(f(
        `demo-${h.ip}-${port}`,
        `Open port ${port}/${proto} (${svc})`,
        sev as Finding["severity"], h.ip, `${svc} ${ver}`,
        rem as string | undefined, ["nmap", "open-port"]));
    }
  }
  lines.push("", "Nmap done: 3 IP addresses (3 hosts up) scanned in 6.42 seconds");
  return { target: "192.168.86.0/24", lines, findings };
}

function nucleiDemo(): DemoResult {
  const findings = [
    f("demo-n1", "nginx version disclosure", "info", "https://demo.example.com", "nginx-version · matcher=server-header", undefined, ["nuclei", "http", "tech"]),
    f("demo-n2", "Missing security headers", "low", "https://demo.example.com", "http-missing-security-headers · matcher=x-frame-options", undefined, ["nuclei", "http", "misconfig"]),
    f("demo-n3", "Git config exposed", "med", "https://demo.example.com/.git/config", "git-config · [core] repositoryformatversion", undefined, ["nuclei", "http", "exposure"]),
  ];
  const lines = [
    "[INF] nuclei v3.11.1",
    "[INF] Templates loaded for current scan: 1238",
    "[nginx-version] [http] [info] https://demo.example.com",
    "[http-missing-security-headers:x-frame-options] [http] [low] https://demo.example.com",
    "[git-config] [http] [medium] https://demo.example.com/.git/config",
    "[INF] Scan completed. 3 matches found.",
  ];
  return { target: "https://demo.example.com", lines, findings };
}

function ffufDemo(): DemoResult {
  return {
    target: "https://demo.example.com/FUZZ",
    lines: [
      "        /'___\\  /'___\\           /'___\\",
      "       /\\ \\__/ /\\ \\__/  __  __  /\\ \\__/",
      " :: Method           : GET",
      " :: Wordlist         : FUZZ: common.txt",
      "________________________________________________",
      "admin                   [Status: 301, Size: 169, Words: 5]",
      "login                   [Status: 200, Size: 2482, Words: 120]",
      ".git                    [Status: 403, Size: 162, Words: 4]",
      "robots.txt              [Status: 200, Size: 67, Words: 3]",
      ":: Progress: [4700/4700] :: Job finished",
    ],
    findings: [],
  };
}

function niktoDemo(): DemoResult {
  return {
    target: "https://demo.example.com",
    lines: [
      "- Nikto v2.5.0",
      "+ Target IP:          93.184.216.34",
      "+ Server: nginx/1.25.3",
      "+ /: The X-Content-Type-Options header is not set.",
      "+ /admin/: This might be interesting.",
      "+ 7891 requests: 0 error(s) and 3 item(s) reported",
    ],
    findings: [],
  };
}

function sqlmapDemo(): DemoResult {
  return {
    target: "https://demo.example.com/item?id=1",
    lines: [
      "        ___",
      "       __H__",
      "[*] starting @ 14:52:01",
      "[INFO] testing connection to the target URL",
      "[INFO] testing if GET parameter 'id' is dynamic",
      "[INFO] GET parameter 'id' appears to be dynamic",
      "[WARNING] GET parameter 'id' does not seem to be injectable",
      "[INFO] testing completed",
    ],
    findings: [],
  };
}

function johnDemo(): DemoResult {
  return {
    target: "",
    lines: [
      "Using default input encoding: UTF-8",
      "Loaded 5 password hashes with no different salts (Raw-MD5)",
      "Press 'q' or Ctrl-C to abort, almost any other key for status",
      "summer2024       (user3)",
      "hunter2          (admin)",
      "2g 0:00:00:03 100% (2/5 cracked)",
    ],
    findings: [],
  };
}

function hashcatDemo(): DemoResult {
  return {
    target: "",
    lines: [
      "hashcat (v6.2.6) starting",
      "Hashmode: 0 (MD5)",
      "Recovered........: 2/5 (40.00%) Digests",
      "Speed.#1.........:  9876.5 MH/s",
      "5f4dcc3b5aa765d61d8327deb882cf99:password",
      "Status...........: Exhausted",
    ],
    findings: [],
  };
}

function tsharkDemo(count: number): DemoResult {
  const n = count > 0 ? Math.min(count, 60) : 30;
  const lines: string[] = [`Capturing on 'Wi-Fi: en0'`];
  const srcs = ["192.168.86.24", "192.168.86.10", "140.82.112.3", "17.253.144.10"];
  for (let i = 1; i <= n; i++) {
    const s = srcs[i % srcs.length], d = srcs[(i + 1) % srcs.length];
    const proto = i % 4 === 0 ? "TLSv1.3" : i % 3 === 0 ? "DNS" : "TCP";
    lines.push(`${String(i).padStart(3)} ${(i * 0.0123).toFixed(6)} ${s} -> ${d} ${proto} ${54 + (i % 500)} bytes`);
  }
  lines.push(`${n} packets captured`);
  return { target: "", lines, findings: [] };
}

export function demoFor(toolId: string, opts: { count?: number } = {}): DemoResult {
  const lines: Record<string, string[]> = {
    masscan: ["Starting masscan 1.3.2", "Discovered open port 443/tcp on 192.168.86.10", "Discovered open port 22/tcp on 192.168.86.10", "Discovered open port 445/tcp on 192.168.86.20"],
    subfinder: ["[INF] Enumerating subdomains for example.com", "www.example.com", "api.example.com", "vpn.example.com", "[INF] Found 3 subdomains"],
    httpx: ["https://demo.example.com [200] [Demo Home] [nginx:1.25.3,PHP]", "https://demo.example.com/login [200] [Sign in]"],
    sslscan: ["Testing SSL server demo.example.com on port 443", "  TLSv1.0   disabled", "  TLSv1.2   enabled", "  TLSv1.3   enabled", "  Accepted  TLSv1.3  TLS_AES_256_GCM_SHA384"],
    gobuster: ["/admin                (Status: 301)", "/login                (Status: 200)", "/.git                 (Status: 403)", "Finished"],
    wafw00f: ["Checking https://demo.example.com", "The site is behind Cloudflare (Cloudflare Inc.) WAF.", "Number of requests: 2"],
    wpscan: ["[+] URL: https://blog.example.com/", "[+] WordPress version 6.4.2 identified", "[+] 2 vulnerabilities identified", "[i] Plugin(s): contact-form-7"],
  };
  if (lines[toolId]) return { target: "", lines: lines[toolId], findings: [] };
  switch (toolId) {
    case "nmap": return nmapDemo();
    case "nuclei": return nucleiDemo();
    case "ffuf": return ffufDemo();
    case "nikto": return niktoDemo();
    case "sqlmap": return sqlmapDemo();
    case "john": return johnDemo();
    case "hashcat": return hashcatDemo();
    case "tshark": return tsharkDemo(opts.count ?? 100);
    default: return { target: "", lines: ["(no demo data for this tool)"], findings: [] };
  }
}
