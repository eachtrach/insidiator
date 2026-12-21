import { describe, it, expect } from "vitest";
import { buildArgv } from "./argv";
import { getTool } from "./tools";

const tool = (id: string) => {
  const t = getTool(id);
  if (!t) throw new Error("missing tool " + id);
  return t;
};
const preset = (id: string, pid: string) => tool(id).presets.find((p) => p.id === pid)!;

describe("buildArgv nmap -Pn toggle", () => {
  it("adds -Pn by default", () => {
    const { argv } = buildArgv(tool("nmap"), preset("nmap", "quick"), { target: "10.0.0.5" });
    expect(argv).toContain("-Pn");
    expect(argv[argv.length - 1]).toBe("10.0.0.5");
  });
  it("omits -Pn when toggled off", () => {
    const { argv } = buildArgv(tool("nmap"), preset("nmap", "quick"), { target: "10.0.0.5", pn: "false" });
    expect(argv).not.toContain("-Pn");
  });
  it("never adds -Pn to host discovery", () => {
    const { argv } = buildArgv(tool("nmap"), preset("nmap", "ping"), { target: "10.0.0.0/24" });
    expect(argv).not.toContain("-Pn");
  });
});

describe("buildArgv tshark count", () => {
  it("uses the count value", () => {
    const { argv } = buildArgv(tool("tshark"), preset("tshark", "live"), { iface: "en0", count: "500" });
    expect(argv).toEqual(["-i", "en0", "-c", "500"]);
  });
  it("omits -c when count is 0 (until stopped)", () => {
    const { argv } = buildArgv(tool("tshark"), preset("tshark", "live"), { iface: "en0", count: "0" });
    expect(argv).not.toContain("-c");
  });
  it("reports missing interface", () => {
    const { missing } = buildArgv(tool("tshark"), preset("tshark", "live"), { count: "100" });
    expect(missing.length).toBeGreaterThan(0);
  });
});

describe("buildArgv across every domain", () => {
  it("nuclei uses -u <target>", () => {
    const { argv } = buildArgv(tool("nuclei"), preset("nuclei", "safe"), { target: "https://x.example.com" });
    expect(argv).toEqual(expect.arrayContaining(["-u", "https://x.example.com"]));
  });
  it("ffuf reports a missing wordlist", () => {
    const { missing } = buildArgv(tool("ffuf"), preset("ffuf", "dir"), { target: "https://x/FUZZ" });
    expect(missing).toContain("Wordlist");
  });
  it("ffuf builds -u and -w when complete", () => {
    const { argv } = buildArgv(tool("ffuf"), preset("ffuf", "dir"), { target: "https://x/FUZZ", wordlist: "/w.txt" });
    expect(argv).toEqual(expect.arrayContaining(["-u", "https://x/FUZZ", "-w", "/w.txt"]));
  });
  it("nikto uses -h", () => {
    const { argv } = buildArgv(tool("nikto"), preset("nikto", "std"), { target: "https://x" });
    expect(argv).toEqual(expect.arrayContaining(["-h", "https://x"]));
  });
  it("sqlmap uses -u and --batch", () => {
    const { argv } = buildArgv(tool("sqlmap"), preset("sqlmap", "detect"), { target: "https://x?id=1" });
    expect(argv).toEqual(expect.arrayContaining(["-u", "--batch"]));
  });
  it("john needs a hash file", () => {
    const { missing } = buildArgv(tool("john"), preset("john", "wl"), {});
    expect(missing).toContain("Hash file");
  });
  it("hashcat reports all three missing fields", () => {
    const { missing } = buildArgv(tool("hashcat"), preset("hashcat", "wl"), {});
    expect(missing.length).toBe(3);
  });
  it("tshark read preset uses -r", () => {
    const { argv } = buildArgv(tool("tshark"), preset("tshark", "read"), { filter: "/cap.pcap" });
    expect(argv).toEqual(expect.arrayContaining(["-r", "/cap.pcap"]));
  });
});
