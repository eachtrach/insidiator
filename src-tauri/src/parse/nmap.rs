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

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parses_open_telnet() {
        let xml = r#"<nmaprun><host><address addr="10.0.0.5" addrtype="ipv4"/><ports><port protocol="tcp" portid="23"><state state="open"/><service name="telnet" product="Linux telnetd"/></port></ports></host></nmaprun>"#;
        let f = parse(xml, "r1");
        assert_eq!(f.len(), 1);
        assert_eq!(f[0].severity, "high");
        assert_eq!(f[0].remediation_key.as_deref(), Some("telnet-open"));
        assert_eq!(f[0].target, "10.0.0.5");
    }
    #[test]
    fn ignores_closed_ports() {
        let xml = r#"<nmaprun><host><address addr="10.0.0.5" addrtype="ipv4"/><ports><port protocol="tcp" portid="80"><state state="closed"/><service name="http"/></port></ports></host></nmaprun>"#;
        assert!(parse(xml, "r1").is_empty());
    }
}

#[cfg(test)]
mod tests2 {
    use super::*;
    fn one(port: &str, svc: &str) -> Vec<Finding> {
        let xml = format!(
            r#"<nmaprun><host><address addr="10.0.0.9" addrtype="ipv4"/><ports><port protocol="tcp" portid="{port}"><state state="open"/><service name="{svc}"/></port></ports></host></nmaprun>"#
        );
        parse(&xml, "r")
    }
    #[test]
    fn classifies_known_ports() {
        assert_eq!(one("445", "microsoft-ds")[0].severity, "crit");
        assert_eq!(one("445", "microsoft-ds")[0].remediation_key.as_deref(), Some("smb-v1"));
        assert_eq!(one("3389", "ms-wbt-server")[0].severity, "high");
        assert_eq!(one("80", "http")[0].remediation_key.as_deref(), Some("http-plain"));
        assert_eq!(one("3306", "mysql")[0].remediation_key.as_deref(), Some("db-exposed"));
        assert_eq!(one("21", "ftp")[0].remediation_key.as_deref(), Some("ftp-anon"));
    }
    #[test]
    fn generic_port_is_info_without_key() {
        let f = one("8080", "http-proxy");
        assert_eq!(f[0].severity, "info");
        assert!(f[0].remediation_key.is_none());
    }
    #[test]
    fn telnet_by_service_name_on_odd_port() {
        let f = one("2323", "telnet");
        assert_eq!(f[0].severity, "high");
        assert_eq!(f[0].remediation_key.as_deref(), Some("telnet-open"));
    }
    #[test]
    fn multi_host_multi_port() {
        let xml = r#"<nmaprun>
          <host><address addr="10.0.0.1" addrtype="ipv4"/><ports>
            <port protocol="tcp" portid="22"><state state="open"/><service name="ssh"/></port>
            <port protocol="tcp" portid="23"><state state="open"/><service name="telnet"/></port>
          </ports></host>
          <host><address addr="10.0.0.2" addrtype="ipv4"/><ports>
            <port protocol="tcp" portid="80"><state state="open"/><service name="http"/></port>
          </ports></host></nmaprun>"#;
        let f = parse(xml, "r");
        assert_eq!(f.len(), 3);
        assert_eq!(f.iter().filter(|x| x.target == "10.0.0.1").count(), 2);
    }
}
