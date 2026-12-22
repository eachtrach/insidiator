//! Tool id -> binary map and PATH-based detection. Kept in sync with
//! src/core/tools.ts.

use crate::model::ToolStatus;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager};

pub fn binary_for(id: &str) -> Option<&'static str> {
    Some(match id {
        "nmap" => "nmap",
        "nuclei" => "nuclei",
        "ffuf" => "ffuf",
        "nikto" => "nikto",
        "sqlmap" => "sqlmap",
        "john" => "john",
        "hashcat" => "hashcat",
        "tshark" => "tshark",
        "masscan" => "masscan",
        "subfinder" => "subfinder",
        "httpx" => "httpx",
        "sslscan" => "sslscan",
        "gobuster" => "gobuster",
        "wafw00f" => "wafw00f",
        "wpscan" => "wpscan",
        _ => return None,
    })
}

/// PATH, then the Homebrew dirs (an app opened from Finder has a minimal PATH).
fn which(bin: &str) -> Option<PathBuf> {
    let path = std::env::var_os("PATH").unwrap_or_default();
    std::env::split_paths(&path)
        .chain(["/opt/homebrew/bin", "/usr/local/bin"].map(PathBuf::from))
        .map(|dir| dir.join(bin))
        .find(|p| p.is_file())
}

/// Python's httpx library ships an unrelated command that is also called
/// `httpx`. Homebrew's formula is the ProjectDiscovery scanner, so only accept
/// the copy in that formula's own folder.
fn brew_formula_bin(prefixes: &[&str], formula: &str, bin: &str) -> Option<PathBuf> {
    prefixes
        .iter()
        .map(|p| PathBuf::from(p).join("opt").join(formula).join("bin").join(bin))
        .find(|p| p.is_file())
}

/// Find the binary to use for a tool. Detection and the scan runner both go
/// through here, so what Settings shows is what actually runs.
pub fn locate(app: &AppHandle, bin: &str) -> Option<PathBuf> {
    if let Some(p) = bundled(app, bin) {
        return Some(p);
    }
    if bin == "httpx" {
        return brew_formula_bin(&["/opt/homebrew", "/usr/local"], "httpx", bin);
    }
    which(bin).or_else(|| user_bin(bin))
}

fn strip_ansi(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut chars = s.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '\x1b' {
            // skip CSI sequence: ESC [ ... <final byte 0x40-0x7e>
            if chars.peek() == Some(&'[') {
                chars.next();
                while let Some(&n) = chars.peek() {
                    chars.next();
                    if ('@'..='~').contains(&n) { break; }
                }
            }
        } else {
            out.push(c);
        }
    }
    out
}

/// Pull a tidy "vX.Y.Z" out of a tool's version banner, or None if there isn't
/// one (then the UI just shows "ready"). Keeps the status column uniform.
fn clean_version(raw: &str) -> Option<String> {
    let line = raw.lines().map(str::trim).find(|l| !l.is_empty())?;
    let line = line.strip_prefix("[INF]").unwrap_or(line).trim();
    for tok in line.split_whitespace() {
        let t = tok.trim_start_matches(['v', 'V']);
        let num: String = t.chars().take_while(|c| c.is_ascii_digit() || *c == '.').collect();
        let num = num.trim_end_matches('.');
        if num.contains('.') && num.chars().any(|c| c.is_ascii_digit()) {
            return Some(format!("v{num}"));
        }
    }
    None
}

/// Run a tool just enough to confirm it works and read its version. Returns the
/// cleaned version and, if it is present but won't run, a short error.
fn probe(path: &PathBuf, bin: &str) -> (Option<String>, Option<String>) {
    // john has no --version flag; run with no args and read its banner.
    let args: &[&str] = if bin == "john" { &[] } else { &["--version"] };
    let out = match Command::new(path).args(args).output() {
        Ok(o) => o,
        Err(_) => return (None, Some("won't run".into())),
    };
    let mut text = String::from_utf8_lossy(&out.stdout).into_owned();
    text.push('\n');
    text.push_str(&String::from_utf8_lossy(&out.stderr));
    let text = strip_ansi(&text);
    let low = text.to_lowercase();
    if low.contains("library not loaded") || low.contains("dyld")
        || low.contains("image not found") || low.contains("code signature")
    {
        return (None, Some("won't run: missing library".into()));
    }
    (clean_version(&text), None)
}

/// A copy shipped inside the app. It wins over anything else on the machine.
fn bundled(app: &AppHandle, bin: &str) -> Option<PathBuf> {
    let p = app.path().resource_dir().ok()?.join("tools").join(bin);
    p.is_file().then_some(p)
}

/// User-level install locations not always on PATH: uv -> ~/.local/bin,
/// gem --user-install -> ~/.gem/ruby/<version>/bin.
fn user_bin(name: &str) -> Option<PathBuf> {
    let home = PathBuf::from(std::env::var_os("HOME")?);
    let direct = home.join(".local/bin").join(name);
    if direct.is_file() {
        return Some(direct);
    }
    if let Ok(entries) = std::fs::read_dir(home.join(".gem/ruby")) {
        for e in entries.flatten() {
            let c = e.path().join("bin").join(name);
            if c.is_file() {
                return Some(c);
            }
        }
    }
    None
}

pub fn detect(app: &AppHandle, ids: Vec<String>) -> Vec<ToolStatus> {
    ids.into_iter()
        .map(|id| match binary_for(&id) {
            Some(bin) => {
                match locate(app, bin) {
                    Some(p) => {
                        let (version, error) = probe(&p, bin);
                        ToolStatus {
                            version,
                            error,
                            path: Some(p.to_string_lossy().to_string()),
                            id,
                            installed: true,
                        }
                    }
                    None => ToolStatus { id, installed: false, version: None, path: None, error: None },
                }
            }
            None => ToolStatus { id, installed: false, version: None, path: None, error: None },
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clean_version_extracts_a_tidy_number() {
        assert_eq!(clean_version("Nmap version 7.993 ( https://nmap.org )").as_deref(), Some("v7.993"));
        assert_eq!(clean_version("[INF] Nuclei Engine Version: v3.11.1").as_deref(), Some("v3.11.1"));
        assert_eq!(clean_version("Fuzz Faster U Fool - v2.3.0").as_deref(), Some("v2.3.0"));
        assert_eq!(clean_version("1.10.12#stable").as_deref(), Some("v1.10.12"));
        assert_eq!(clean_version("ready when you are"), None);
    }

    #[test]
    fn httpx_is_only_taken_from_the_brew_formula() {
        let root = std::env::temp_dir().join(format!("insidiator-httpx-{}", std::process::id()));
        let prefix = root.to_string_lossy().to_string();
        // A same-named command in <prefix>/bin (e.g. Python's) is not enough.
        std::fs::create_dir_all(root.join("bin")).unwrap();
        std::fs::write(root.join("bin/httpx"), "").unwrap();
        assert_eq!(brew_formula_bin(&[&prefix], "httpx", "httpx"), None);

        let real = root.join("opt/httpx/bin");
        std::fs::create_dir_all(&real).unwrap();
        std::fs::write(real.join("httpx"), "").unwrap();
        assert_eq!(brew_formula_bin(&[&prefix], "httpx", "httpx"), Some(real.join("httpx")));
        std::fs::remove_dir_all(&root).unwrap();
    }
}
