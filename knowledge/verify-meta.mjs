#!/usr/bin/env node
// knowledge/verify-meta.mjs - validate subagent-produced Meta manifests (read-only).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const FILES = [
  "knowledge/manifest-meta-unity.jsonl",
  "knowledge/manifest-meta-unreal.jsonl",
  "knowledge/manifest-meta-native.jsonl",
  "knowledge/manifest-meta-webxr.jsonl",
  "knowledge/manifest-meta-android.jsonl",
];
const required = ["id", "source", "namespace", "engine", "url", "title", "file", "hash"];
const seenUrls = new Map();
const summary = { files: {}, total: 0, errors: [], duplicates: [], byEngine: {} };
for (const manifest of FILES) {
  if (!existsSync(manifest)) { summary.files[manifest] = "missing"; continue; }
  const rows = readFileSync(manifest, "utf8").split(/\r?\n/).filter(Boolean);
  let ok = 0;
  let bad = 0;
  for (const line of rows) {
    let entry;
    try { entry = JSON.parse(line); } catch (error) { bad += 1; summary.errors.push(manifest + ": invalid JSON"); continue; }
    for (const key of required) {
      if (entry[key] === undefined || entry[key] === null || entry[key] === "") {
        bad += 1;
        summary.errors.push(manifest + ": missing " + key + " for " + (entry.url || "?"));
        break;
      }
    }
    if (!entry.file || !entry.file.startsWith("knowledge/corpus/")) {
      bad += 1;
      summary.errors.push(manifest + ": bad file path " + entry.file);
      continue;
    }
    if (!existsSync(entry.file)) {
      bad += 1;
      summary.errors.push(manifest + ": file missing " + entry.file);
      continue;
    }
    const body = readFileSync(entry.file);
    const hash = createHash("sha256").update(body).digest("hex");
    if (entry.hash && entry.hash !== hash) {
      bad += 1;
      summary.errors.push(manifest + ": hash mismatch " + entry.file);
      continue;
    }
    const key = entry.url.replace(/\/+$/, "");
    if (seenUrls.has(key)) summary.duplicates.push({ url: key, first: seenUrls.get(key), second: manifest });
    else seenUrls.set(key, manifest);
    summary.byEngine[entry.engine] = (summary.byEngine[entry.engine] || 0) + 1;
    ok += 1;
  }
  summary.files[manifest] = { rows: rows.length, ok, bad };
  summary.total += ok;
}
console.log(JSON.stringify(summary, null, 2));
