# Bundled tool binaries

`npm run tools` (which runs automatically before `tauri dev` and `tauri build`)
assembles this folder from `../bundled-tools.json`. Nothing here is committed.

- Prebuilt binaries are downloaded and checksum-verified.
- nikto (Perl) and sqlmap (Python) ship as source; sqlmap and wafw00f run under
  a standalone Python placed in `python/`.
- masscan, sslscan, john and hashcat are compiled from source on your Mac. If a
  compile fails, that tool is skipped and stays installable from Settings.

Each tool's upstream licence is copied into `licenses/`.
