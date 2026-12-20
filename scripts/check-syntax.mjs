#!/usr/bin/env node
// scripts/check-syntax.mjs - dependency-free syntax and metadata checks.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function walk(dir, out) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const full = path.join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else if (name.endsWith(".mjs")) out.push(full);
  }
}

function parseJson(relative) {
  const full = path.join(root, relative);
  try {
    return JSON.parse(readFileSync(full, "utf8"));
  } catch (error) {
    failures.push(relative + ": " + error.message);
    return null;
  }
}

const files = [];
for (const dir of ["knowledge", "scripts", "test"]) walk(path.join(root, dir), files);
files.sort();
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failures.push(path.relative(root, file) + ": " + String(result.stderr || result.stdout).trim());
  }
}
console.log("Checked " + files.length + " JavaScript modules");

const pkg = parseJson("package.json");
const server = parseJson("server.json");
parseJson("fold.config.json");
parseJson("fold.knowledge.json");
parseJson("data/openxr-starter.json");

if (pkg) {
  if (pkg.name !== "parityxr") failures.push("package.json: name should be parityxr");
  if (pkg.license !== "Apache-2.0") failures.push("package.json: license should be Apache-2.0");
  if (pkg.private === true) failures.push("package.json: private must not be true for a publishable package");
  if (!pkg.publishConfig || pkg.publishConfig.access !== "public") failures.push("package.json: publishConfig.access should be public");
  if (!pkg.engines || !String(pkg.engines.node).includes("22.13")) failures.push("package.json: engines.node should require >=22.13");
  if (!pkg.bin || !pkg.bin.parityxr) failures.push("package.json: missing parityxr bin");
  for (const [name, target] of Object.entries(pkg.bin || {})) {
    if (!existsSync(path.join(root, target))) failures.push("package.json: bin " + name + " points to missing " + target);
  }
  if (server && pkg.version !== server.version) failures.push("package.json and server.json versions differ");
  if (server && server.packages?.[0]?.identifier !== pkg.name) failures.push("server.json: npm identifier should match package name");
}

for (const required of [
  "LICENSE",
  "NOTICE",
  "ATTRIBUTION.md",
  "README.md",
  "README.zh-CN.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "CHANGELOG.md",
  "server.json",
]) {
  if (!existsSync(path.join(root, required))) failures.push("missing required file: " + required);
}

const fixtureManifest = path.join(root, "test", "fixtures", "manifest.jsonl");
if (existsSync(fixtureManifest)) {
  const lines = readFileSync(fixtureManifest, "utf8").split(/\r?\n/).filter(Boolean);
  for (const [index, line] of lines.entries()) {
    try { JSON.parse(line); } catch (error) { failures.push("test/fixtures/manifest.jsonl:" + (index + 1) + ": " + error.message); }
  }
}

if (failures.length) {
  console.error("FAILED:");
  for (const failure of failures) console.error("  - " + failure);
  process.exit(1);
}
console.log("RESULT: PASS");
