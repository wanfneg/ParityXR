#!/usr/bin/env node
// knowledge/crawl-openxr-man.mjs - fetch the official generated man-page set (CC BY 4.0).
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const BASE = "https://registry.khronos.org/OpenXR/specs/1.1/man/html/";
const OUT = "knowledge/corpus/openxr/man/html";
const MANIFEST = "knowledge/manifest-openxr-man.jsonl";
const SKIP_MANIFEST = "knowledge/manifest-openxr-gapfill.jsonl";
const VERSION = "1.1";
const CONCURRENCY = 6;

function decode(s) {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
}
function htmlToText(html) {
  let s = String(html || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  const main = /<main[\s\S]*?<\/main>/i.exec(s) || /<body[\s\S]*?<\/body>/i.exec(s);
  if (main) s = main[0];
  s = s.replace(/<\/(p|div|h[1-6]|li|tr|pre|section|table|thead|tbody|title)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
  s = decode(s);
  return s.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
async function fetchText(url) {
  let last;
  for (let i = 0; i < 3; i += 1) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "ParityXR-corpus/0.1 (internal VR documentation index)", accept: "text/html" }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (e) { last = e; await new Promise((r) => setTimeout(r, 300 * (i + 1))); }
  }
  throw last;
}
function frontmatter(fields) {
  const lines = ["---"];
  for (const [k, v] of Object.entries(fields)) lines.push(k + ": " + JSON.stringify(v == null ? "" : String(v)));
  lines.push("---", "");
  return lines.join("\n");
}
function existingPaths() {
  const skip = new Set();
  if (!existsSync(SKIP_MANIFEST)) return skip;
  for (const line of readFileSync(SKIP_MANIFEST, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { const e = JSON.parse(line); if (e.path) skip.add(e.path); } catch { /* ignore */ }
  }
  return skip;
}
async function main() {
  const indexHtml = await fetchText(BASE);
  const links = [...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]);
  const slugs = [...new Set(links.map((h) => decodeURIComponent(path.basename(new URL(h, BASE).pathname))).filter((s) => s.endsWith(".html") && s !== "index.html"))];
  const skip = existingPaths();
  const targets = slugs.filter((s) => !skip.has("man/html/" + s));
  console.log("indexLinks=" + slugs.length + " skip=" + skip.size + " targets=" + targets.length);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(MANIFEST, "");
  const rows = [];
  let done = 0;
  let failed = 0;
  async function worker(list) {
    for (const slug of list) {
      const url = BASE + slug;
      const p = "man/html/" + slug;
      try {
        const raw = await fetchText(url);
        const text = htmlToText(raw);
        if (text.length < 80) throw new Error("short " + text.length);
        const title = (raw.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || slug.replace(/\.html$/, "");
        const fetchedAt = new Date().toISOString();
        const file = path.join(OUT, slug.replace(/\.html$/, ".md"));
        const body = frontmatter({ source: "khronos", url, path: p, title, version: VERSION, updated_at: "", fetched_at: fetchedAt, license: "CC-BY-4.0" }) + text + "\n";
        writeFileSync(file, body);
        rows.push({ id: "openxr:" + p, source: "khronos", namespace: "openxr", engine: "spec", url, path: p, title, version: VERSION, updated_at: "", fetched_at: fetchedAt, chars: text.length, hash: createHash("sha256").update(body).digest("hex"), file: file.replace(/\\/g, "/"), license: "CC-BY-4.0" });
        done += 1;
        if (done % 100 === 0) console.log("progress " + done + "/" + targets.length);
      } catch (e) {
        failed += 1;
        if (failed <= 10) console.warn("fail " + slug + ": " + e.message);
      }
    }
  }
  const chunks = Array.from({ length: CONCURRENCY }, () => []);
  targets.forEach((s, i) => chunks[i % CONCURRENCY].push(s));
  await Promise.all(chunks.map(worker));
  rows.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(MANIFEST, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  console.log("DONE man=" + rows.length + " failed=" + failed + " index=" + slugs.length);
}
main().catch((e) => { console.error("FATAL: " + e.stack); process.exit(1); });
