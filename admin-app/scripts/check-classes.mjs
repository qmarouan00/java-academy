#!/usr/bin/env node
/**
 * Class-name check (ADR 0003): markup carries meaningful class names only.
 * Fails when a .tsx file puts raw Tailwind utilities in className="...", cn(...), cva(...) or column `className:`.
 * Allowed in markup: semantic classes (panel__title, ui-button--size-sm…) and Tailwind relation markers
 * (group, group/name, peer, peer/name) that child selectors need.
 * Fix: move the utilities into the component's co-located .css file with @apply and use a named class.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = "src";
const files = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith(".tsx")) files.push(p); } })(SRC);

const MARKER = /^(group|peer)(\/[\w-]+)?$/;
const UTILITY = /[:[\]]|^-?(flex$|flex-|grid$|grid-|inline$|inline-(flex|block|grid)$|block$|hidden$|contents|table-cell|p[xytrblse]?-|m[xytrblse]?-|gap-|space-[xy]|text-|bg-|w-|h-|size-|min-|max-|rounded|border|ring|shadow|items-|justify-|self-|place-|content-|col-(span|start|end)|row-(span|start|end)|auto-(rows|cols)|absolute$|relative$|fixed$|sticky$|inset-|top-|left-|right-|bottom-|z-|overflow|whitespace|break-|truncate|leading-|tracking-|font-|italic|uppercase|lowercase|opacity-|animate-|transition|duration-|ease-|delay-|fill-|stroke-|line-clamp|select-|cursor-|pointer-events|outline|underline|decoration-|tabular-nums|sr-only|shrink|grow|basis-|order-|aspect-|object-|list-|origin-|scale-|rotate-|translate-|backdrop-|blur|visible|invisible|isolate|@container|@[\w]+\/)/;

const problems = [];
for (const f of files) {
  const text = readFileSync(f, "utf8");
  const spans = [];
  for (const m of text.matchAll(/className=\{?"([^"]*)"/g)) spans.push(m[1]);
  for (const m of text.matchAll(/className:\s*"([^"]*)"/g)) spans.push(m[1]);
  // cn(...) / cva(...): read the whole balanced argument list (class strings contain parentheses, e.g. calc()).
  for (const call of text.matchAll(/\b(?:cn|cva)\(/g)) {
    let depth = 0, i = call.index + call[0].length - 1, inStr = false;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === '"' && text[i - 1] !== "\\") inStr = !inStr;
      if (inStr) continue;
      if (c === "(") depth++;
      else if (c === ")" && --depth === 0) break;
    }
    const args = text.slice(call.index, i);
    // skip comparison operands like  variant === "inset"
    for (const s of args.matchAll(/(===|!==)?\s*"([^"]*)"/g)) if (!s[1]) spans.push(s[2]);
  }
  for (const s of spans) {
    const bad = s.split(/\s+/).filter((t) => t && !MARKER.test(t) && UTILITY.test(t));
    if (bad.length) problems.push(`${relative(".", f)}: ${bad.slice(0, 6).join(" ")}${bad.length > 6 ? " …" : ""}`);
  }
}
if (problems.length) {
  console.error(`\nClass check FAILED: raw Tailwind utilities in markup (${problems.length}). Move them to the co-located .css:\n` + [...new Set(problems)].map((p) => "  - " + p).join("\n") + "\n");
  process.exit(1);
}
console.log(`Class check passed (${files.length} files): markup uses meaningful class names only.`);
