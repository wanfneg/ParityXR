#!/usr/bin/env node
// knowledge/crawl-android.mjs - fetch official Android platform docs for Q17/Q18.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const LANG = "en-US,en;q=0.9";
const OUT = "knowledge/corpus/android";
const MANIFEST = "knowledge/manifest-android.jsonl";
const SOURCES = [
  { slug: "page-sizes", title: "Support 16 KB page sizes", url: "https://developer.android.com/guide/practices/page-sizes?hl=en", path: "guide/practices/page-sizes" },
  { slug: "bt-permissions", title: "Bluetooth permissions", url: "https://developer.android.com/develop/connectivity/bluetooth/bt-permissions?hl=en", path: "develop/connectivity/bluetooth/bt-permissions" },
  { slug: "location-permissions", title: "Request location permissions", url: "https://developer.android.com/training/location/permissions?hl=en", path: "training/location/permissions" },
  { slug: "notification-permission", title: "Notification runtime permission", url: "https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en", path: "develop/ui/views/notifications/notification-permission" },
];

function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
}
function htmlToText(html) {
  let s = String(html || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  const main = /<article[\s\S]*?<\/article>/i.exec(s) || /<main[\s\S]*?<\/main>/i.exec(s);
  if (main) s = main[0];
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
      const res = await fetch(url, { headers: { "user-agent": UA, "accept-language": LANG, accept: "text/html" }, signal: AbortSignal.timeout(30000) });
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
    if (text.length < 500) { console.warn("skip short " + src.slug + " " + text.length); continue; }
    const fetchedAt = new Date().toISOString();
    const file = path.join(OUT, src.slug + ".md");
    const body = frontmatter({ source: "android", url: src.url, path: src.path, title: src.title, version: "", updated_at: "", fetched_at: fetchedAt }) + text + "\n";
    writeFileSync(file, body);
    appendFileSync(MANIFEST, JSON.stringify({ id: "android:" + src.path, source: "android", namespace: "android", engine: "android", url: src.url, path: src.path, title: src.title, version: "", updated_at: "", fetched_at: fetchedAt, chars: text.length, hash: createHash("sha256").update(body).digest("hex"), file: file.replace(/\\/g, "/") }) + "\n");
    count += 1;
    console.log("  " + src.slug + " -> " + text.length + " chars");
  }
  console.log("DONE android=" + count);
}
main().catch((e) => { console.error("FATAL: " + e.stack); process.exit(1); });
