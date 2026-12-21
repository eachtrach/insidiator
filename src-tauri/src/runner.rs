//! Spawns a tool process, streams its stdout/stderr to the UI as events,
//! enforces scope before launch, supports cancellation, and parses output
//! for tools that have a structured parser (nmap).

use crate::model::{ScanDone, ScanLine, StartScanReq};
use crate::{parse, scope};
use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

#[derive(Clone, Default)]
pub struct Registry {
    map: Arc<Mutex<HashMap<String, Child>>>,
}

fn emit_line(app: &AppHandle, run_id: &str, line: String, stream: &str) {
    let _ = app.emit(
        "scan:line",
        ScanLine { run_id: run_id.to_string(), line, stream: stream.to_string() },
    );
}

/// Prefer an app-managed binary (installed via the fetch path) over PATH.
fn resolve_binary(app: &AppHandle, bare: &str) -> String {
    if let Ok(dir) = app.path().app_data_dir() {
        let p = dir.join("bin").join(bare);
        if p.is_file() {
            return p.to_string_lossy().to_string();
        }
    }
    if let Some(p) = crate::tools::user_bin(bare) {
        return p.to_string_lossy().to_string();
    }
    bare.to_string()
}

pub fn start(app: AppHandle, reg: Registry, req: StartScanReq) -> Result<(), String> {
    // Authoritative scope gate: a target outside authorized scope never runs.
    if !req.target.trim().is_empty() && !scope::in_scope(&req.target, &req.scope) {
        return Err(format!(
            "Blocked: \"{}\" is not in authorized scope.",
            scope::normalize_target(&req.target)
        ));
    }

    let run_id = req.run_id.clone();
    let mut argv = req.argv.clone();
    // Parser-specific structured export: nmap -> XML, nuclei -> JSONL.
    // Normal stdout still streams to the UI; findings are parsed from the file.
    let parser = req.parser.clone().unwrap_or_default();
    let export_path = match parser.as_str() {
        "nmap" => {
            let p = std::env::temp_dir().join(format!("insidiator-{run_id}.xml"));
            argv.push("-oX".into());
            argv.push(p.to_string_lossy().to_string());
            Some(p)
        }
        "nuclei" => {
            let p = std::env::temp_dir().join(format!("insidiator-{run_id}.jsonl"));
            argv.push("-je".into());
            argv.push(p.to_string_lossy().to_string());
            Some(p)
        }
        _ => None,
    };

    let bin = resolve_binary(&app, &req.binary);
    let mut child = Command::new(&bin)
        .args(&argv)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to launch {}: {e}", req.binary))?;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let out_app = app.clone();
    let out_id = run_id.clone();
    let out_handle = thread::spawn(move || {
        if let Some(out) = stdout {
            for line in BufReader::new(out).lines().map_while(Result::ok) {
                emit_line(&out_app, &out_id, line, "out");
            }
        }
    });

    let err_app = app.clone();
    let err_id = run_id.clone();
    let err_handle = thread::spawn(move || {
        if let Some(err) = stderr {
            for line in BufReader::new(err).lines().map_while(Result::ok) {
                emit_line(&err_app, &err_id, line, "err");
            }
        }
    });

    reg.map.lock().unwrap().insert(run_id.clone(), child);

    // Monitor: poll for exit while leaving the lock free for cancellation.
    let mon_app = app;
    let mon_reg = reg.clone();
    thread::spawn(move || {
        let mut exit_code: Option<i32> = None;
        loop {
            {
                let mut map = mon_reg.map.lock().unwrap();
                match map.get_mut(&run_id) {
                    Some(child) => {
                        if let Ok(Some(status)) = child.try_wait() {
                            exit_code = status.code();
                            map.remove(&run_id);
                            break;
                        }
                    }
                    None => break, // removed elsewhere
                }
            }
            thread::sleep(Duration::from_millis(150));
        }

        let _ = out_handle.join();
        let _ = err_handle.join();

        let mut findings = Vec::new();
        let mut note = None;
        if let Some(path) = export_path {
            if let Ok(data) = std::fs::read_to_string(&path) {
                findings = match parser.as_str() {
                    "nmap" => parse::nmap::parse(&data, &run_id),
                    "nuclei" => parse::nuclei::parse(&data, &run_id),
                    _ => Vec::new(),
                };
            }
            let _ = std::fs::remove_file(&path);
            if findings.is_empty() {
                note = Some(match parser.as_str() {
                    "nmap" => "No open ports parsed from this run.".to_string(),
                    "nuclei" => "No template matches in this run.".to_string(),
                    _ => "No structured findings parsed.".to_string(),
                });
            }
        }

        let _ = mon_app.emit(
            "scan:done",
            ScanDone { run_id: run_id.clone(), exit_code, findings, note },
        );
    });

    Ok(())
}

pub fn cancel(reg: &Registry, run_id: &str) {
    if let Some(child) = reg.map.lock().unwrap().get_mut(run_id) {
        let _ = child.kill();
    }
}
