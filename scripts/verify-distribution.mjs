#!/usr/bin/env node
// scripts/verify-distribution.mjs - assert that the npm tarball contains no corpus.
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const forbidden = [
  /^knowledge\/corpus\//,
  /^knowledge\/manifest.*\.jsonl$/,
  /^knowledge\/index\.sqlite/,
  /^knowledge\/index\.json$/,
  /^test\/fixtures\/index\.sqlite/,
  /^test\/fixtures\/index\.json$/,
  /^\.env$/,
  /^\.env\.(?!example$)/,
  /^\.commandcode\//,
];
const required = [
  "LICENSE",
  "NOTICE",
  "ATTRIBUTION.md",
  "README.md",
  "README.zh-CN.md",
  "server.json",
  "knowledge/mcp-server.mjs",
  "knowledge/http-server.mjs",
  "knowledge/tool-registry.mjs",
  "knowledge/vr-playbook.mjs",
  "knowledge/official-tooling.mjs",
  "knowledge/prompts.mjs",
  "knowledge/build-index.mjs",
  "scripts/import-visionos.mjs",
  "knowledge/catalog/links.jsonl",
  "data/openxr-starter.sqlite",
  "data/openxr-starter.json",
  "data/vr-playbook.json",
  "data/official-tooling.json",
  "data/official-guides.json",
  "data/official-workflows.json",
  "data/README.md",
  "assets/banner-light.svg",
  "assets/banner-dark.svg",
  "assets/architecture-light.svg",
  "assets/architecture-dark.svg",
];

function run(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    shell: Boolean(options.shell),
  });
}

const npmExecPath = process.env.npm_execpath;
const pack = npmExecPath
  ? spawnSync(process.execPath, [npmExecPath, "pack", "--dry-run", "--json"], { cwd: root, encoding: "utf8" })
  : run("npm", ["pack", "--dry-run", "--json"], { shell: process.platform === "win32" });
if (pack.status !== 0) {
  failures.push("npm pack --dry-run failed: " + String(pack.stderr || pack.stdout).trim());
} else {
  let parsed;
  try { parsed = JSON.parse(pack.stdout); } catch (error) {
    failures.push("could not parse npm pack output: " + error.message);
  }
  const entries = Array.isArray(parsed) ? parsed : Object.values(parsed || {});
  const packed = entries[0];
  const files = (packed?.files || []).map((entry) => (typeof entry === "string" ? entry : entry.path));
  console.log("npm package files: " + files.length);
  for (const file of files) {
    if (forbidden.some((pattern) => pattern.test(file))) failures.push("forbidden package file: " + file);
  }
  for (const file of required) {
    if (!files.includes(file)) failures.push("required package file missing: " + file);
  }
}

if (existsSync(path.join(root, ".git"))) {
  const tracked = run("git", ["ls-files"]);
  if (tracked.status !== 0) {
    failures.push("git ls-files failed: " + String(tracked.stderr || tracked.stdout).trim());
  } else {
    for (const file of tracked.stdout.split(/\r?\n/).filter(Boolean)) {
      if (forbidden.some((pattern) => pattern.test(file))) failures.push("forbidden tracked file: " + file);
    }
  }
}

if (failures.length) {
  console.error("FAILED:");
  for (const failure of failures) console.error("  - " + failure);
  process.exit(1);
}
console.log("RESULT: PASS");
