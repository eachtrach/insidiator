use serde::{Deserialize, Serialize};

#[derive(Serialize, Clone)]
pub struct ToolStatus {
    pub id: String,
    pub installed: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub version: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub path: Option<String>,
    /// Set when the tool is present but fails to run (e.g. a missing library).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Deserialize)]
pub struct StartScanReq {
    #[serde(rename = "runId")]
    pub run_id: String,
    pub binary: String,
    pub argv: Vec<String>,
    pub target: String,
    pub scope: Vec<String>,
    #[serde(default)]
    pub parser: Option<String>,
}

#[derive(Serialize, Clone)]
pub struct Finding {
    pub id: String,
    pub title: String,
    pub severity: String, // crit|high|med|low|info
    pub target: String,
    pub evidence: String,
    #[serde(rename = "remediationKey", skip_serializing_if = "Option::is_none")]
    pub remediation_key: Option<String>,
    pub tags: Vec<String>,
}

#[derive(Serialize, Clone)]
pub struct ScanLine {
    #[serde(rename = "runId")]
    pub run_id: String,
    pub line: String,
    pub stream: String, // "out" | "err"
}

#[derive(Serialize, Clone)]
pub struct ScanDone {
    #[serde(rename = "runId")]
    pub run_id: String,
    #[serde(rename = "exitCode")]
    pub exit_code: Option<i32>,
    pub findings: Vec<Finding>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

#[derive(Serialize, Clone)]
pub struct InstallLine {
    pub id: String,
    pub line: String,
}

#[derive(Serialize, Clone)]
pub struct InstallDone {
    pub id: String,
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

#[derive(Deserialize)]
pub struct InstallSpec {
    pub method: String,
    pub formula: String,
}

#[derive(Serialize)]
pub struct PrereqStatus {
    pub brew: bool,
    pub uv: bool,
}
