# Insidiator

A macOS desktop front-end for authorized security testing. It gives the standard
Linux/Unix security tools a clean, consistent UI and layers real workflows on
top: pick a tool or a playbook, run it against a target in your authorized
**scope**, and read streamed output, parsed findings, and visualizations in one
place.

Built with Tauri 2 (Rust) + React 19 + TypeScript.


<img width="1005" height="871" alt="image" src="https://github.com/user-attachments/assets/eeaf13d5-fdc0-4e66-99d4-054caecfa646" />

## Download

Get the latest `.dmg` from
[**Releases**](https://github.com/eachtrach/insidiator/releases/latest) (Apple
Silicon Macs only; roughly 360 MB, since the tools are bundled in). Open it and
drag Insidiator to Applications.

The app isn't signed by a registered Apple developer, so macOS blocks a
downloaded copy the first time. To allow it, run:

```sh
xattr -cr /Applications/Insidiator.app
```

Twelve of the fifteen tools are bundled and work with nothing else installed.
nmap, tshark and wpscan are one-click installs from **Settings**.

## What it is, and what it is not

- **It is** a launcher, orchestration, and reporting layer. It runs
  standard security tools, enforces an authorized-targets allowlist before anything
  runs, streams output, parses results into findings, and maps those findings to
  remediation, visuals, and compliance controls.
- **It is not** an exploit framework. There are no payloads, no malware, and no
  attack code in this repo. Every capability comes from a third-party tool that
  you run against systems you are authorized to test.

## Safety model

The authorized-scope allowlist is the core control, and it is enforced **twice**:
in the UI (`src/core/scope.ts`) and again in the Rust backend
(`src-tauri/src/scope.rs`) before a process is ever spawned. An IP range must fit
entirely inside a scope entry, and URLs are checked by their real host. Both
checks run against the same test cases (`src/core/scope-cases.json`).

nmap's "Extra flags" (Expert mode) go through a list of allowed options
(`src/core/nmap-flags.json`), also checked on both sides, so they can't add
targets. Options that name other hosts, read target lists, or write files are
rejected.

**Limits:** the backend trusts the scope list the UI sends it, and tools follow
their own rules once they start (a web scanner may follow a redirect to another
host, for example). Treat the gate as protection against mistakes, not as a
sandbox.

Playbooks and map-pivot
scans go through the same gate for every derived target.

## Toolkits

Four domains, driven by a metadata catalog (`src/core/tools.ts`):

| Domain | Tools | Results |
|---|---|---|
| Recon & scanning | **nmap**, **nuclei**, masscan, subfinder | nmap/nuclei parsed into structured findings; others streamed |
| Web testing | ffuf, nikto, sqlmap, httpx, sslscan, gobuster, wafw00f, wpscan | streamed output |
| Hash cracking | john, hashcat | streamed output (local hash files; no scope needed) |
| Traffic | tshark | streamed output; adjustable packet count with presets (0 = until stopped) |

Each tool offers presets, a parameter form (text / number / toggle fields), live
tool-detection, and a live command preview.

## Workflows

- **Playbooks** — one-click chains. *External recon* scans a target with nmap,
  then automatically runs nuclei against every web service it finds, aggregates
  everything into a severity view, network map, host/port map, and web-services
  gallery, and feeds the Findings page. Each step streams live and is scope-gated.
- **Report export** — from Findings, export a branded, print-ready HTML report
  (executive summary, findings grouped by severity with remediation, host
  breakdown). Open it and print to PDF.
- **Changes** — scan a target, scan it again later, and see what is new, what was
  resolved, and what is unchanged.
- **Compliance** — map findings to a control framework (NIST SP 800-53 or CIS
  Controls v8), pass/fail per control with the failing findings listed.
- **Web services gallery** — a preview tile per discovered web service after a
  recon playbook. (Rendered previews; live screenshot capture via a
  headless-browser tool is a planned addition.)
- **Pivoting** — click a host on the network map to launch a follow-up scan on
  just that host.
- **Verify → fix → retest** — every mapped finding carries safe steps to confirm the exposure is real, how to fix it, and how to retest, with one-click-copy commands (in the Knowledge page, the Findings detail, and the exported report).
- **Visualizations** — severity distribution, by-host / by-tool bar lists, an
  nmap host/port map, and a radial network map, all theme-aware and
  dependency-free.

Every workflow also runs in Demo mode.

## Modes

Two toggles in the top bar (and in Settings):

- **Demo** — run any tool or playbook on built-in sample data, with no target,
  no installed binary, and no permissions. Structured tools produce realistic
  findings that populate the tables and visuals; raw tools stream representative
  output. Great for learning or for working on the UI offline.
- **Expert** — show the exact command line and advanced flags. Off (default)
  keeps the interface focused on presets and plain-language descriptions.

## Included tools, and installing the rest

**Twelve of the fifteen tools ship inside the app** and work on a clean Mac with
nothing else installed. The included copy is always preferred over anything on
your PATH.

- **nuclei, subfinder, httpx, ffuf, gobuster** are prebuilt official binaries,
  downloaded and SHA-256 verified.
- **nikto** runs on the Perl that ships with macOS.
- **sqlmap** and **wafw00f** run under a standalone Python that is bundled into
  the app, so they need no system Python.
- **masscan, sslscan, john, hashcat** are compiled from source during the build.
  If a compile fails on your machine, that tool is simply left out and can still
  be installed from Settings; the build does not fail.

Everything is pinned (versions, URLs, checksums) in `src-tauri/bundled-tools.json`,
and `npm run tools` assembles `src-tauri/tools/` before every build. nuclei still
downloads its templates from the internet on first use.

**nmap, tshark and wpscan are not bundled**, and have a one-click **Install**
button in Settings instead:

- **nmap**: bundling it would make Insidiator a derivative work under nmap's
  licence, forcing the whole app off its current Apache licence. Kept as an
  install instead. (`brew install nmap`.)
- **tshark**: it is the full Wireshark package, and live capture needs a one-time
  admin step for the capture driver that an app cannot do silently.
- **wpscan**: its licence forbids shipping it inside a product. Installing it from
  your own Homebrew is fine, so it stays an install.

Because the C tools are compiled during the build, a full build needs Xcode's
command-line compiler (`xcode-select --install`), and the finished `.dmg` is
large (roughly 300-400 MB). Each bundled tool's upstream licence is placed in
`src-tauri/tools/licenses/`.

For live
packet capture, tshark also needs the ChmodBPF helper; the app detects the BPF
permission error and offers a one-click "Set up capture permissions" (it opens
Terminal so macOS can prompt for your admin password — the app never handles it).

