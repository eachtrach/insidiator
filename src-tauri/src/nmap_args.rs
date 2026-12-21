//! Backend copy of the nmap flag check (src/core/nmapFlags.ts). Both read
//! nmap-flags.json and are tested against nmap-cases.json.

use serde::Deserialize;

#[derive(Deserialize)]
struct Flags {
    plain: Vec<String>,
    value: Vec<String>,
}

fn all_of(s: &str, allowed: &str) -> bool {
    !s.is_empty() && s.chars().all(|c| allowed.contains(c))
}

/// Short options that carry their value or repeat: -vv, -sSV, -T4, -p80, -PS22.
fn is_compact(arg: &str) -> bool {
    let Some(rest) = arg.strip_prefix('-') else { return false };
    if all_of(rest, "v") || all_of(rest, "d") {
        return true;
    }
    let mut chars = rest.chars();
    let first = chars.next();
    let tail = chars.as_str();
    match first {
        Some('s') => all_of(tail, "STUAWMNFXVCLOYZn"),
        Some('T') => tail.len() == 1 && all_of(tail, "012345"),
        Some('p') => !tail.is_empty(),
        Some('P') => {
            let ports = tail.trim_start_matches(|c: char| c.is_ascii_digit() || c == ',' || c == '-');
            let kind = tail.chars().next();
            // One letter, then only ports.
            kind.is_some_and(|k| "SAUYO".contains(k))
                && !ports.is_empty()
                && tail[1..].chars().all(|c| c.is_ascii_digit() || c == ',' || c == '-')
        }
        _ => false,
    }
}

/// NSE scripts that reach hosts other than the target.
fn bad_script(value: &str) -> bool {
    value.split(',').any(|s| {
        let l = s.to_ascii_lowercase();
        !(!s.is_empty() && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-'))
            || ["all", "external", "broadcast", "targets-"].iter().any(|p| l.starts_with(p))
    })
}

/// True when nmap would scan `target` and nothing else.
pub fn only_scans(args: &[String], target: &str) -> bool {
    let flags: Flags = serde_json::from_str(include_str!("../../src/core/nmap-flags.json"))
        .expect("nmap-flags.json is checked by tests");
    let mut targets = 0;
    let mut it = args.iter();
    while let Some(arg) = it.next() {
        if !arg.starts_with('-') {
            if arg != target {
                return false;
            }
            targets += 1;
            continue;
        }
        if flags.plain.contains(arg) || is_compact(arg) {
            continue;
        }
        let (name, inline) = match arg.split_once('=') {
            Some((n, v)) if arg.starts_with("--") => (n, Some(v)),
            _ => (arg.as_str(), None),
        };
        if !flags.value.iter().any(|f| f == name) {
            return false;
        }
        let value = match inline.or_else(|| it.next().map(String::as_str)) {
            Some(v) if !v.is_empty() && !v.starts_with('-') => v,
            _ => return false,
        };
        if name == "--script" && bad_script(value) {
            return false;
        }
    }
    targets == 1
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Deserialize)]
    struct Case {
        extra: String,
        ok: bool,
    }

    /// The same cases run against the UI check in nmapFlags.test.ts.
    #[test]
    fn matches_the_ui_check() {
        let cases: Vec<Case> =
            serde_json::from_str(include_str!("../../src/core/nmap-cases.json")).unwrap();
        for c in cases {
            let mut args: Vec<String> = ["-sV", "-T4", "-Pn"].map(String::from).to_vec();
            args.extend(c.extra.split_whitespace().map(String::from));
            args.push("10.0.0.5".into());
            assert_eq!(only_scans(&args, "10.0.0.5"), c.ok, "{:?}", c.extra);
        }
    }

    #[test]
    fn needs_exactly_the_checked_target() {
        let a = |s: &str| s.split_whitespace().map(String::from).collect::<Vec<_>>();
        assert!(only_scans(&a("-p- -sV -sC -T4 -Pn 10.0.0.0/24"), "10.0.0.0/24"));
        assert!(only_scans(&a("-sn 10.0.0.0/24"), "10.0.0.0/24"));
        assert!(!only_scans(&a("-F 8.8.8.8"), "10.0.0.5"));
        assert!(!only_scans(&a("-F"), "10.0.0.5"));
    }
}
