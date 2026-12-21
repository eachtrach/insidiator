//! Parse nmap XML (-oX) into structured findings and map common open
//! services to remediation keys in the frontend knowledge base.

use crate::model::Finding;
use quick_xml::events::Event;
use quick_xml::Reader;

fn attr(e: &quick_xml::events::BytesStart, key: &[u8]) -> Option<String> {
    for a in e.attributes().flatten() {
        if a.key.as_ref() == key {
            return a.unescape_value().ok().map(|c| c.into_owned());
        }
    }
    None
}

struct PortInfo {
    portid: String,
    proto: String,
    state: String,
    service: String,
    product: String,
    version: String,
}

fn classify(port: &str, service: &str) -> (&'static str, Option<&'static str>) {
    // (severity, remediationKey)
    let svc = service.to_lowercase();
    match port {
        "23" => ("high", Some("telnet-open")),
        "21" => ("med", Some("ftp-anon")),
        "445" => ("crit", Some("smb-v1")),
        "3389" => ("high", Some("rdp-open")),
        "80" => ("low", Some("http-plain")),
        "3306" | "5432" | "27017" | "6379" | "1433" => ("high", Some("db-exposed")),
        _ => {
            if svc.contains("telnet") {
                ("high", Some("telnet-open"))
            } else if svc.contains("ms-wbt") || svc.contains("rdp") {
                ("high", Some("rdp-open"))
            } else {
                ("info", None)
            }
        }
    }
}

pub fn parse(xml: &str, run_id: &str) -> Vec<Finding> {
    let mut reader = Reader::from_str(xml);
    let mut findings = Vec::new();
    let mut cur_host: Option<String> = None;
    let mut port: Option<PortInfo> = None;
    let mut buf = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                match e.name().as_ref() {
                    b"address" => {
                        if attr(e, b"addrtype").as_deref() == Some("ipv4") {
                            if let Some(a) = attr(e, b"addr") {
                                cur_host = Some(a);
                            }
                        }
                    }
                    b"port" => {
                        port = Some(PortInfo {
                            portid: attr(e, b"portid").unwrap_or_default(),
                            proto: attr(e, b"protocol").unwrap_or_else(|| "tcp".into()),
                            state: String::new(),
                            service: String::new(),
                            product: String::new(),
                            version: String::new(),
                        });
                    }
                    b"state" => {
                        if let Some(p) = port.as_mut() {
                            p.state = attr(e, b"state").unwrap_or_default();
                        }
                    }
                    b"service" => {
                        if let Some(p) = port.as_mut() {
                            p.service = attr(e, b"name").unwrap_or_default();
                            p.product = attr(e, b"product").unwrap_or_default();
                            p.version = attr(e, b"version").unwrap_or_default();
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::End(ref e)) => match e.name().as_ref() {
                b"port" => {
                    if let Some(p) = port.take() {
                        if p.state == "open" {
                            let host = cur_host.clone().unwrap_or_else(|| "unknown".into());
                            let (sev, key) = classify(&p.portid, &p.service);
                            let svc_label = if p.service.is_empty() { "unknown".to_string() } else { p.service.clone() };
                            let evidence = format!(
                                "{} {} {}",
                                svc_label, p.product, p.version
                            )
                            .trim()
                            .to_string();
                            findings.push(Finding {
                                id: format!("{run_id}-{host}-{}", p.portid),
                                title: format!("Open port {}/{} ({})", p.portid, p.proto, svc_label),
                                severity: sev.to_string(),
                                target: host,
                                evidence,
                                remediation_key: key.map(|k| k.to_string()),
                                tags: vec!["nmap".into(), "open-port".into()],
                            });
                        }
                    }
                }
                b"host" => {
                    cur_host = None;
                }
                _ => {}
            },
            Ok(Event::Eof) => break,
            Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    findings
}
