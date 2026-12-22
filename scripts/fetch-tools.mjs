// Assembles the tools that ship inside the app into src-tauri/tools/.
// Runs before `tauri dev` and `tauri build`. Everything is pinned in
// src-tauri/bundled-tools.json.
//
// Four kinds of tool:
//   prebuilt  download an official macOS binary, verify its SHA-256
//   perl      a Perl program (nikto); runs on the macOS system Perl
//   python    a Python program (sqlmap) run by a bundled Python runtime
//   pip       a Python package (wafw00f) installed into that runtime
//   compile   built from source on this Mac (masscan, sslscan, john, hashcat)
//
// A tool that fails to assemble is skipped with a warning, not fatal: the app
// falls back to its one-click install for that tool. Only a genuine environment
// problem (missing curl, bad manifest) aborts the build.
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import {
  chmodSync, copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync,
  readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { tmpdir, cpus } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../src-tauri/", import.meta.url));
const out = join(root, "tools");
const licenses = join(out, "licenses");
const stampFile = join(out, ".stamp.json");
const JOBS = String(Math.max(1, cpus().length));
const STAMP_VERSION = 2; // bump to force reassembly of the tools folder

// python-build-standalone names its macOS assets by this triple.
const ARCH = { aarch64: "arm64", x86_64: "x64" }[process.env.TAURI_ENV_ARCH] ?? (process.arch === "arm64" ? "arm64" : "x64");
const PY_TRIPLE = ARCH === "arm64" ? "aarch64-apple-darwin" : "x86_64-apple-darwin";

const manifest = JSON.parse(readFileSync(join(root, "bundled-tools.json"), "utf8"));
const stamp = existsSync(stampFile) ? JSON.parse(readFileSync(stampFile, "utf8")) : {};
mkdirSync(licenses, { recursive: true });

const sh = (cmd, cwd) => execSync(cmd, { cwd, stdio: "inherit", shell: "/bin/bash" });
const shOut = (cmd, cwd) => execSync(cmd, { cwd, shell: "/bin/bash" }).toString();
const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

function download(url, dest) {
  sh(`curl -fsSL --retry 3 -o ${JSON.stringify(dest)} ${JSON.stringify(url)}`);
}

function verify(file, want, name) {
  const got = sha256(file);
  if (got !== want) throw new Error(`${name}: checksum mismatch (expected ${want}, got ${got})`);
}

function extract(archive, destDir) {
  mkdirSync(destDir, { recursive: true });
  if (archive.endsWith(".zip")) sh(`unzip -q -o ${JSON.stringify(archive)} -d ${JSON.stringify(destDir)}`);
  else sh(`tar -xf ${JSON.stringify(archive)} -C ${JSON.stringify(destDir)}`); // tar reads .gz and .xz
}

// Copy the first LICENSE/COPYING found in dir; otherwise record the SPDX id.
function saveLicense(id, dir, spdx) {
  if (dir) {
    const f = readdirSync(dir).find((n) => /^(licen[sc]e|copying)/i.test(n));
    if (f) { copyFileSync(join(dir, f), join(licenses, `${id}.txt`)); return; }
  }
  writeFileSync(join(licenses, `${id}.txt`), `${id}: ${spdx}\n`);
}

function writeWrapper(id, body) {
  const p = join(out, id);
  writeFileSync(p, `#!/bin/sh\nDIR="$(cd "$(dirname "$0")" && pwd)"\n${body}\n`);
  chmodSync(p, 0o755);
}

// Remove whatever a previous run left for this tool.
function clean(id) {
  for (const p of [join(out, id), join(out, `${id}.d`), join(licenses, `${id}.txt`)]) {
    rmSync(p, { recursive: true, force: true });
  }
}

// --- the bundled Python runtime (shared by sqlmap and wafw00f) ---------------
function ensurePython() {
  const { tag, series } = manifest.runtime.python;
  const pythonDir = join(out, "python");
  const key = `v${STAMP_VERSION}:python@${tag}/${series}/${PY_TRIPLE}`;
  if (stamp.python === key && existsSync(join(pythonDir, "bin", "python3"))) return pythonDir;

  console.log(`Resolving standalone Python ${series} (${tag}, ${PY_TRIPLE})`);
  const api = `https://api.github.com/repos/astral-sh/python-build-standalone/releases/tags/${tag}`;
  const tok = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const auth = tok ? `-H ${JSON.stringify(`Authorization: Bearer ${tok}`)} ` : "";
  const rel = JSON.parse(shOut(`curl -fsSL ${auth}${JSON.stringify(api)}`));
  const want = new RegExp(`^cpython-${series.replace(".", "\\.")}\\.\\d+\\+${tag}-${PY_TRIPLE}-install_only\\.tar\\.gz$`);
  const asset = rel.assets.find((a) => want.test(a.name));
  if (!asset) throw new Error(`no standalone Python asset for ${PY_TRIPLE} in ${tag}`);
  const shaAsset = rel.assets.find((a) => a.name === `${asset.name}.sha256`);

  const tmp = mkdtempSync(join(tmpdir(), "ins-py-"));
  try {
    const tgz = join(tmp, asset.name);
    download(asset.browser_download_url, tgz);
    if (shaAsset) {
      download(shaAsset.browser_download_url, `${tgz}.sha256`);
      verify(tgz, readFileSync(`${tgz}.sha256`, "utf8").trim().split(/\s+/)[0], "python");
    }
    rmSync(pythonDir, { recursive: true, force: true });
    extract(tgz, tmp); // unpacks a top-level "python/" directory
    cpSync(join(tmp, "python"), pythonDir, { recursive: true, dereference: true });
    stamp.python = key;
    writeFileSync(stampFile, JSON.stringify(stamp, null, 2));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return pythonDir;
}
const pythonBin = () => join(out, "python", "bin", "python3");

// --- per-kind assembly -------------------------------------------------------
function doPrebuilt(id, t, tmp) {
  const asset = t[ARCH];
  if (!asset) throw new Error(`no ${ARCH} build`);
  const archive = join(tmp, `pkg.${asset.url.endsWith(".zip") ? "zip" : "tgz"}`);
  download(asset.url, archive);
  verify(archive, asset.sha256, id);
  extract(archive, tmp);
  const bin = findFile(tmp, t.bin) ?? (() => { throw new Error(`${t.bin} not in archive`); })();
  copyFileSync(bin, join(out, id));
  chmodSync(join(out, id), 0o755);
  saveLicense(id, tmp, t.license);
}

function doSource(id, t, tmp) {
  const archive = join(tmp, "src" + (t.url.endsWith(".zip") ? ".zip" : t.url.endsWith(".xz") ? ".tar.xz" : ".tar.gz"));
  download(t.url, archive);
  verify(archive, t.sha256, id);
  extract(archive, tmp);
  return join(tmp, t.strip);
}

function doPerl(id, t, tmp) {
  const src = doSource(id, t, tmp);
  const dst = join(out, `${id}.d`);
  cpSync(join(src, t.dir), dst, { recursive: true, dereference: true });
  saveLicense(id, src, t.license);
  writeWrapper(id, `exec /usr/bin/perl "$DIR/${id}.d/${t.entry}" "$@"`);
}

function doPython(id, t, tmp) {
  ensurePython();
  const src = doSource(id, t, tmp);
  const dst = join(out, `${id}.d`);
  cpSync(src, dst, { recursive: true, dereference: true });
  saveLicense(id, src, t.license);
  writeWrapper(id, `exec "$DIR/python/bin/python3" "$DIR/${id}.d/${t.entry}" "$@"`);
}

function doPip(id, t) {
  ensurePython();
  const dst = join(out, `${id}.d`);
  rmSync(dst, { recursive: true, force: true });
  mkdirSync(dst, { recursive: true });
  sh(`${JSON.stringify(pythonBin())} -m pip install --no-cache-dir --target ${JSON.stringify(dst)} ${t.package}==${t.version}`);
  saveLicense(id, null, t.license);
  writeWrapper(id, `exec env PYTHONPATH="$DIR/${id}.d" "$DIR/python/bin/python3" -m ${t.module} "$@"`);
}

function doCompile(id, t, tmp) {
  const src = doSource(id, t, tmp);
  for (const step of t.build) sh(step.replaceAll("$JOBS", JOBS), src);
  const built = join(src, t.produces);
  if (!existsSync(built)) throw new Error(`build produced no ${t.produces}`);
  saveLicense(id, src, t.license);
  if (t.bundleDir) {
    const dst = join(out, `${id}.d`);
    cpSync(join(src, t.bundleDir), dst, { recursive: true, dereference: true });
    writeWrapper(id, `cd "$DIR/${id}.d" && exec "./${t.binInDir}" "$@"`);
  } else {
    copyFileSync(built, join(out, id));
    chmodSync(join(out, id), 0o755);
  }
}

function findFile(dir, name) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { const f = findFile(p, name); if (f) return f; }
    else if (e.name === name) return p;
  }
  return null;
}

// Tauri's resource bundler rejects symlinks, and tools like hashcat install an
// absolute symlink into the build temp dir that dangles once it's removed. Walk
// the finished tree and replace every symlink with a real copy of its target.
// A dead link is repaired from a same-named file beside it when one exists.
function repairSymlinks(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) {
      let target = null;
      try { target = realpathSync(p); } catch { /* dead link */ }
      if (!target || !existsSync(target)) {
        const sib = join(dir, basename(readlinkSync(p)));
        target = sib !== p && existsSync(sib) ? sib : null;
      }
      rmSync(p, { force: true });
      if (target) {
        if (statSync(target).isDirectory()) cpSync(target, p, { recursive: true });
        else { copyFileSync(target, p); chmodSync(p, lstatSync(target).mode & 0o777); }
      }
    } else if (e.isDirectory()) {
      repairSymlinks(p);
    }
  }
}

// --- main --------------------------------------------------------------------
const handlers = { prebuilt: doPrebuilt, perl: doPerl, python: doPython, pip: doPip, compile: doCompile };
let bundled = 0;
const skipped = [];

for (const [id, t] of Object.entries(manifest.tools)) {
  const key = `v${STAMP_VERSION}:${t.kind}@${t.version}${t.rev ? `#r${t.rev}` : ""}/${ARCH}`;
  const marker = t.bundleDir || t.kind === "perl" || t.kind === "python" || t.kind === "pip" ? join(out, id) : join(out, id);
  if (stamp[id] === key && existsSync(marker)) { bundled++; continue; }

  clean(id);
  const tmp = mkdtempSync(join(tmpdir(), `ins-${id}-`));
  try {
    handlers[t.kind](id, t, tmp);
    stamp[id] = key;
    writeFileSync(stampFile, JSON.stringify(stamp, null, 2));
    bundled++;
    console.log(`  bundled ${id} ${t.version}`);
  } catch (e) {
    clean(id);
    delete stamp[id];
    writeFileSync(stampFile, JSON.stringify(stamp, null, 2));
    skipped.push(`${id} (${e.message})`);
    console.warn(`  SKIP ${id}: ${e.message}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

repairSymlinks(out);
console.log(`\nBundled ${bundled}/${Object.keys(manifest.tools).length} tools.`);
if (skipped.length) console.warn(`Not bundled (installable from Settings instead):\n  - ${skipped.join("\n  - ")}`);
