import { useState } from "react";
import { Icon } from "./Icon";

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <code className="cmd" title="Copy command"
      onClick={() => { navigator.clipboard?.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>
      {code}<span className="cmd-copy">{copied ? "copied" : <Icon name="copy" size={11} />}</span>
    </code>
  );
}

function renderStep(text: string) {
  return text.split(/(`[^`]+`)/g).map((p, i) =>
    p.startsWith("`") && p.endsWith("`")
      ? <CopyCode key={i} code={p.slice(1, -1)} />
      : <span key={i}>{p}</span>);
}

export function CommandSteps({ steps }: { steps: string[] }) {
  if (steps.length === 0) return null;
  return <ul className="cmd-steps">{steps.map((s, i) => <li key={i}>{renderStep(s)}</li>)}</ul>;
}
