import flags from "./nmap-flags.json";

// The "Extra flags" box must not be able to add targets the scope check never
// saw, so only options known to leave the target list alone are accepted. The
// backend applies the same list (src-tauri/src/nmap_args.rs).

const PLAIN = new Set(flags.plain);
const VALUE = new Set(flags.value);

/** NSE scripts that reach hosts other than the target. */
function badScript(value: string): boolean {
  return value.split(",").some((s) =>
    !/^[a-z0-9-]+$/i.test(s) || /^(all|external|broadcast|targets-)/i.test(s));
}

/** Returns why these flags can't be used, or null when they are fine. */
export function checkNmapFlags(args: string[]): string | null {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith("-"))
      return `"${arg}" would be scanned as another target. Put targets in the Target field.`;
    if (PLAIN.has(arg) || /^-(v+|d+|s[STUAWMNFXVCLOYZn]+|T[0-5]|p[^-].*|p-.*|P[SAUYO][\d,-]*)$/.test(arg)) continue;

    const eq = arg.startsWith("--") ? arg.indexOf("=") : -1;
    const name = eq > -1 ? arg.slice(0, eq) : arg;
    if (!VALUE.has(name)) return `${name} isn't allowed here, because it could reach hosts outside your scope or isn't recognized.`;
    const value = eq > -1 ? arg.slice(eq + 1) : args[++i];
    if (!value || value.startsWith("-")) return `${name} needs a value.`;
    if (name === "--script" && badScript(value))
      return `--script ${value} isn't allowed here. Use script names or categories that only touch the target.`;
  }
  return null;
}
