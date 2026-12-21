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

fn which(bin: &str) -> Option<PathBuf> {
    let path = std::env::var_os("PATH")?;
    for dir in std::env::split_paths(&path) {
        let candidate = dir.join(bin);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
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

fn version_at(path: &PathBuf) -> Option<String> {
    let out = Command::new(path).arg("--version").output().ok()?;
    let text = if !out.stdout.is_empty() { out.stdout } else { out.stderr };
    let s = strip_ansi(&String::from_utf8_lossy(&text));
    s.lines().next().map(|l| l.trim().chars().take(60).collect())
}

fn managed(app: &AppHandle, bin: &str) -> Option<PathBuf> {
    let p = app.path().app_data_dir().ok()?.join("bin").join(bin);
    if p.is_file() { Some(p) } else { None }
}

/// User-level install locations not always on PATH: pipx -> ~/.local/bin,
/// gem --user-install -> ~/.gem/ruby/<version>/bin.
pub fn user_bin(name: &str) -> Option<PathBuf> {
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
                // Prefer an app-managed copy, then fall back to PATH.
                let found = managed(app, bin).or_else(|| which(bin)).or_else(|| user_bin(bin));
                match found {
                    Some(p) => ToolStatus {
                        version: version_at(&p),
                        path: Some(p.to_string_lossy().to_string()),
                        id,
                        installed: true,
                    },
                    None => ToolStatus { id, installed: false, version: None, path: None },
                }
            }
            None => ToolStatus { id, installed: false, version: None, path: None },
        })
        .collect()
}
