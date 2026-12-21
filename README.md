# Insidiator

A desktop front-end for authorized security testing. It gives the standard
Linux/Unix security tools a clean, consistent UI: you pick a tool, build the
command from presets, run it against a target that is in your authorized
**scope**, and read the streamed output and parsed findings in one place.

Built with Tauri 2 (Rust) + React 19 + TypeScript.


<img width="1005" height="871" alt="image" src="https://github.com/user-attachments/assets/eeaf13d5-fdc0-4e66-99d4-054caecfa646" />



## What it is, and what it is not

- **It is** a launcher and workflow layer. It shells out to tools *you* install
  (via Homebrew), enforces an authorized-targets allowlist before anything runs,
  streams output, parses results into findings, and links findings to a
  remediation knowledge base.
- **It is not** an exploit framework. There are no payloads, no malware, no
  attack code in this repo. Every capability comes from a third-party binary you
  install yourself and run against systems you are authorized to test.

The authorized-scope allowlist is the core safety control and it is enforced
**twice**: in the UI (`src/core/scope.ts`) and again in the Rust backend
(`src-tauri/src/scope.rs`) before a process is ever spawned. A target that is
not in scope cannot be scanned, even if the UI is bypassed.

## Prerequisites (on the Mac)

- [Node.js](https://nodejs.org) 22+
- [Rust](https://rustup.rs) (stable)
- Xcode Command Line Tools: `xcode-select --install`
- The tools you want to drive, e.g.:
  ```sh
  brew install nmap nuclei ffuf nikto sqlmap john-jumbo hashcat wireshark
  ```

> This project was scaffolded in a Linux VM, so the committed `node_modules`
> is for Linux. On the Mac, delete it and reinstall: `rm -rf node_modules && npm install`.

## Installing tools from inside the app

You don't have to use the terminal. In **Settings** (and on each toolkit's
"not detected" panel) every tool has an **Install** button:

- **ffuf, nuclei** are fetched directly: the app downloads the pinned official
  release (ffuf v2.3.0, nuclei v3.11.1), verifies its SHA256, and drops the
  binary in the app's own data folder. Nothing is bundled into the installer and
  nothing touches your system dirs.
- **nmap, nikto, sqlmap, john, hashcat, tshark** install via a one-click
  `brew install`. These aren't bundled on purpose: some are GPL/NPSL-licensed
  (redistribution strings attached) and some (nmap raw sockets, tshark packet
  capture) need OS-level privileges that bundling can't grant anyway.

A managed (fetched) binary is always preferred over one on your PATH.

## Run

```sh
npm install
npm run tauri dev      # full app with the Rust backend (real scanning)
```

For a quick UI-only preview in a browser (no scanning, no tool detection):

```sh
npm run dev            # http://localhost:5273
```

## Workflows

Beyond running single tools, Insidiator adds higher-level workflows:

- **Playbooks** — one-click chains. "External recon" scans a target with nmap,
  then automatically runs nuclei against every web service it finds, aggregates
  everything, and feeds the Findings page. Each step streams live and is
  scope-gated.
- **Report export** — from Findings, export a branded, print-ready HTML report
  (executive summary, findings grouped by severity with remediation, host
  breakdown). Open it and print to PDF.
- **Changes** — scan a target, scan it again later, and see what is new, what
  was resolved, and what is unchanged.
- **Compliance** — map findings to a control framework (NIST SP 800-53 or CIS
  Controls v8) with pass/fail per control.
- **Web services gallery** — a preview tile per discovered web service, shown
  after a recon playbook.
- **Pivoting** — click a host on the network map to launch a follow-up scan on
  just that host.

Everything works in Demo mode too.

## Modes

Two toggles live in the top bar (and in Settings):

- **Demo** — run any tool on built-in sample data, with no target, no installed
  binary, and no permissions. nmap and nuclei produce real-looking findings that
  populate the tables and the network map; the other tools stream representative
  output. Use it to learn what each tool returns, or to work on the UI offline.
- **Expert** — show the exact command line and advanced flags. With it off, the
  interface stays focused on presets and a plain-language description of what each
  run does. Novice-friendly by default, full control when you want it.

## Tests

```sh
npm test            # vitest: 68 tests
npm run test:coverage   # same, with a V8 coverage report
npm run lint        # tsc --noEmit (type-check)
```

Frontend coverage spans the core logic (scope matching and CIDR edges, argv
building for every tool, the tool-catalog integrity checks, the remediation
knowledge base, demo data, severity) and the components and store (charts,
network map, the scope add/remove flow, demo-mode wiring), run under jsdom with
React Testing Library.

Rust parser and scope tests:

```sh
cargo test --manifest-path src-tauri/Cargo.toml
```

CI (`.github/workflows/ci.yml`) runs the type-check, the JS tests, and the Rust
tests on every push and pull request, so a regression is caught before it lands.

## Build a .app / .dmg

```sh
npm run tauri build    # output in src-tauri/target/release/bundle/
```

Builds are unsigned. First launch: right-click the app → Open, or
`xattr -cr /Applications/Insidiator.app`.

## Where things live

```
src/
  core/
    types.ts       shared types (mirror src-tauri/src/model.rs)
    tools.ts       the tool catalog across the 4 domains (metadata-driven)
    argv.ts        builds a command line from a preset + params
    scope.ts       authorized-target matching (UI side)
    knowledge.ts   remediation reference ("resolution guide")
    api.ts         Tauri bridge (invoke + event streaming) with browser fallback
    severity.ts    severity ordering/labels
    store.tsx      app state (scope, runs, tool status, theme)
  styles/          design system (tokens.css + app.css)
  views/
    AppShell.tsx, SideNav.tsx, components/Icon.tsx
    pages/         Dashboard, ToolkitPage (the runner), Scope, Findings,
                   Knowledge, Settings
src-tauri/src/
  lib.rs           Tauri builder + commands (detect_tools, start_scan, cancel_scan, scope_check)
  runner.rs        spawn, stream stdout/stderr as events, scope gate, cancel
  scope.rs         authorized-target matching (backend, authoritative)
  tools.rs         id->binary map + PATH detection
  parse/nmap.rs    nmap XML -> structured findings
  model.rs         serde types shared with the frontend
```

## Tool status

| Domain | Tools | Output |
|---|---|---|
| Recon & scanning | nmap, nuclei | **nmap: fully parsed into findings** (open ports → severity + remediation). nuclei: streamed raw. |
| Web testing | ffuf, nikto, sqlmap | streamed raw |
| Hash cracking | john, hashcat | streamed raw (no scope required; operates on local hash files) |
| Traffic | tshark | streamed raw |

nmap is the one wired end-to-end as the reference pattern. Adding a structured
parser for another tool is: add a parser in `src-tauri/src/parse/`, set
`structured: true` and a `parser` id on the tool in `tools.ts`, and branch on it
in `runner.rs`.

## Adding a tool

Append a `ToolDef` to `TOOLS` in `src/core/tools.ts` (binary, brew hint,
presets, params), add its `id -> binary` to `binary_for` in
`src-tauri/src/tools.rs`, and add an argv builder case in `src/core/argv.ts`.
No other wiring needed.
