// Remove ANSI SGR color/escape codes so tool output (nuclei, etc.) renders clean.
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;
export function stripAnsi(s: string): string {
  return s.replace(ANSI, "");
}
