#!/usr/bin/env node
// scripts/import-visionos.mjs - import a local visionOS-Reference directory into a ParityXR manifest.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const HELP = [
  "Usage: node scripts/import-visionos.mjs --source <visionOS-Reference> [options]",
  "",
  "Convert a local visionOS-Reference library (Apple HIG/SwiftUI/visionOS/stepinto.vision",
  "plus summaries) into a ParityXR JSONL manifest and a local Markdown corpus.",
  "",
  "The reference corpus is NOT redistributed. Keep the generated corpus local and",
  "respect the original Apple/stepinto.vision terms.",
  "",
  "Options:",
  "  --source <dir>     Directory containing catalog.json and the reference folders.",
  "  --manifest <path>  Output JSONL manifest (default: knowledge/manifest-visionos.jsonl).",
  "  --corpus <dir>     Output normalized Markdown corpus (default: knowledge/corpus/visionos).",
  "  --help, -h         Show this help.",
].join("\n");

const cwd = process.cwd();

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else { out[key] = next; i += 1; }
  }
  return out;
}

function slug(value) {
  return String(value).replace(/\.(txt|md)$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
}

function inside(rootDir, file) {
  const resolved = path.resolve(file);
  const relative = path.relative(rootDir, resolved);
  return relative && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function humanUrl(url) {
  if (!url) return "";
  return String(url)
    .replace(/^https:\/\/developer\.apple\.com\/tutorials\/data\/design\/human-interface-guidelines\/(.+)\.json$/i, "https://developer.apple.com/design/human-interface-guidelines/$1")
    .replace(/^https:\/\/developer\.apple\.com\/tutorials\/data\/documentation\/(.+)\.json$/i, "https://developer.apple.com/documentation/$1");
}

function header(text) {
  const lines = String(text).replace(/\r\n/g, "\n").split("\n");
  let title = "";
  let source = "";
  let bodyStart = 0;
  if (lines[0]?.startsWith("TITLE:")) { title = lines[0].slice(6).trim(); bodyStart = 1; }
  if (lines[bodyStart]?.startsWith("SOURCE:")) { source = lines[bodyStart].slice(7).trim(); bodyStart += 1; }
  return { title, source, body: lines.slice(bodyStart).join("\n").trim() };
}

function readCatalog(sourceDir) {
  const catalogPath = path.join(sourceDir, "catalog.json");
  if (!existsSync(catalogPath)) throw new Error("catalog.json not found in " + sourceDir);
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
  if (!Array.isArray(catalog)) throw new Error("catalog.json must be an array");
  return catalog;
}

function summaryEntries(sourceDir, catalog) {
  const seen = new Set(catalog.map((entry) => entry.file));
  const dir = path.join(sourceDir, "summaries");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => "summaries/" + name)
    .filter((file) => !seen.has(file))
    .map((file) => ({ file, folder: "summaries", title: "", source: "", category: "Derived guide", summary: "", tags: ["visionos", "summary"] }));
}

function normalizeEngine(folder) {
  if (folder === "swiftui") return "swiftui";
  if (folder === "apple-hig") return "hig";
  if (folder === "visionos") return "visionos";
  if (folder === "stepinto-vision") return "stepinto-vision";
  return "visionos";
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.h) { console.log(HELP); return; }
  if (!args.source || args.source === true) throw new Error("--source <visionOS-Reference> is required\n\n" + HELP);
  const sourceDir = path.resolve(String(args.source));
  if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) throw new Error("Source directory not found: " + sourceDir);

  const catalog = readCatalog(sourceDir);
  const entries = catalog.concat(summaryEntries(sourceDir, catalog));
  const manifestPath = path.resolve(String(args.manifest || "knowledge/manifest-visionos.jsonl"));
  const corpusDir = path.resolve(String(args.corpus || "knowledge/corpus/visionos"));
  mkdirSync(path.dirname(manifestPath), { recursive: true });
  mkdirSync(corpusDir, { recursive: true });

  const seen = new Set();
  const lines = [];
  let imported = 0;
  let skipped = 0;
  for (const entry of entries) {
    if (!entry || !entry.file) { skipped += 1; continue; }
    const sourceFile = path.resolve(sourceDir, entry.file);
    if (!inside(sourceDir, sourceFile) || !existsSync(sourceFile) || !statSync(sourceFile).isFile()) {
      skipped += 1;
      continue;
    }
    const raw = readFileSync(sourceFile, "utf8");
    const parsed = header(raw);
    const title = parsed.title || entry.title || path.basename(entry.file, path.extname(entry.file));
    const sourceUrl = humanUrl(parsed.source || entry.source || "");
    const body = parsed.body || raw;
    const folder = entry.folder || entry.file.split("/")[0] || "visionos";
    const fileStem = path.basename(entry.file, path.extname(entry.file));
    let id = "visionos:" + entry.file.replace(/\\/g, "/").replace(/\.(txt|md)$/i, "");
    if (seen.has(id)) id += "-" + slug(fileStem);
    seen.add(id);

    const relative = entry.file.replace(/\\/g, "/");
    const destination = path.join(corpusDir, relative).replace(/\.(txt|md)$/i, ".md");
    mkdirSync(path.dirname(destination), { recursive: true });
    const metadata = [
      "# " + title,
      "",
      "- Source: " + (sourceUrl || "local summary"),
      "- Collection: " + folder,
      "- Category: " + (entry.category || "visionOS"),
      "- Tags: " + ((entry.tags || ["visionos"]).join(", ")),
    ];
    if (entry.summary) metadata.push("- Summary: " + entry.summary);
    const normalized = metadata.join("\n") + "\n\n" + body.trim() + "\n";
    writeFileSync(destination, normalized, "utf8");

    const file = path.relative(cwd, destination).replace(/\\/g, "/");
    const hash = createHash("sha256").update(body).digest("hex");
    lines.push(JSON.stringify({
      id,
      source: "visionos-reference",
      namespace: "visionos",
      engine: normalizeEngine(folder),
      url: sourceUrl,
      path: relative,
      title,
      version: "",
      updated_at: "",
      fetched_at: new Date().toISOString(),
      chars: body.length,
      hash,
      file,
    }));
    imported += 1;
  }

  writeFileSync(manifestPath, lines.join("\n") + (lines.length ? "\n" : ""), "utf8");
  console.log("visionOS import: " + imported + " documents" + (skipped ? ", " + skipped + " skipped" : ""));
  console.log("manifest: " + path.relative(cwd, manifestPath));
  console.log("corpus:   " + path.relative(cwd, corpusDir));
  console.log("next:     node knowledge/build-index.mjs --manifest knowledge/manifest-visionos.jsonl --out knowledge/visionos-index.sqlite --summary knowledge/visionos-index.json");
}

main();
