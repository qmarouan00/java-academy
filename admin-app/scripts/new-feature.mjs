#!/usr/bin/env node
/** Usage: npm run new:feature -- <kebab-id> "<Title>"   e.g.  npm run new:feature -- invoices "Factures" */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [id, ...rest] = process.argv.slice(2);
const title = rest.join(" ").trim() || id;
if (!id || !/^[a-z][a-z0-9-]*$/.test(id)) {
  console.error('Usage: npm run new:feature -- <kebab-id> "<Title>"');
  process.exit(1);
}
const dest = join("src", "features", id);
if (existsSync(dest)) {
  console.error(`src/features/${id} already exists.`);
  process.exit(1);
}

const camel = id.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const pascal = camel[0].toUpperCase() + camel.slice(1);
const fill = (s) => s.replaceAll("__id__", id).replaceAll("__camel__", camel).replaceAll("__Pascal__", pascal).replaceAll("__Title__", title);

mkdirSync(dest, { recursive: true });
const tpl = join("scripts", "templates", "feature");
for (const file of readdirSync(tpl)) writeFileSync(join(dest, fill(file.replace(/\.tpl$/, ""))), fill(readFileSync(join(tpl, file), "utf8")));

const registry = join("src", "features", "registry.ts");
let src = readFileSync(registry, "utf8");
src = src.replace("// @features:imports", `// @features:imports\nimport { ${camel}Feature } from "./${id}";`);
src = src.replace("// @features:list", `// @features:list\n  ${camel}Feature,`);
writeFileSync(registry, src);

console.log(`Created src/features/${id}/ and registered it in src/features/registry.ts.`);
console.log(`Next: build src/features/${id}/screen.tsx. Add  permission: "<name>"  to its index.ts only if a role should not see it.`);
