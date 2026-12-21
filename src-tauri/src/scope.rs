//! Backend copy of the scope allowlist: start_scan refuses to spawn anything
//! whose target is not matched here. Mirrors src/core/scope.ts; both are tested
//! against src/core/scope-cases.json so they can't drift apart.

fn ip_to_int(ip: &str) -> Option<u32> {
    let parts: Vec<&str> = ip.split('.').collect();
    if parts.len() != 4 {
        return None;
    }
    let mut n: u32 = 0;
    for p in parts {
        // Digits only, no leading zeros: some tools read "010" as octal 8.
        let digits = !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit());
        if !digits || (p.len() > 1 && p.starts_with('0')) {
            return None;
        }
        let v: u8 = p.parse().ok()?;
        n = (n << 8) | u32::from(v);
    }
    Some(n)
}

struct Cidr {
    net: u32,
    bits: u32,
}

/// Parse "a.b.c.d" (as /32) or "a.b.c.d/n".
fn parse_cidr(s: &str) -> Option<Cidr> {
    let (ip, bits) = match s.split_once('/') {
        Some((ip, b)) => {
            if b.is_empty() || b.len() > 2 || !b.bytes().all(|c| c.is_ascii_digit()) {
                return None;
            }
            (ip, b.parse().ok()?)
        }
        None => (s, 32),
    };
    if bits > 32 {
        return None;
    }
    Some(Cidr { net: ip_to_int(ip)?, bits })
}

impl Cidr {
    /// True only when every address in `inner` is also in `self`.
    fn contains(&self, inner: &Cidr) -> bool {
        if self.bits > inner.bits {
            return false;
        }
        if self.bits == 0 {
            return true;
        }
        let mask = u32::MAX << (32 - self.bits);
        (self.net & mask) == (inner.net & mask)
    }
}

fn match_host(host: &str, pattern: &str) -> bool {
    let h = host.trim_end_matches('.').to_lowercase();
    let p = pattern.trim_end_matches('.').to_lowercase();
    if let Some(bare) = p.strip_prefix("*.") {
        return h == bare || h.ends_with(&format!(".{bare}"));
    }
    h == p
}

/// Split off a leading "scheme://", if there is one.
fn strip_scheme(t: &str) -> (&str, bool) {
    if let Some((scheme, rest)) = t.split_once("://") {
        let mut c = scheme.chars();
        let ok = c.next().is_some_and(|f| f.is_ascii_alphabetic())
            && c.all(|x| x.is_ascii_alphanumeric() || "+.-".contains(x));
        if ok {
            return (rest, true);
        }
    }
    (t, false)
}

pub fn normalize_target(raw: &str) -> String {
    let (rest, _) = strip_scheme(raw.trim());
    // The host ends at the first / ? or #. Cut there BEFORE looking for '@', or
    // "http://evil.com?@good.com" would be checked as good.com.
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    let host = authority.rsplit('@').next().unwrap_or("");
    if host.contains(']') {
        return host.to_string();
    }
    host.split(':').next().unwrap_or("").to_string()
}

/// Reject shapes a tool could read differently than this check does.
fn well_formed(raw: &str) -> bool {
    if raw.starts_with('-') || raw.contains(|c: char| c.is_whitespace() || c == '\\' || c == ',') {
        return false;
    }
    let (rest, had_scheme) = strip_scheme(raw);
    if !had_scheme {
        if let Some((_, suffix)) = rest.split_once('/') {
            // A trailing /number is a CIDR suffix, and nmap accepts one on a
            // hostname too, so only a valid IP range may carry it.
            if !suffix.is_empty() && suffix.bytes().all(|b| b.is_ascii_digit()) {
                return parse_cidr(rest).is_some();
            }
        }
    }
    let host = normalize_target(raw);
    let valid = if let Some(v6) = host.strip_prefix('[') {
        let (addr, port) = v6.split_once(']').unwrap_or(("", "x"));
        !addr.is_empty()
            && addr.bytes().all(|b| b.is_ascii_hexdigit() || b == b':' || b == b'.')
            && port.strip_prefix(':').unwrap_or(port).bytes().all(|b| b.is_ascii_digit())
    } else {
        host.bytes().all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
    };
    if !valid {
        return false;
    }
    let numeric = host.bytes().all(|b| b.is_ascii_digit() || b == b'.');
    !host.is_empty() && (!numeric || ip_to_int(&host).is_some())
}

pub fn in_scope(raw_target: &str, scope: &[String]) -> bool {
    let raw = raw_target.trim();
    if !well_formed(raw) {
        return false;
    }
    let host = normalize_target(raw);
    // A range must fit entirely inside a scope entry, not just start in one.
    let range = parse_cidr(raw).or_else(|| parse_cidr(&host));
    scope.iter().map(|e| e.trim()).any(|v| match &range {
        Some(r) => parse_cidr(v).is_some_and(|entry| entry.contains(r)),
        None => !v.contains('/') && match_host(&host, v),
    })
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

#[cfg(test)]
mod shared_cases {
    use super::*;

    #[derive(serde::Deserialize)]
    struct Case {
        target: String,
        scope: Vec<String>,
        allowed: bool,
    }

    /// The same cases run against the UI check in scope-cases.test.ts.
    #[test]
    fn match_the_ui_check() {
        let cases: Vec<Case> =
            serde_json::from_str(include_str!("../../src/core/scope-cases.json")).unwrap();
        for c in cases {
            assert_eq!(in_scope(&c.target, &c.scope), c.allowed, "{} in {:?}", c.target, c.scope);
        }
    }
}
