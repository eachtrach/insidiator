# The Insidiator 
<img width="120" height="120" alt="logo" src="https://github.com/user-attachments/assets/9026c824-f9fd-4174-9e43-a6102c9eaad6" />


Insidiator is a DevOps / security operations (DevSecOps) tool for assessing and
hardening the environments you run. It gives the standard open-source security
tooling (nmap, nuclei, ffuf and others) a single, consistent desktop console and
wraps it in repeatable workflows, so an SRE, platform engineer or security
engineer can run authorized reconnaissance and vulnerability assessment against
their own infrastructure, triage the results, and drive remediation, without
stitching a dozen CLIs together by hand.

It is built for authorized, defensive use. Every scan is gated by an allowlist of
in-scope targets, raw output is parsed into structured findings, and those
findings are mapped to remediation guidance and compliance controls (NIST 800-53
/ CIS). Treat it as an operator's console for continuous security validation of
your own attack surface and security posture, not as an offensive toolkit: you
point it only at assets you are authorized to test.

Day to day it fits the DevSecOps loop: enumerate your external and internal
attack surface, assess services for known-vulnerability signatures and
misconfigurations, capture the findings with evidence, remediate, then re-scan to
confirm the fix and watch posture drift over time.

Built with Tauri 2 (Rust) + React 19 + TypeScript.

![A walkthrough of the Insidiator core flow: scope, run a tool, read findings, run a playbook, export a report](docs/walkthrough.gif)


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

On launch the app checks GitHub for newer releases and shows an in-app update
banner when a newer `.dmg` is published.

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

Fifteen tools across four domains, driven by a metadata catalog
(`src/core/tools.ts`). Twelve ship inside the app; nmap, tshark and wpscan are
one-click installs (see [Included tools](#included-tools-and-installing-the-rest)).

### Recon & scanning

- **nmap** *(install)* — The standard network scanner. Finds open ports, the
  service and version behind each, and can fingerprint the OS. Results are parsed
  into structured findings.
- **nuclei** *(included)* — Template-driven vulnerability scanner with thousands
  of community templates for CVEs, misconfigurations and exposures. Results are
  parsed into structured findings.
- **masscan** *(included)* — Asynchronous scanner built for speed; sweeps large
  IP and port ranges quickly. Sends raw packets, so it needs capture permission.
- **subfinder** *(included)* — Passive subdomain enumeration from public sources
  (certificate logs, DNS datasets, APIs), without probing the target directly.

### Web testing

- **httpx** *(included)* — Fast HTTP prober: which hosts are alive, status codes,
  page titles, detected technologies and redirects.
- **ffuf** *(included)* — High-speed web fuzzer for brute-forcing paths,
  parameters and virtual hosts from a wordlist.
- **gobuster** *(included)* — Brute-forces directories and files, DNS subdomains
  and virtual hosts.
- **nikto** *(included)* — Web-server scanner that checks for thousands of known
  issues: dangerous files, outdated servers and misconfigurations.
- **sqlmap** *(included)* — Automates detecting and exploiting SQL-injection
  flaws, including database fingerprinting and data extraction.
- **sslscan** *(included)* — Inspects a TLS/SSL endpoint: protocol versions,
  cipher suites and certificate details, flagging weak configurations.
- **wafw00f** *(included)* — Fingerprints whether a site sits behind a web
  application firewall (WAF), and which one.
- **wpscan** *(install)* — WordPress security scanner: vulnerable core, plugins
  and themes, plus user enumeration.

### Hash cracking

- **john** *(included)* — John the Ripper. Cracks password hashes from local
  files using wordlist, rule and brute-force modes across many hash types.
- **hashcat** *(included)* — GPU-accelerated hash cracker (via the Mac's Metal
  backend) for fast attacks on a wide range of hash formats. Local files only.

### Traffic

- **tshark** *(install)* — Wireshark's command-line companion for live packet
  capture and protocol analysis. Live capture needs raw-packet permission;
  reading a saved `.pcap` does not.

Recon and web-testing tools run only against targets in your authorized
**scope**; hash cracking works on local hash files (no scope needed). nmap and
nuclei are parsed into structured findings; the rest stream their raw output.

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

If Homebrew isn't installed, **Settings** offers a one-click **Install Homebrew**
(it opens Terminal so macOS can prompt for your password; the app never handles
it), and **Install all missing** sets up Homebrew if needed and then installs
every tool that isn't already present. The per-tool Install buttons do the same
bootstrap when Homebrew is absent.

Because the C tools are compiled during the build, a full build needs Xcode's
command-line compiler (`xcode-select --install`), and the finished `.dmg` is
large (roughly 300-400 MB). Each bundled tool's upstream licence is placed in
`src-tauri/tools/licenses/`.

For live
packet capture, tshark and masscan (raw packets), and nmap for its privileged
scans (SYN/OS/UDP), need the ChmodBPF helper; the app detects the permission
error and offers a one-click "Set up capture permissions" (it opens
Terminal so macOS can prompt for your admin password — the app never handles it).

## Prerequisites (on the Mac)

- [Node.js](https://nodejs.org) 22+
- [Rust](https://rustup.rs) (stable)
- Xcode Command Line Tools: `xcode-select --install`
- Optionally, the tools you want to drive (or install them from the app):
  ```sh
  brew install nmap wireshark wpscanteam/tap/wpscan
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

The build first runs `npm run tools`, which assembles `src-tauri/tools/`:
it downloads the prebuilt tools and compiles masscan, sslscan, john and hashcat
from source, so the first build needs a network connection and takes a few
minutes. `.dmg` files are git-ignored, so builds don't pile up in the repo.

Builds are unsigned, so see [Download](#download) for the first launch on another
Mac.

**Publishing a release.** Push a tag and CI does the rest:

```sh
git tag v0.1.0 && git push origin v0.1.0
```

`.github/workflows/release.yml` builds the `.dmg` on a macOS (Apple Silicon)
runner and attaches it to a GitHub Release for that tag. To publish by hand
instead, run `npm run tauri build` and upload the `.dmg` from
`src-tauri/target/release/bundle/dmg/` to a release.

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
`cargo test` on every push and pull request; `release.yml` builds and publishes
the `.dmg` when a `v*` tag is pushed.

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
                     cancel_scan, scope_check, install_tool, setup_bpf_permissions,
                     prereq_status, install_bundle)
  runner.rs          spawn, stream stdout/stderr, scope gate, parse, cancel
  installer.rs       one-click brew/uv installs + Homebrew bootstrap
  bundled-tools.json  pinned versions and checksums of the included tools
  scope.rs           authorized-target matching (backend)
  nmap_args.rs       allowed nmap options (backend)
  tools.rs           id->binary map + detection (bundled copy wins over PATH)
  parse/nmap.rs      nmap XML -> findings
  parse/nuclei.rs    nuclei JSONL -> findings
  model.rs           serde types shared with the frontend
scripts/
  fetch-tools.mjs    assembles src-tauri/tools/ before each build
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

## Credits

Built by [Stephen Burke](https://github.com/se7enack) and [Logan Burke](https://github.com/lburke2026-source).
