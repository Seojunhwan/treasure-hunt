// Puts each sentence of a long dialog line on its own line. Never breaks inside quotes ('…' “…” "…" 「…」).
export function sentenceLines(text, minLength = 28) {
  if (text.length < minLength) return text;
  let out = '', depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if ('“「'.includes(c)) depth++;
    else if ('”」'.includes(c)) depth = Math.max(0, depth - 1);
    else if (c === "'" || c === '"') depth = depth > 0 && text[i - 1] !== ' ' ? depth - 1 : depth + 1;
    if (c === ' ' && depth === 0 && /[.!?…)]['"”」]?$/.test(out)) out += '\n';
    else out += c;
  }
  return out;
}
