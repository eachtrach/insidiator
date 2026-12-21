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
