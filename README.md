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
Silicon Macs only). Open it and drag Insidiator to Applications.

The app isn't signed by a registered Apple developer, so macOS blocks a
downloaded copy the first time. To allow it, run:

```sh
xattr -cr /Applications/Insidiator.app
```

nuclei, subfinder, httpx, ffuf and gobuster are included. Install the other tools
you want from **Settings**.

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

**nuclei, subfinder, httpx, ffuf and gobuster ship inside the app**, so they work
on any Mac with nothing else installed. The included copy is always used, even if
another version is on the machine. nuclei still needs internet access on first
use to download its templates.

`npm run tools` downloads them into `src-tauri/tools/` and runs automatically
before `tauri dev` and `tauri build`. Versions and SHA-256 checksums are pinned in
`src-tauri/bundled-tools.json`, and each tool's licence ships with it. To update a
tool, change its version, URLs and checksums there.

The other tools have an **Install** button in **Settings** and on each toolkit's
"not detected" panel:

- `brew` for nmap, nikto, sqlmap, john, hashcat, tshark, masscan, sslscan and
  wpscan (from the WPScan team's own tap)
- `uv` for wafw00f, with uv's own Python so a broken Homebrew Python can't affect
  it (uv is installed via brew if missing)

They aren't included yet because they have to be built for macOS, need Python,
Perl or Ruby, or have licence terms to settle first (nmap's treats an app that
bundles it as a derivative work).

For live
packet capture, tshark also needs the ChmodBPF helper; the app detects the BPF
permission error and offers a one-click "Set up capture permissions" (it opens
Terminal so macOS can prompt for your admin password — the app never handles it).

## Prerequisites (on the Mac)

- [Node.js](https://nodejs.org) 22+
- [Rust](https://rustup.rs) (stable)
- Xcode Command Line Tools: `xcode-select --install`
- Optionally, the tools you want to drive (or install them from the app):
  ```sh
  brew install nmap nikto sqlmap john-jumbo hashcat wireshark
  ```

> This project was scaffolded in a Linux VM, so a committed `node_modules` may be
> Linux-built. On the Mac, reinstall clean: `rm -rf node_modules && npm install`.

## Run

```sh
npm install
npm run tauri dev      # full app with the Rust backend (real scanning)
npm run dev            # UI-only preview in a browser (no backend; use Demo mode)
```

## Build a .app / .dmg

```sh
npm run tauri build    # output in src-tauri/target/release/bundle/
```

Builds are unsigned, so see [Download](#download) for the first launch on another
Mac. To publish a build, upload the `.dmg` to a GitHub Release. `.dmg` files are
ignored by git, so builds don't pile up in the repo history.

## Tests

```sh
npm test                # vitest: 160 tests (logic + components) across 21 files
npm run test:coverage   # same, with a V8 coverage report
npm run lint            # tsc --noEmit (type-check)

cargo test --manifest-path src-tauri/Cargo.toml   # Rust parser + scope tests
```

Frontend tests cover scope matching and CIDR edges, argv building for every
tool, tool-catalog integrity, the remediation knowledge base, demo data,
severity, the report builder, the scan diff, compliance evaluation, the gallery
derivation, and the playbook chain — plus component and store tests (charts,
network map, scope add/remove flow, playbook/demo wiring) under jsdom with React
Testing Library. Rust tests cover the nmap and nuclei parsers and the scope
engine. CI (`.github/workflows/ci.yml`) runs the type-check, the JS tests, and
`cargo test` on every push and pull request.

## Project layout

```
src/
  core/
    types.ts         shared types (mirror src-tauri/src/model.rs)
    tools.ts         tool catalog across the 4 domains (metadata-driven)
    argv.ts          build a command line from a preset + params
    scope.ts         authorized-target matching + validation (UI side)
    nmapFlags.ts     allowed nmap options (UI side)
    knowledge.ts     verify / fix / retest reference per finding
    severity.ts      severity ordering / labels
    api.ts           Tauri bridge (invoke + events) with browser fallback
    store.tsx        app state (scope, runs, tool status, theme, modes)
    demo.ts          synthetic per-tool data for Demo mode
    text.ts          ANSI stripping
    playbooks.ts     playbook definitions + web-host helpers
    playbookRunner.ts  chain orchestration (runScanOnce, runExternalRecon)
    report.ts        branded HTML report builder
    history.ts       scan-history snapshots + diff
    compliance.ts    NIST 800-53 / CIS mapping + evaluation
    gallery.ts       web-services derivation
  features/useInstaller.ts   managed-install controller
  styles/            design system (tokens.css + app.css)
  views/
    AppShell.tsx, SideNav.tsx
    components/       Icon, charts, NetworkMap, Gallery, ToolInstall, CommandSteps
    pages/           Dashboard, Playbooks, ToolkitPage (runner), Findings,
                     Changes, Compliance, Scope, Knowledge, Settings
src-tauri/src/
  lib.rs             Tauri builder + commands (detect_tools, start_scan,
                     cancel_scan, scope_check, install_tool, setup_bpf_permissions)
  runner.rs          spawn, stream stdout/stderr, scope gate, parse, cancel
  installer.rs       one-click brew/uv installs for tools that aren't included
  bundled-tools.json  pinned versions and checksums of the included tools
  scope.rs           authorized-target matching (backend)
  nmap_args.rs       allowed nmap options (backend)
  tools.rs           id->binary map + PATH / managed detection
  parse/nmap.rs      nmap XML -> findings
  parse/nuclei.rs    nuclei JSONL -> findings
  model.rs           serde types shared with the frontend
```

Plugins: `tauri-plugin-shell`, `tauri-plugin-dialog`, `tauri-plugin-opener`
(external links open in the system browser).

## Extending

- **Add a tool**: append a `ToolDef` to `TOOLS` in `src/core/tools.ts`, add its
  `id -> binary` to `binary_for` in `src-tauri/src/tools.rs`, and add an argv
  builder case in `src/core/argv.ts`.
- **Add a structured parser**: write one in `src-tauri/src/parse/`, set
  `structured: true` + a `parser` id on the tool, and branch on it in
  `runner.rs` (nmap and nuclei are the reference implementations).
- **Add a playbook**: define it in `src/core/playbooks.ts` and add its
  orchestration to `src/core/playbookRunner.ts`.
