#!/usr/bin/env node
// knowledge/crawl-gapfill.mjs - fetch missing official OpenXR man pages for Q6/Q7.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const UA = "ParityXR-corpus/0.1 (internal VR documentation index)";
const VERSION = "1.1.65";
const OUT = "knowledge/corpus/openxr/man";
const MANIFEST = "knowledge/manifest-openxr-gapfill.jsonl";
const SOURCES = [
  { slug: "xr-render-model-flag-bits-fb", title: "XrRenderModelFlagBitsFB", url: "https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrRenderModelFlagBitsFB.html", path: "man/html/XrRenderModelFlagBitsFB.html" },
  { slug: "xr-fb-render-model", title: "XR_FB_render_model", url: "https://registry.khronos.org/OpenXR/specs/1.1/man/html/XR_FB_render_model.html", path: "man/html/XR_FB_render_model.html" },
  { slug: "xr-ext-render-model", title: "XR_EXT_render_model", url: "https://registry.khronos.org/OpenXR/specs/1.1/man/html/XR_EXT_render_model.html", path: "man/html/XR_EXT_render_model.html" },
];

function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
function htmlToText(html) {
  let s = String(html || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  s = s.replace(/<\/(p|div|h[1-6]|li|tr|pre|section|article|table|thead|tbody|ul|ol)>/gi, "\n");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<[^>]+>/g, " ");
  s = decode(s);
  s = s.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n");
  return s.replace(/\n{3,}/g, "\n\n").trim();
}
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
      const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (e) { last = e; await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
  }
  throw last;
}
async function main() {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(MANIFEST, "");
  let count = 0;
  for (const src of SOURCES) {
    const raw = await fetchText(src.url);
    const text = htmlToText(raw);
    if (text.length < 200) { console.warn("skip short " + src.slug + " " + text.length); continue; }
    const fetchedAt = new Date().toISOString();
    const file = path.join(OUT, src.slug + ".md");
    const body = frontmatter({ source: "khronos", url: src.url, path: src.path, title: src.title, version: VERSION, updated_at: "", fetched_at: fetchedAt }) + text + "\n";
    writeFileSync(file, body);
    appendFileSync(MANIFEST, JSON.stringify({ id: "openxr:" + src.path, source: "khronos", namespace: "openxr", engine: "spec", url: src.url, path: src.path, title: src.title, version: VERSION, updated_at: "", fetched_at: fetchedAt, chars: text.length, hash: createHash("sha256").update(body).digest("hex"), file: file.replace(/\\/g, "/") }) + "\n");
    count += 1;
    console.log("  " + src.slug + " -> " + text.length + " chars");
  }
  console.log("DONE gapfill=" + count);
}
main().catch((e) => { console.error("FATAL: " + e.stack); process.exit(1); });
