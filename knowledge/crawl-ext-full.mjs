#!/usr/bin/env node
// knowledge/crawl-ext-full.mjs - store full official XR_EXT_render_model source.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const RAW = "https://raw.githubusercontent.com/KhronosGroup/OpenXR-Docs/main/specification/sources/chapters/extensions/ext/ext_render_model.adoc";
const HTML = RAW;
const OUT = "knowledge/corpus/openxr/gapfill";
const MANIFEST = "knowledge/manifest-openxr-ext-full.jsonl";
const VERSION = "1.1.65";
const TITLE = "XR_EXT_render_model (full source)";

function frontmatter(fields) {
  const lines = ["---"];
  for (const [k, v] of Object.entries(fields)) lines.push(k + ": " + JSON.stringify(v == null ? "" : String(v)));
  lines.push("---", "");
  return lines.join("\n");
}
async function fetchText(url) {
  let last;
  for (let i = 0; i < 3; i += 1) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "ParityXR-corpus/0.1", accept: "text/plain" }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (e) { last = e; await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
  }
  throw last;
}
async function main() {
  const raw = await fetchText(RAW);
  if (raw.length < 50000) throw new Error("source still short: " + raw.length);
  if (!raw.includes("xrCreateRenderModelEXT")) throw new Error("missing EXT function marker");
  const fetchedAt = new Date().toISOString();
  mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, "ext_render_model-full.md");
  const doc = frontmatter({ source: "khronos", url: HTML, path: "gapfill/extensions/ext/ext_render_model.adoc", title: TITLE, version: VERSION, updated_at: "", fetched_at: fetchedAt }) + raw + "\n";
  writeFileSync(file, doc);
  writeFileSync(MANIFEST, JSON.stringify({ id: "openxr:gapfill/extensions/ext/ext_render_model.adoc", source: "khronos", namespace: "openxr", engine: "spec", url: HTML, path: "gapfill/extensions/ext/ext_render_model.adoc", title: TITLE, version: VERSION, updated_at: "", fetched_at: fetchedAt, chars: raw.length, hash: createHash("sha256").update(doc).digest("hex"), file: file.replace(/\\/g, "/") }) + "\n");
  console.log("DONE ext full chars=" + raw.length + " flink=" + (raw.match(/flink:/g) || []).length);
}
main().catch((e) => { console.error("FATAL: " + e.stack); process.exit(1); });
