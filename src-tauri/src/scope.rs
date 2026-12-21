//! Backend copy of the scope allowlist. This is the authoritative gate:
//! start_scan refuses to spawn anything whose target is not matched here,
//! regardless of what the UI believes.

fn ip_to_int(ip: &str) -> Option<u32> {
    let parts: Vec<&str> = ip.split('.').collect();
    if parts.len() != 4 {
        return None;
    }
    let mut n: u32 = 0;
    for p in parts {
        let v: u32 = p.parse().ok()?;
        if v > 255 {
            return None;
        }
        n = (n << 8) | v;
    }
    Some(n)
}

fn match_cidr(ip: &str, cidr: &str) -> bool {
    let mut it = cidr.splitn(2, '/');
    let net = it.next().unwrap_or("");
    let bits: u32 = match it.next().and_then(|b| b.parse().ok()) {
        Some(b) if b <= 32 => b,
        _ => return false,
    };
    let (ip_n, net_n) = match (ip_to_int(ip), ip_to_int(net)) {
        (Some(a), Some(b)) => (a, b),
        _ => return false,
    };
    if bits == 0 {
        return true;
    }
    let mask: u32 = 0xffff_ffffu32 << (32 - bits);
    (ip_n & mask) == (net_n & mask)
}

fn match_host(host: &str, pattern: &str) -> bool {
    let h = host.trim_end_matches('.').to_lowercase();
    let p = pattern.trim_end_matches('.').to_lowercase();
    if let Some(bare) = p.strip_prefix("*.") {
        return h == bare || h.ends_with(&format!(".{bare}"));
    }
    h == p
}

pub fn normalize_target(raw: &str) -> String {
    let mut t = raw.trim().to_string();
    if let Some(idx) = t.find("://") {
        t = t[idx + 3..].to_string();
    }
    t = t.split('/').next().unwrap_or("").to_string();
    if let Some(at) = t.rfind('@') {
        t = t[at + 1..].to_string();
    }
    if !t.contains(']') {
        t = t.split(':').next().unwrap_or("").to_string();
    }
    t
}

pub fn in_scope(raw_target: &str, scope: &[String]) -> bool {
    let target = normalize_target(raw_target);
    if target.is_empty() || scope.is_empty() {
        return false;
    }
    let is_ip = ip_to_int(&target).is_some();
    for entry in scope {
        let v = entry.trim();
        if v.contains('/') {
            if is_ip && match_cidr(&target, v) {
                return true;
            }
        } else if match_host(&target, v) || v == target {
            return true;
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cidr_match() {
        assert!(in_scope("192.168.86.42", &["192.168.86.0/24".to_string()]));
        assert!(!in_scope("192.168.87.1", &["192.168.86.0/24".to_string()]));
    }
    #[test]
    fn wildcard_and_exact() {
        assert!(in_scope("api.example.com", &["*.example.com".to_string()]));
        assert!(in_scope("host.example.com", &["host.example.com".to_string()]));
    }
    #[test]
    fn empty_scope_blocks() {
        assert!(!in_scope("10.0.0.1", &[]));
    }
    #[test]
    fn normalize_strips_scheme_and_port() {
        assert_eq!(normalize_target("https://app.example.com:8443/x"), "app.example.com");
    }
}

#[cfg(test)]
mod tests2 {
    use super::*;
    #[test]
    fn slash_zero_matches_all() {
        assert!(in_scope("8.8.8.8", &["0.0.0.0/0".to_string()]));
    }
    #[test]
    fn slash_32_is_exact() {
        assert!(in_scope("10.0.0.5", &["10.0.0.5/32".to_string()]));
        assert!(!in_scope("10.0.0.6", &["10.0.0.5/32".to_string()]));
    }
    #[test]
    fn hostname_not_matched_by_cidr() {
        assert!(!in_scope("example.com", &["10.0.0.0/8".to_string()]));
    }
    #[test]
    fn strips_userinfo() {
        assert_eq!(normalize_target("ftp://u:p@host.example.com/x"), "host.example.com");
    }
}
