//! Parse nuclei JSONL export (-je) into structured findings.

use crate::model::Finding;
use serde::Deserialize;

#[derive(Deserialize)]
struct Info {
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    severity: Option<String>,
    #[serde(default)]
    tags: Option<Vec<String>>,
}

#[derive(Deserialize)]
struct NucleiResult {
    #[serde(rename = "template-id", default)]
    template_id: Option<String>,
    #[serde(default)]
    info: Option<Info>,
    #[serde(rename = "matched-at", default)]
    matched_at: Option<String>,
    #[serde(default)]
    host: Option<String>,
    #[serde(rename = "matcher-name", default)]
    matcher_name: Option<String>,
    #[serde(rename = "extracted-results", default)]
    extracted: Option<Vec<String>>,
    #[serde(rename = "type", default)]
    kind: Option<String>,
}

fn map_sev(s: &str) -> &'static str {
    match s.to_lowercase().as_str() {
        "critical" => "crit",
        "high" => "high",
        "medium" => "med",
        "low" => "low",
        _ => "info",
    }
}

pub fn parse(jsonl: &str, run_id: &str) -> Vec<Finding> {
    let mut out = Vec::new();
    for (i, line) in jsonl.lines().enumerate() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let r: NucleiResult = match serde_json::from_str(line) {
            Ok(v) => v,
            Err(_) => continue,
        };
        let info = r.info.unwrap_or(Info { name: None, severity: None, tags: None });
        let tid = r.template_id.unwrap_or_else(|| "unknown".into());
        let title = info.name.clone().unwrap_or_else(|| tid.clone());
        let sev = map_sev(info.severity.as_deref().unwrap_or("info"));
        let target = r.matched_at.or(r.host).unwrap_or_default();

        let mut parts = vec![tid.clone()];
        if let Some(m) = r.matcher_name {
            if !m.is_empty() {
                parts.push(format!("matcher={m}"));
            }
        }
        if let Some(ex) = r.extracted {
            if !ex.is_empty() {
                parts.push(ex.join(", "));
            }
        }
        let evidence = parts.join(" · ");

        let mut tags = vec!["nuclei".to_string()];
        if let Some(k) = r.kind {
            tags.push(k);
        }
        if let Some(t) = info.tags {
            tags.extend(t);
        }

        out.push(Finding {
            id: format!("{run_id}-{tid}-{i}"),
            title,
            severity: sev.to_string(),
            target,
            evidence,
            remediation_key: None,
            tags,
        });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parses_jsonl() {
        let line = r#"{"template-id":"git-config","info":{"name":"Git config exposed","severity":"medium","tags":["exposure"]},"matched-at":"https://x/.git/config","type":"http"}"#;
        let f = parse(line, "r1");
        assert_eq!(f.len(), 1);
        assert_eq!(f[0].severity, "med");
        assert_eq!(f[0].title, "Git config exposed");
        assert!(f[0].tags.contains(&"nuclei".to_string()));
    }
    #[test]
    fn skips_bad_lines() {
        assert!(parse("not json\n\n", "r1").is_empty());
    }
}

#[cfg(test)]
mod tests2 {
    use super::*;
    fn sev(level: &str) -> String {
        let line = format!(
            r#"{{"template-id":"t","info":{{"name":"n","severity":"{level}"}},"host":"https://h","type":"http"}}"#
        );
        parse(&line, "r")[0].severity.clone()
    }
    #[test]
    fn maps_all_severities() {
        assert_eq!(sev("critical"), "crit");
        assert_eq!(sev("high"), "high");
        assert_eq!(sev("medium"), "med");
        assert_eq!(sev("low"), "low");
        assert_eq!(sev("info"), "info");
        assert_eq!(sev("weird"), "info");
    }
    #[test]
    fn falls_back_to_host_and_tags_type() {
        let line = r#"{"template-id":"t","info":{"name":"n","severity":"info"},"host":"https://h","type":"dns"}"#;
        let f = parse(line, "r");
        assert_eq!(f[0].target, "https://h");
        assert!(f[0].tags.contains(&"dns".to_string()));
    }
    #[test]
    fn joins_extracted_results() {
        let line = r#"{"template-id":"t","info":{"name":"n","severity":"info"},"matched-at":"u","extracted-results":["a","b"],"type":"http"}"#;
        let f = parse(line, "r");
        assert!(f[0].evidence.contains("a, b"));
    }
}
