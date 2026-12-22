// Downloads the tools that ship inside the app into src-tauri/tools/.
// Runs before every Tauri build. Versions and checksums are pinned in
// src-tauri/bundled-tools.json, and a tool already in place is skipped.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../src-tauri/", import.meta.url));
const out = join(root, "tools");
const licenses = join(out, "licenses");
const stampFile = join(out, ".stamp.json");

// Tauri sets TAURI_ENV_ARCH to the architecture being built.
const arch = { aarch64: "arm64", x86_64: "x64" }[process.env.TAURI_ENV_ARCH] ?? process.arch;
const tools = JSON.parse(readFileSync(join(root, "bundled-tools.json"), "utf8"));
const stamp = existsSync(stampFile) ? JSON.parse(readFileSync(stampFile, "utf8")) : {};
mkdirSync(licenses, { recursive: true });

for (const [name, tool] of Object.entries(tools)) {
  const asset = tool[arch];
  if (!asset) throw new Error(`${name}: no build for ${arch}`);
  if (stamp[name] === asset.sha256 && existsSync(join(out, name))) continue;

  console.log(`Fetching ${name} ${tool.version} (${arch})`);
  const tmp = mkdtempSync(join(tmpdir(), "insidiator-"));
  try {
    const archive = join(tmp, "archive");
    execFileSync("curl", ["-fsSL", "--retry", "3", "-o", archive, asset.url], { stdio: "inherit" });
    const got = createHash("sha256").update(readFileSync(archive)).digest("hex");
    if (got !== asset.sha256) throw new Error(`${name}: checksum mismatch (expected ${asset.sha256}, got ${got})`);

    if (asset.url.endsWith(".zip")) execFileSync("unzip", ["-q", archive, "-d", tmp]);
    else execFileSync("tar", ["-xzf", archive, "-C", tmp]);

    const license = readdirSync(tmp).find((f) => /^licen[sc]e/i.test(f));
    if (!license) throw new Error(`${name}: no licence file in the archive`);
    copyFileSync(join(tmp, license), join(licenses, `${name}.txt`));
    copyFileSync(join(tmp, name), join(out, name));
    chmodSync(join(out, name), 0o755);
    stamp[name] = asset.sha256;
    writeFileSync(stampFile, JSON.stringify(stamp, null, 2));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
