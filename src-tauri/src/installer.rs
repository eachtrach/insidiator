//! Managed tool installation.
//!
//! Two paths, chosen per tool:
//!   * "fetch": download a pinned, checksum-verified upstream release into the
//!     app's own data dir and run it as a sidecar. Used for self-contained,
//!     permissively licensed binaries (ffuf, nuclei). No terminal, nothing
//!     redistributed inside the app bundle.
//!   * "brew": run `brew install <formula>` for tools that shouldn't be bundled
//!     (licensing and/or OS-privilege reasons) and stream the output.

use crate::model::{InstallDone, InstallLine};
use sha2::{Digest, Sha256};
use std::io::{BufRead, BufReader, Read};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::thread;
use tauri::{AppHandle, Emitter, Manager};

struct FetchAsset {
    url: String,
    sha256: &'static str,
    archive: &'static str, // "tgz" | "zip"
    bin: &'static str,
}

fn line(app: &AppHandle, id: &str, msg: impl Into<String>) {
    let _ = app.emit("install:line", InstallLine { id: id.to_string(), line: msg.into() });
}
fn done(app: &AppHandle, id: &str, ok: bool, note: Option<String>) {
    let _ = app.emit("install:done", InstallDone { id: id.to_string(), ok, note });
}

pub fn managed_bin_dir(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("bin"))
}

fn fetch_asset(id: &str) -> Option<FetchAsset> {
    let arch = std::env::consts::ARCH; // "aarch64" | "x86_64"
    if std::env::consts::OS != "macos" {
        return None;
    }
    match id {
        "ffuf" => {
            let (slice, sha) = match arch {
                "aarch64" => ("arm64", "891e6358f7c72c951ce6fcef82a3736e91b34034e95edbd305505c9d31cfff13"),
                _ => ("amd64", "c1d1a0320b299d2c7f3a62163b336fe861954ea865bab13b9e80f128eb985997"),
            };
            Some(FetchAsset {
                url: format!("https://github.com/ffuf/ffuf/releases/download/v2.3.0/ffuf_2.3.0_macOS_{slice}.tar.gz"),
                sha256: sha, archive: "tgz", bin: "ffuf",
            })
        }
        "nuclei" => {
            let (slice, sha) = match arch {
                "aarch64" => ("arm64", "7d7e291addd1fc29a9bf8d089afe878a9799b20229cbea2fb1693fc40fd4c5f0"),
                _ => ("amd64", "75c47ce11e9dbd4288a1c895ed85e3c4df9f4acb8237d6d178da6dccd1628f2a"),
            };
            Some(FetchAsset {
                url: format!("https://github.com/projectdiscovery/nuclei/releases/download/v3.11.1/nuclei_3.11.1_macOS_{slice}.zip"),
                sha256: sha, archive: "zip", bin: "nuclei",
            })
        }
        _ => None,
    }
}

fn sha256_file(path: &PathBuf) -> std::io::Result<String> {
    let mut f = std::fs::File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = f.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex(&hasher.finalize()))
}
fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn do_fetch(app: &AppHandle, id: &str, a: FetchAsset) -> Result<(), String> {
    let dir = managed_bin_dir(app).ok_or("Could not resolve app data dir")?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let tmp = std::env::temp_dir().join(format!("insidiator-dl-{id}"));
    let _ = std::fs::remove_dir_all(&tmp);
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let archive = tmp.join(if a.archive == "zip" { "pkg.zip" } else { "pkg.tgz" });

    line(app, id, format!("Downloading {}", a.url));
    let out = Command::new("curl")
        .args(["-fsSL", "-o"])
        .arg(&archive)
        .arg(&a.url)
        .output()
        .map_err(|e| format!("curl failed to start: {e}"))?;
    if !out.status.success() {
        return Err(format!("Download failed: {}", String::from_utf8_lossy(&out.stderr)));
    }

    line(app, id, "Verifying checksum");
    let got = sha256_file(&archive).map_err(|e| e.to_string())?;
    if got != a.sha256 {
        return Err(format!("Checksum mismatch. expected {} got {got}", a.sha256));
    }

    line(app, id, "Extracting");
    let status = if a.archive == "zip" {
        Command::new("unzip").arg("-o").arg(&archive).arg("-d").arg(&tmp).stdout(Stdio::null()).status()
    } else {
        Command::new("tar").arg("-xzf").arg(&archive).arg("-C").arg(&tmp).status()
    }
    .map_err(|e| format!("extract failed: {e}"))?;
    if !status.success() {
        return Err("Extraction failed".into());
    }

    // locate the binary inside the extracted tree
    let src = find_bin(&tmp, a.bin).ok_or_else(|| format!("{} not found in archive", a.bin))?;
    let dest = dir.join(a.bin);
    std::fs::copy(&src, &dest).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&dest, std::fs::Permissions::from_mode(0o755));
    }
    let _ = std::fs::remove_dir_all(&tmp);
    line(app, id, format!("Installed to {}", dest.to_string_lossy()));
    Ok(())
}

fn find_bin(root: &PathBuf, name: &str) -> Option<PathBuf> {
    let direct = root.join(name);
    if direct.is_file() {
        return Some(direct);
    }
    for entry in std::fs::read_dir(root).ok()?.flatten() {
        let p = entry.path();
        if p.is_dir() {
            if let Some(found) = find_bin(&p, name) {
                return Some(found);
            }
        } else if p.file_name().and_then(|n| n.to_str()) == Some(name) {
            return Some(p);
        }
    }
    None
}

/// Resolve a program the way a GUI-launched app must: PATH, then common
/// package-manager locations (Finder launches have a minimal PATH).
fn find_program(name: &str) -> String {
    if let Some(path) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path) {
            let c = dir.join(name);
            if c.is_file() {
                return c.to_string_lossy().to_string();
            }
        }
    }
    let mut dirs: Vec<std::path::PathBuf> =
        ["/opt/homebrew/bin", "/usr/local/bin", "/opt/homebrew/opt/ruby/bin", "/usr/bin"]
            .into_iter().map(std::path::PathBuf::from).collect();
    if let Some(h) = std::env::var_os("HOME") {
        dirs.push(std::path::PathBuf::from(h).join(".local/bin"));
    }
    for dir in dirs {
        let c = dir.join(name);
        if c.is_file() {
            return c.to_string_lossy().to_string();
        }
    }
    name.to_string()
}

/// Run an install command, streaming its output to the UI.
fn stream_cmd(app: &AppHandle, id: &str, program: &str, args: &[&str], hint: &str) -> Result<(), String> {
    line(app, id, format!("Running: {} {}", program_display(program), args.join(" ")));
    let mut child = Command::new(program)
        .args(args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Could not start {}: {e}. {hint}", program_display(program)))?;

    let app2 = app.clone();
    let id2 = id.to_string();
    let stdout = child.stdout.take();
    let h = thread::spawn(move || {
        if let Some(out) = stdout {
            for l in BufReader::new(out).lines().map_while(Result::ok) {
                line(&app2, &id2, l);
            }
        }
    });
    if let Some(err) = child.stderr.take() {
        for l in BufReader::new(err).lines().map_while(Result::ok) {
            line(app, id, l);
        }
    }
    let status = child.wait().map_err(|e| e.to_string())?;
    let _ = h.join();
    if status.success() {
        Ok(())
    } else {
        Err(format!("install exited with {}", status.code().unwrap_or(-1)))
    }
}

fn program_display(path: &str) -> &str {
    path.rsplit('/').next().unwrap_or(path)
}

fn do_brew(app: &AppHandle, id: &str, formula: &str) -> Result<(), String> {
    stream_cmd(app, id, &find_program("brew"), &["install", formula], "Install Homebrew from https://brew.sh")
}

fn do_gem(app: &AppHandle, id: &str, formula: &str) -> Result<(), String> {
    stream_cmd(app, id, &find_program("gem"), &["install", "--user-install", formula], "Needs Ruby/RubyGems (e.g. brew install ruby)")
}

fn do_pip(app: &AppHandle, id: &str, formula: &str) -> Result<(), String> {
    let mut pipx = find_program("pipx");
    if !std::path::Path::new(&pipx).is_file() {
        line(app, id, "pipx not found - installing it with Homebrew first...");
        let brew = find_program("brew");
        if std::path::Path::new(&brew).is_file() {
            let _ = stream_cmd(app, id, &brew, &["install", "pipx"], "");
            pipx = find_program("pipx");
        }
    }
    stream_cmd(app, id, &pipx, &["install", formula], "Needs pipx (brew install pipx)")
}

/// method: "fetch" | "brew"; formula used only for brew.
pub fn install(app: AppHandle, id: String, method: String, formula: String) {
    thread::spawn(move || {
        let result = match method.as_str() {
            "fetch" => match fetch_asset(&id) {
                Some(a) => do_fetch(&app, &id, a),
                None => Err("No prebuilt download for this platform. Use Homebrew instead.".into()),
            },
            "brew" => do_brew(&app, &id, &formula),
            "gem" => do_gem(&app, &id, &formula),
            "pip" => do_pip(&app, &id, &formula),
            _ => Err("Unknown install method".into()),
        };
        match result {
            Ok(()) => done(&app, &id, true, None),
            Err(e) => {
                line(&app, &id, format!("[!] {e}"));
                done(&app, &id, false, Some(e));
            }
        }
    });
}
