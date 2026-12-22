mod installer;
mod model;
mod nmap_args;
mod parse;
mod runner;
mod scope;
mod tools;

use model::{StartScanReq, ToolStatus};
use runner::Registry;
use tauri::{Manager, State};

#[tauri::command]
fn detect_tools(app: tauri::AppHandle, ids: Vec<String>) -> Vec<ToolStatus> {
    tools::detect(&app, ids)
}

#[tauri::command]
fn install_tool(app: tauri::AppHandle, id: String, method: String, formula: String) {
    installer::install(app, id, method, formula);
}

#[tauri::command]
fn scope_check(target: String, scope: Vec<String>) -> bool {
    scope::in_scope(&target, &scope)
}

#[tauri::command]
fn start_scan(app: tauri::AppHandle, reg: State<Registry>, req: StartScanReq) -> Result<(), String> {
    runner::start(app, reg.inner().clone(), req)
}

#[tauri::command]
fn cancel_scan(reg: State<Registry>, run_id: String) {
    runner::cancel(reg.inner(), &run_id);
}

/// Hand the privileged ChmodBPF install to Terminal, where macOS can prompt for
/// the admin password. The app never handles the password or escalates itself.
#[tauri::command]
fn setup_bpf_permissions() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("osascript")
            .args([
                "-e",
                "tell application \"Terminal\" to do script \"brew install --cask wireshark-chmodbpf\"",
                "-e",
                "tell application \"Terminal\" to activate",
            ])
            .spawn()
            .map_err(|e| format!("Could not open Terminal: {e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("Capture-permission setup is only available on macOS.".into())
    }
}

#[tauri::command]
fn prereq_status() -> crate::model::PrereqStatus {
    crate::installer::prereqs()
}

#[tauri::command]
fn install_bundle(specs: Vec<crate::model::InstallSpec>) -> Result<(), String> {
    crate::installer::install_bundle(specs)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Registry::default())
        .invoke_handler(tauri::generate_handler![
            detect_tools,
            scope_check,
            start_scan,
            cancel_scan,
            install_tool,
            setup_bpf_permissions,
            prereq_status,
            install_bundle
        ])
        .setup(|app| {
            #[cfg(debug_assertions)]
            app.get_webview_window("main");
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Insidiator");
}
