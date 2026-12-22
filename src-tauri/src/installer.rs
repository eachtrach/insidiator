//! One-click install for the tools that aren't bundled with the app:
//!   * "brew": `brew install <formula>`
//!   * "uv": `uv tool install <package>` for Python tools
//! Bundled tools ship in the app's resources (see scripts/fetch-tools.mjs).

use crate::model::{InstallDone, InstallLine};
use std::io::{BufRead, BufReader};
use std::process::{Command, Stdio};
use std::thread;
use tauri::{AppHandle, Emitter};

fn line(app: &AppHandle, id: &str, msg: impl Into<String>) {
    let _ = app.emit("install:line", InstallLine { id: id.to_string(), line: msg.into() });
}
fn done(app: &AppHandle, id: &str, ok: bool, note: Option<String>) {
    let _ = app.emit("install:done", InstallDone { id: id.to_string(), ok, note });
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

/// Install a Python tool with uv and uv's own Python. Homebrew's Pythons rely on
/// the system libexpat and break when macOS is older than they expect.
fn do_uv(app: &AppHandle, id: &str, package: &str) -> Result<(), String> {
    let mut uv = find_program("uv");
    if !std::path::Path::new(&uv).is_file() {
        line(app, id, "uv not found - installing it with Homebrew first...");
        stream_cmd(app, id, &find_program("brew"), &["install", "uv"], "Install Homebrew from https://brew.sh")?;
        uv = find_program("uv");
    }
    let args = ["tool", "install", "--managed-python", "--python", "3.12", package];
    stream_cmd(app, id, &uv, &args, "Needs uv (brew install uv)")
}

/// method: "brew" | "uv"; formula is the package name.
pub fn install(app: AppHandle, id: String, method: String, formula: String) {
    thread::spawn(move || {
        let result = match method.as_str() {
            "brew" => do_brew(&app, &id, &formula),
            "uv" => do_uv(&app, &id, &formula),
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
