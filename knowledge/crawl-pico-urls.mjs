#!/usr/bin/env node
// knowledge/crawl-pico-urls.mjs - crawl an enumerated PICO URL list and merge manifests.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const BASE = "https://developer-cn.picoxr.com";
const UA = "ParityXR-corpus/0.1 (internal VR documentation index)";
const URLS_FILE = process.argv.includes("--urls") ? process.argv[process.argv.indexOf("--urls") + 1] : ".run/pico-enumerated.json";
const MANIFEST = "knowledge/manifest.jsonl";
const OUT = "knowledge/corpus";

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function fetchText(url) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (error) {
      lastError = error;
      await sleep(700 * (attempt + 1));
    }
  }
  throw lastError;
}

function scanObject(text, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const c = text[i];
    if (inString) {
      if (escaped) { escaped = false; continue; }
      if (c === "\\") { escaped = true; continue; }
      if (c === '"') inString = false;
      continue;
    }
    if (c === '"') { inString = true; continue; }
    if (c === "{") depth += 1;
    else if (c === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function extractPayload(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  const chunks = [];
  let m;
  while ((m = re.exec(html))) {
    try { chunks.push(JSON.parse(m[1])); } catch (error) { /* skip */ }
  }
  return chunks.join("");
}

function findDoc(payload) {
  const markers = [];
  let idx = payload.indexOf('"content":{"children"');
  while (idx !== -1 && markers.length < 12) {
    markers.push(idx);
    idx = payload.indexOf('"content":{"children"', idx + 1);
  }
  let best = null;
  for (const marker of markers) {
    const starts = [];
    for (const key of ['{"modified"', '{"_id"', '{"app_id"']) {
      const p = payload.lastIndexOf(key, marker);
      if (p !== -1 && p > marker - 9000) starts.push(p);
    }
    if (starts.length === 0) starts.push(payload.lastIndexOf("{", marker));
    for (const start of starts) {
      if (start < 0) continue;
      const raw = scanObject(payload, start);
      if (!raw) continue;
      try {
        const doc = JSON.parse(raw);
        if (doc && doc.title && doc.content && doc.content.children) {
          if (!best || (doc.word_count || 0) > (best.word_count || 0)) best = doc;
        }
      } catch (error) { /* not doc */ }
    }
  }
  return best;
}

function zoneToText(ops) {
  let out = "";
  for (const op of ops) {
    if (!op || typeof op.insert !== "string") continue;
    let text = op.insert;
    const attrs = op.attributes || {};
    if (attrs.hyperlink) {
      try {
        const link = JSON.parse(attrs.hyperlink);
        if (link && link.href) text = "[" + text + "](" + link.href + ")";
      } catch (error) { /* plain */ }
    }
    if (attrs.bold && text.trim()) text = "**" + text + "**";
    if (attrs.list && (out === "" || out.endsWith("\n"))) text = "- " + text;
    out += text;
  }
  return out;
}

function extractText(doc) {
  const blocks = [];
  function walk(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { for (const item of node) walk(item); return; }
    const t = node.props && node.props.value && node.props.value.t;
    if (t && typeof t === "object") {
      const keys = Object.keys(t);
      const ordered = keys.filter((k) => k === "0").concat(keys.filter((k) => k !== "0"));
      for (const key of ordered) {
        const zone = t[key];
        if (zone && Array.isArray(zone.ops)) blocks.push(zoneToText(zone.ops));
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (t && key === "props") continue;
      if (value && typeof value === "object") walk(value);
    }
  }
  walk(doc.content);
  return blocks.filter(Boolean).join("\n\n");
}

function cleanText(text) {
  return String(text || "")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\*{3,}/g, "**")
    .replace(/^\s*\*+\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function slugFor(url) {
  const u = new URL(url);
  let p = u.pathname.replace(/^\/document\//, "").replace(/^\/+|\/+$/g, "");
  p = p.replace(/[^a-zA-Z0-9_./-]/g, "_");
  return p || "index";
}

function engineFor(url) {
  if (url.includes("/document/native/")) return "native";
  if (url.includes("/document/spatial-")) return "spatial";
  if (url.includes("/document/pico-unity-")) return "unity";
  if (url.includes("/document/unreal/")) return "unreal";
  if (url.includes("/document/pico-unreal-")) return "unreal";
  if (url.includes("/document/pico-cli/")) return "pico-cli";
  return "portal";
}

function frontmatter(fields) {
  const lines = ["---"];
  for (const [key, value] of Object.entries(fields)) {
    lines.push(key + ": " + JSON.stringify(value === undefined || value === null ? "" : String(value)));
  }
  lines.push("---", "");
  return lines.join("\n");
}

function loadExisting() {
  try {
    return readFileSync(MANIFEST, "utf8").split(/\r?\n/).filter(Boolean).map(JSON.parse);
  } catch (error) { return []; }
}

function idFor(entry) {
  return "pico:" + entry.engine + ":" + (entry.path || slugFor(entry.url));
}

async function main() {
  const groups = JSON.parse(readFileSync(URLS_FILE, "utf8"));
  const urls = new Set();
  for (const group of groups) for (const url of group.urls) urls.add(url);
  const existing = loadExisting();
  const external = existing.filter((e) => e.source !== "pico");
  const byId = new Map();
  for (const entry of existing.filter((e) => e.source === "pico")) byId.set(idFor(entry), entry);
  let saved = 0;
  let failed = 0;
  let index = 0;
  for (const url of urls) {
    index += 1;
    const engine = engineFor(url);
    try {
      const html = await fetchText(url);
      const payload = extractPayload(html);
      const doc = findDoc(payload);
      if (!doc) { failed += 1; console.warn("[" + index + "/" + urls.size + "] skip no-doc " + url); continue; }
      const text = cleanText(extractText(doc));
      if (text.length < 80) { failed += 1; console.warn("[" + index + "/" + urls.size + "] skip short " + url); continue; }
      const file = path.join(OUT, engine, slugFor(url) + ".md");
      mkdirSync(path.dirname(file), { recursive: true });
      const fetchedAt = new Date().toISOString();
      const version = doc.business_version_name || "";
      const body = frontmatter({
        source: "pico",
        url: url,
        path: doc.path || "",
        title: doc.title || "",
        version: version,
        updated_at: doc.updated_at || "",
        fetched_at: fetchedAt,
      }) + text + "\n";
      writeFileSync(file, body);
      const entry = {
        id: idFor({ engine, path: doc.path || "", url }),
        source: "pico",
        namespace: "pico",
        engine: engine,
        url: url,
        path: doc.path || "",
        title: doc.title || "",
        version: version,
        updated_at: doc.updated_at || "",
        fetched_at: fetchedAt,
        word_count: doc.word_count || 0,
        chars: text.length,
        hash: createHash("sha256").update(body).digest("hex"),
        file: path.relative(process.cwd(), file).replace(/\\/g, "/"),
      };
      byId.set(entry.id, entry);
      saved += 1;
      console.log("[" + index + "/" + urls.size + "] " + entry.title + " -> " + entry.file + " (" + text.length + " chars)");
      await sleep(250);
    } catch (error) {
      failed += 1;
      console.warn("[" + index + "/" + urls.size + "] fail " + url + " (" + error.message + ")");
    }
  }
  const merged = [...external, ...byId.values()];
  writeFileSync(MANIFEST, merged.map((e) => JSON.stringify(e)).join("\n") + "\n");
  const picoCount = merged.filter((e) => e.source === "pico").length;
  console.log("DONE urls=" + urls.size + " saved=" + saved + " failed=" + failed + " pico=" + picoCount + " external=" + external.length);
}

main().catch((error) => { console.error("FATAL: " + error.stack); process.exit(1); });
