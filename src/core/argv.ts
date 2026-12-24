import type { ToolDef, ToolPreset } from "./types";
import { checkNmapFlags } from "./nmapFlags";

export interface BuiltCommand { argv: string[]; target: string; missing: string[]; error?: string; }

function splitExtra(s: string | undefined): string[] {
  if (!s) return [];
  return s.trim().split(/\s+/).filter(Boolean);
}

/**
 * Assemble argv for a tool from the chosen preset and the operator's
 * param values. Returns the scan target (if any) so the caller can run
 * it through the scope check before anything is spawned.
 */
export function buildArgv(tool: ToolDef, preset: ToolPreset, v: Record<string, string>): BuiltCommand {
  const missing: string[] = [];
  const need = (k: string, label: string): string => {
    const val = (v[k] ?? "").trim();
    if (!val) missing.push(label);
    return val;
  };
  let argv: string[] = [];
  let target = "";
  let error: string | undefined;

  switch (tool.id) {
    case "nmap": {
      target = need("target", "Target");
      // -Pn is on by default (v.pn undefined), but is skipped for host
      // discovery (-sn), where pinging is the whole point.
      const extra = splitExtra(v.extra);
      error = checkNmapFlags(extra) ?? undefined;
      const pn = v.pn !== "false" && preset.id !== "ping";
      argv = [...preset.flags, ...(pn ? ["-Pn"] : []), ...extra, target].filter(Boolean);
      break;
    }
    case "nuclei": {
      target = need("target", "Target URL/host");
      argv = ["-u", target, ...preset.flags].filter(Boolean);
      break;
    }
    case "ffuf": {
      target = need("target", "Base URL");
      const wl = need("wordlist", "Wordlist");
      argv = ["-u", target, "-w", wl, ...preset.flags].filter(Boolean);
      break;
    }
    case "nikto": {
      target = need("target", "Host URL");
      argv = ["-h", target, ...preset.flags].filter(Boolean);
      break;
    }
    case "sqlmap": {
      target = need("target", "Target URL");
      argv = ["-u", target, ...preset.flags].filter(Boolean);
      break;
    }
    case "john": {
      const hf = need("hashfile", "Hash file");
      const wl = (v.wordlist ?? "").trim();
      const useWl = preset.id === "wl";
      argv = [...(useWl && wl ? [`--wordlist=${wl}`] : []), ...preset.flags, hf].filter(Boolean);
      break;
    }
    case "hashcat": {
      const mode = need("mode", "Hash mode");
      const hf = need("hashfile", "Hash file");
      const wl = need("wordlist", "Wordlist");
      argv = [...preset.flags, "-m", mode, hf, wl].filter(Boolean);
      break;
    }
    case "tshark": {
      if (preset.id === "read") {
        const path = need("filter", "pcap path (use the filter field)");
        argv = ["-r", path, "-c", "200"].filter(Boolean);
      } else {
        const iface = need("iface", "Interface");
        const filter = (v.filter ?? "").trim();
        const c = Number(v.count ?? "100");
        const countArgs = Number.isFinite(c) && c > 0 ? ["-c", String(Math.floor(c))] : [];
        argv = ["-i", iface, ...preset.flags, ...countArgs, ...(filter ? ["-f", filter] : [])].filter(Boolean);
      }
      break;
    }
    case "masscan": {
      target = need("target", "Target");
      argv = [...preset.flags, target].filter(Boolean);
      break;
    }
    case "subfinder": {
      target = need("target", "Domain");
      argv = ["-d", target, ...preset.flags].filter(Boolean);
      break;
    }
    case "httpx": {
      target = need("target", "URL/host");
      argv = ["-u", target, ...preset.flags].filter(Boolean);
      break;
    }
    case "wafw00f": {
      target = need("target", "URL");
      argv = [...preset.flags, target].filter(Boolean);
      break;
    }
    case "sslscan": {
      target = need("target", "Host");
      argv = [...preset.flags, target].filter(Boolean);
      break;
    }
    case "gobuster": {
      target = need("target", "Base URL");
      const wl = need("wordlist", "Wordlist");
      argv = ["dir", "-u", target, "-w", wl, ...preset.flags].filter(Boolean);
      break;
    }
    case "wpscan": {
      target = need("target", "Site URL");
      argv = ["--url", target, ...preset.flags].filter(Boolean);
      break;
    }
    default:
      argv = [...preset.flags];
  }
  return { argv, target, missing, error };
}
