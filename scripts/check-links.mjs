#!/usr/bin/env node
// scripts/check-links.mjs - check relative Markdown links without network access.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  "README.md",
  "README.zh-CN.md",
  "AGENTS.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "CODE_OF_CONDUCT.md",
  "CHANGELOG.md",
  "ATTRIBUTION.md",
  "knowledge/README.md",
  "knowledge/catalog/README.md",
];

function walk(dir, out) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "corpus" || name === ".git") continue;
    const full = path.join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else if (name.endsWith(".md")) out.push(path.relative(root, full).replace(/\\/g, "/"));
  }
}
walk(path.join(root, "docs"), files);
walk(path.join(root, "knowledge"), files);
walk(path.join(root, "skills"), files);
walk(path.join(root, "data"), files);

const failures = [];
const checked = new Set();

for (const relative of files) {
  if (checked.has(relative)) continue;
  checked.add(relative);
  const full = path.join(root, relative);
  if (!existsSync(full)) { failures.push(relative + ": file is missing"); continue; }

  const lines = readFileSync(full, "utf8").split(/\r?\n/);
  let fenced = false;
  for (let number = 0; number < lines.length; number += 1) {
    const line = lines[number];
    if (/^\s*```/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;

    const pattern = /\]\(([^)]+)\)/g;
    let match;
    while ((match = pattern.exec(line))) {
      let target = match[1].trim();
      if (!target || target.startsWith("#")) continue;
      if (/^(https?:|mailto:|tel:|data:)/i.test(target)) continue;
      if (target.startsWith("<") && target.endsWith(">")) target = target.slice(1, -1);
      target = target.split(/\s+/)[0];
      target = target.split("#")[0];
      if (!target) continue;

      let decoded = target;
      try { decoded = decodeURIComponent(target); } catch (error) { /* keep raw */ }
      const resolved = decoded.startsWith("/")
        ? path.join(root, decoded)
        : path.resolve(path.dirname(full), decoded);
      if (!existsSync(resolved)) {
        failures.push(relative + ":" + (number + 1) + " -> " + decoded);
      }
    }
  }
}

console.log("Checked " + checked.size + " Markdown files");
if (failures.length) {
  console.error("Missing link targets:");
  for (const failure of failures) console.error("  - " + failure);
  process.exit(1);
}
console.log("RESULT: PASS");
