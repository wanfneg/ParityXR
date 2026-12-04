#!/usr/bin/env node
// knowledge/crawl-pico.mjs - crawl PICO developer docs into local Markdown + manifest.
// Source pages are Next.js App Router; the document body is embedded as flight JSON.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const BASE = "https://developer-cn.picoxr.com";
const UA = "ParityXR-corpus/0.1 (internal VR documentation index)";
const SEEDS = [
  { name: "native", url: BASE + "/document/native/", prefix: "/document/native" },
  { name: "unity", url: BASE + "/document/pico-unity-quickstart/", prefix: "/document/pico-unity-" },
  { name: "unreal", url: BASE + "/document/unreal/", prefix: "/document/pico-unreal-" },
  { name: "spatial", url: BASE + "/document/spatial-sdk/", prefix: "/document/spatial-" },
  { name: "pico-cli", url: BASE + "/document/pico-cli/quickstart-common/", prefix: "/document/pico-cli/" },
];
const EXTERNAL = [
  { name: "webspatial", url: "https://webspatial.dev/" },
  { name: "godot-xr", url: "https://docs.godotengine.org/en/stable/tutorials/xr/index.html" },
];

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
      const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (error) {
      lastError = error;
      await sleep(800 * (attempt + 1));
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
    try { chunks.push(JSON.parse(m[1])); } catch (error) { /* skip malformed chunk */ }
  }
  return chunks.join("");
}

function findDoc(payload) {
  const markers = [];
  let idx = payload.indexOf('"content":{"children"');
  while (idx !== -1 && markers.length < 10) {
    markers.push(idx);
    idx = payload.indexOf('"content":{"children"', idx + 1);
  }
  let best = null;
  for (const marker of markers) {
    const starts = [];
    for (const key of ['{"modified"', '{"_id"', '{"app_id"']) {
      const p = payload.lastIndexOf(key, marker);
      if (p !== -1 && p > marker - 8000) starts.push(p);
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
      } catch (error) { /* not the doc object */ }
    }
  }
  return best;
}

function extractLinks(html) {
  const links = new Set();
  for (const m of html.matchAll(/\/document\/[a-zA-Z0-9_%./-]+/g)) {
    let p = m[0];
    if (p.includes("%5B") || p.endsWith(".js")) continue;
    p = p.replace(/[.,;:]+$/, "");
    links.add(p);
  }
  return links;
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
      } catch (error) { /* keep plain text */ }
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

function frontmatter(fields) {
  const lines = ["---"];
  for (const [key, value] of Object.entries(fields)) {
    lines.push(key + ": " + JSON.stringify(value === undefined || value === null ? "" : String(value)));
  }
  lines.push("---", "");
  return lines.join("\n");
}

function saveDoc(seed, url, doc, text, outDir, manifest) {
  const file = path.join(outDir, seed.name, slugFor(url) + ".md");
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
    id: "pico:" + (doc.path || slugFor(url)),
    source: "pico",
    namespace: "pico",
    engine: seed.name,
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
  appendFileSync(manifest, JSON.stringify(entry) + "\n");
  return { file: file, entry: entry };
}

async function crawlSeed(seed, limit, outDir, manifest) {
  const queue = [seed.url];
  const seen = new Set();
  let count = 0;
  while (queue.length && count < limit) {
    const url = queue.shift();
    const key = url.replace(/\/+$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      const html = await fetchText(url);
      const payload = extractPayload(html);
      const doc = findDoc(payload);
      if (!doc) { console.warn("  skip (no doc object): " + url); continue; }
      const text = cleanText(extractText(doc));
      if (text.length < 80) { console.warn("  skip (short text): " + url); continue; }
      const saved = saveDoc(seed, url, doc, text, outDir, manifest);
      count += 1;
      console.log("  [" + count + "/" + limit + "] " + doc.title + " -> " + saved.entry.file + " (" + text.length + " chars, " + (doc.business_version_name || "?") + ")");
      const links = [...extractLinks(html)].filter((link) => link.indexOf(seed.prefix) === 0);
      for (const link of links) {
        const abs = new URL(link, BASE).href.replace(/\/+$/, "");
        if (!seen.has(abs) && queue.length + count < limit * 3) queue.push(abs);
      }
      await sleep(400);
    } catch (error) {
      console.warn("  fail: " + url + " (" + error.message + ")");
    }
  }
  return count;
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s{2,}/g, " ");
}

async function crawlExternal(seed, outDir, manifest) {
  const html = await fetchText(seed.url);
  const titleMatch = /<title[^>]*>([^<]*)<\/title>/i.exec(html);
  const title = titleMatch ? titleMatch[1].trim() : seed.name;
  const text = cleanText(stripHtml(html));
  if (text.length < 80) { console.warn("  skip (short text): " + seed.url); return 0; }
  const file = path.join(outDir, "external", seed.name + ".md");
  mkdirSync(path.dirname(file), { recursive: true });
  const fetchedAt = new Date().toISOString();
  const body = frontmatter({ source: seed.name, url: seed.url, path: "/", title: title, version: "", updated_at: "", fetched_at: fetchedAt }) + text + "\n";
  writeFileSync(file, body);
  appendFileSync(manifest, JSON.stringify({
    id: seed.name + ":" + seed.url,
    source: seed.name,
    namespace: seed.name === "webspatial" ? "pico" : "openxr",
    engine: seed.name,
    url: seed.url,
    path: "/",
    title: title,
    version: "",
    updated_at: "",
    fetched_at: fetchedAt,
    chars: text.length,
    hash: createHash("sha256").update(body).digest("hex"),
    file: path.relative(process.cwd(), file).replace(/\\/g, "/"),
  }) + "\n");
  console.log("  [external] " + title + " -> " + path.relative(process.cwd(), file) + " (" + text.length + " chars)");
  return 1;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const limit = Number(args.limit || 7);
  const only = args.paths ? String(args.paths).split(",").map((s) => s.trim()).filter(Boolean) : null;
  const outDir = path.resolve(args.out || "knowledge/corpus");
  const manifest = path.resolve(args.manifest || "knowledge/manifest.jsonl");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(manifest, "");
  const summary = {};
  for (const seed of SEEDS) {
    if (only && only.indexOf(seed.name) === -1) continue;
    console.log("== " + seed.name + " ==");
    summary[seed.name] = await crawlSeed(seed, limit, outDir, manifest);
  }
  if (args.external !== "false" && (!only || only.indexOf("external") !== -1)) {
    console.log("== external ==");
    summary.external = 0;
    for (const seed of EXTERNAL) {
      try { summary.external += await crawlExternal(seed, outDir, manifest); }
      catch (error) { console.warn("  fail: " + seed.url + " (" + error.message + ")"); }
    }
  }
  const total = Object.values(summary).reduce((a, b) => a + b, 0);
  console.log("DONE " + JSON.stringify(summary) + " total=" + total);
}

main().catch((error) => { console.error("FATAL: " + error.stack); process.exit(1); });
