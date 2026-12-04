#!/usr/bin/env node
// knowledge/crawl-openxr.mjs - fetch Khronos OpenXR spec sources (AsciiDoc) into local Markdown.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const RAW = "https://raw.githubusercontent.com/KhronosGroup/OpenXR-Docs/main/specification/sources/";
const BLOB = "https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/";
const VERSION_URL = "https://raw.githubusercontent.com/KhronosGroup/OpenXR-Docs/main/specification/current_version.ini";
const UA = "ParityXR-corpus/0.1 (internal VR documentation index)";
const FILES = [
  "chapters/fundamentals.adoc",
  "chapters/api_initialization.adoc",
  "chapters/instance.adoc",
  "chapters/rendering.adoc",
  "chapters/input.adoc",
  "chapters/session.adoc",
  "chapters/spaces.adoc",
  "chapters/extensions/khr/khr_android_surface_swapchain.adoc",
  "chapters/extensions/khr/khr_android_create_instance.adoc",
  "chapters/extensions/fb/fb_composition_layer_image_layout.adoc",
  "chapters/extensions/fb/fb_render_model.adoc",
  "chapters/extensions/bd/bd_controller_interaction.adoc",
  "chapters/extensions/meta/meta_touch_controller_plus.adoc",
];

function fileList() {
  try {
    const inv = JSON.parse(readFileSync("knowledge/openxr-inventory.json", "utf8"));
    if (Array.isArray(inv.paths) && inv.paths.length) return inv.paths;
  } catch (error) { /* fall back to selected list */ }
  return FILES;
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else { out[key] = next; i += 1; }
  }
  return out;
}

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function fetchText(url) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/plain" }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (error) {
      lastError = error;
      await sleep(800 * (attempt + 1));
    }
  }
  throw lastError;
}

function adocToText(raw) {
  let text = String(raw || "").replace(/\r/g, "");
  text = text.replace(/^\/\/.*$/gm, "");
  text = text.replace(/^:[^:]+:.*$/gm, "");
  text = text.replace(/^include::.*$/gm, "");
  text = text.replace(/^ifdef::.*$/gm, "");
  text = text.replace(/^ifndef::.*$/gm, "");
  text = text.replace(/^endif::.*$/gm, "");
  text = text.replace(/^\[.*\]$/gm, "");
  text = text.replace(/^image::.*$/gm, "");
  text = text.replace(/^= (.+)$/gm, "# $1");
  text = text.replace(/^== (.+)$/gm, "## $1");
  text = text.replace(/^=== (.+)$/gm, "### $1");
  text = text.replace(/<<([^>,]+)(?:,([^>]+))?>>/g, function (m, a, b) { return b || a; });
  text = text.replace(/xref:([^\[]+)\[([^\]]*)\]/g, function (m, a, b) { return b || a; });
  text = text.replace(/link:([^\[]+)\[([^\]]*)\]/g, function (m, a, b) { return b || a; });
  text = text.replace(/pass:\[([^\]]*)\]/g, "$1");
  text = text.replace(/\{[^{}\n]+\}/g, "");
  text = text.replace(/[ \t]+\n/g, "\n");
  text = text.replace(/\n{3,}/g, "\n\n");
  return text.trim();
}

function titleOf(raw, fallback) {
  const m = /^=\s+(.+)$/m.exec(String(raw || ""));
  return m ? m[1].trim() : fallback;
}

function frontmatter(fields) {
  const lines = ["---"];
  for (const [key, value] of Object.entries(fields)) {
    lines.push(key + ": " + JSON.stringify(value === undefined || value === null ? "" : String(value)));
  }
  lines.push("---", "");
  return lines.join("\n");
}

async function specVersion() {
  try {
    const ini = await fetchText(VERSION_URL);
    const major = /^MAJOR=(\d+)/m.exec(ini);
    const minor = /^MINOR=(\d+)/m.exec(ini);
    const patch = /^PATCH=(\d+)/m.exec(ini);
    if (major && minor && patch) return major[1] + "." + minor[1] + "." + patch[1];
  } catch (error) { /* fall back below */ }
  return "1.1.x";
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const allFiles = fileList();
  const limit = args.limit ? Number(args.limit) : allFiles.length;
  const outDir = path.resolve(args.out || "knowledge/corpus/openxr");
  const manifest = path.resolve(args.manifest || "knowledge/manifest-openxr.jsonl");
  const version = await specVersion();
  mkdirSync(outDir, { recursive: true });
  writeFileSync(manifest, "");
  const files = allFiles.slice(0, limit);
  let count = 0;
  for (const file of files) {
    const url = RAW + file;
    try {
      const raw = await fetchText(url);
      const text = adocToText(raw);
      if (text.length < 200) { console.warn("  skip (short): " + file); continue; }
      const title = titleOf(raw, path.basename(file, ".adoc"));
      const rel = file.replace(/^chapters\//, "").replace(/\.adoc$/, ".md");
      const target = path.join(outDir, rel);
      mkdirSync(path.dirname(target), { recursive: true });
      const fetchedAt = new Date().toISOString();
      const body = frontmatter({
        source: "khronos",
        url: BLOB + file,
        path: file,
        title: title,
        version: version,
        updated_at: "",
        fetched_at: fetchedAt,
      }) + text + "\n";
      writeFileSync(target, body);
      appendFileSync(manifest, JSON.stringify({
        id: "openxr:" + file,
        source: "khronos",
        namespace: "openxr",
        engine: "spec",
        url: BLOB + file,
        path: file,
        title: title,
        version: version,
        updated_at: "",
        fetched_at: fetchedAt,
        chars: text.length,
        hash: createHash("sha256").update(body).digest("hex"),
        file: path.relative(process.cwd(), target).replace(/\\/g, "/"),
      }) + "\n");
      count += 1;
      console.log("  [" + count + "/" + files.length + "] " + title + " -> " + path.relative(process.cwd(), target) + " (" + text.length + " chars, " + version + ")");
      await sleep(300);
    } catch (error) {
      console.warn("  fail: " + file + " (" + error.message + ")");
    }
  }
  console.log("DONE openxr=" + count + " version=" + version);
}

main().catch((error) => { console.error("FATAL: " + error.stack); process.exit(1); });
