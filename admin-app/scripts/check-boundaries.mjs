#!/usr/bin/env node
/**
 * Architecture lint (zero dependencies). Fails the build when a rule is broken.
 *
 *  R1  core/                 imports nothing from blocks/, features/, shell/ or app/
 *  R2  features/<a>/         may not import app/ or shell/
 *  R6  blocks/               may import only core/, components/ui and other blocks (never features/shell/app)
 *  R3  features/<a>/         may import another feature only through its public entry (features/<b> or features/<b>/index)
 *  R4  features/registry.ts  is exempt from R3 (it is the list of features)
 *  R5  process.env           is read only in core/config.ts
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const SRC = resolve("src");
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(name)) files.push(p);
  }
})(SRC);

const importRe = /(?:from\s+|import\s*\(\s*)["']((?:@\/|\.{1,2}\/)[^"']+)["']/g;
const toAbs = (from, spec) => (spec.startsWith("@/") ? resolve(SRC, spec.slice(2)) : resolve(join(from, "..", spec)));
const parts = (abs) => relative(SRC, abs).split(sep);
const problems = [];

for (const file of files) {
  const rel = relative(SRC, file).split(sep).join("/");
  const [top, sub] = parts(file);
  const text = readFileSync(file, "utf8");

  if (/process\.env/.test(text) && rel !== "core/config.ts") problems.push(`R5 read env only in core/config.ts: src/${rel}`);

  for (const m of text.matchAll(importRe)) {
    const target = toAbs(file, m[1]);
    const [tTop, tSub, ...tRest] = parts(target);
    const where = `src/${rel} -> ${m[1]}`;
    const intoShell = tTop === "shell";

    if (top === "core" && (tTop === "features" || tTop === "app" || tTop === "blocks" || intoShell)) problems.push(`R1 core must not import ${tTop}: ${where}`);
    if (top === "blocks" && (tTop === "features" || tTop === "app" || intoShell)) problems.push(`R6 blocks must not import ${tTop}: ${where}`);
    if (top === "features") {
      if (tTop === "app" || intoShell) problems.push(`R2 features must not import the shell: ${where}`);
      const isRegistry = rel === "features/registry.ts";
      if (!isRegistry && tTop === "features" && tSub && tSub !== sub && tSub !== "registry") {
        const publicEntry = tRest.length === 0 || (tRest.length === 1 && tRest[0] === "index");
        if (!publicEntry) problems.push(`R3 import another feature only via its index: ${where}`);
      }
    }
  }
}

if (problems.length) {
  console.error(`\nArchitecture check FAILED (${problems.length}):\n${problems.map((p) => "  - " + p).join("\n")}\n`);
  process.exit(1);
}
console.log(`Architecture check passed (${files.length} files).`);
