#!/usr/bin/env node
// knowledge/build-index.mjs - build a SQLite FTS5 index from manifest*.jsonl.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const HELP = [
  "Usage: node knowledge/build-index.mjs [options]",
  "",
  "Build a SQLite FTS5 index from one or more manifest JSONL files.",
  "",
  "Options:",
  "  --manifest <path>   Manifest file to read. Repeat or comma-separate for multiple.",
  "                      Default: all knowledge/manifest*.jsonl files.",
  "  --out <path>        Output database. Default: knowledge/index.sqlite.",
  "  --summary <path>    Output summary JSON. Default: knowledge/index.json.",
  "  --tokenizer <name>  FTS5 tokenizer: trigram (default) or unicode61.",
  "  --help, -h          Show this help.",
  "  --version, -V       Show the ParityXR version.",
].join("\n");

function packageVersion() {
  try {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    return pkg.version || "0.0.0";
  } catch (error) {
    return "0.0.0";
  }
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

function stripFrontmatter(text) {
  if (!text.startsWith("---")) return text;
  const end = text.indexOf("\n---", 3);
  if (end === -1) return text;
  return text.slice(end + 4).replace(/^\s+/, "");
}

function defaultManifests() {
  const dir = "knowledge";
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /^manifest.*\.jsonl$/.test(name))
    .map((name) => path.join(dir, name));
}

function resolveManifests(args) {
  if (args.manifest === true) throw new Error("--manifest requires a path");
  if (!args.manifest) return defaultManifests();
  return String(args.manifest)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => path.resolve(item));
}

function relative(file) {
  return path.relative(process.cwd(), file).replace(/\\/g, "/");
}

function main() {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.includes("--help") || rawArgs.includes("-h")) { console.log(HELP); return; }
  if (rawArgs.includes("--version") || rawArgs.includes("-V")) { console.log(packageVersion()); return; }
  const args = parseArgs(rawArgs);

  const manifestPaths = resolveManifests(args);
  if (!manifestPaths.length) {
    throw new Error("No manifests found. Pass --manifest <path> or create knowledge/manifest*.jsonl first.");
  }
  for (const manifest of manifestPaths) {
    if (!existsSync(manifest)) throw new Error("Manifest not found: " + manifest);
  }

  const dbPath = path.resolve(args.out || "knowledge/index.sqlite");
  const summaryPath = path.resolve(args.summary || "knowledge/index.json");
  const requestedTokenizer = args.tokenizer ? String(args.tokenizer) : "trigram";
  if (!["trigram", "unicode61"].includes(requestedTokenizer)) {
    throw new Error("Unsupported tokenizer: " + requestedTokenizer);
  }
  mkdirSync(path.dirname(dbPath), { recursive: true });
  mkdirSync(path.dirname(summaryPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA busy_timeout=10000");
  db.exec("PRAGMA journal_mode=WAL");
  db.exec("DROP TABLE IF EXISTS docs_fts");
  db.exec("DROP TABLE IF EXISTS docs");
  db.exec("PRAGMA synchronous=NORMAL");
  db.exec("CREATE TABLE docs (id TEXT PRIMARY KEY, source TEXT, namespace TEXT, engine TEXT, url TEXT, path TEXT, title TEXT, version TEXT, updated_at TEXT, fetched_at TEXT, chars INTEGER, hash TEXT, file TEXT, body TEXT)");
  let tokenizer = requestedTokenizer;
  if (requestedTokenizer === "trigram") {
    try {
      db.exec("CREATE VIRTUAL TABLE docs_fts USING fts5(id UNINDEXED, title, body, tokenize='trigram')");
    } catch (error) {
      tokenizer = "unicode61";
      db.exec("CREATE VIRTUAL TABLE docs_fts USING fts5(id UNINDEXED, title, body, tokenize='unicode61')");
    }
  } else {
    db.exec("CREATE VIRTUAL TABLE docs_fts USING fts5(id UNINDEXED, title, body, tokenize='unicode61')");
  }
  db.exec("CREATE INDEX idx_docs_namespace ON docs(namespace)");
  db.exec("CREATE INDEX idx_docs_engine ON docs(engine)");

  const entries = new Map();
  const readErrors = [];
  for (const manifest of manifestPaths) {
    const lines = readFileSync(manifest, "utf8").split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const entry = JSON.parse(line);
        if (entry && entry.id && entry.file) entries.set(entry.id, entry);
      } catch (error) { readErrors.push(relative(manifest) + ": " + error.message); }
    }
  }

  const insertDoc = db.prepare("INSERT OR REPLACE INTO docs (id, source, namespace, engine, url, path, title, version, updated_at, fetched_at, chars, hash, file, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  const insertFts = db.prepare("INSERT INTO docs_fts (id, title, body) VALUES (?, ?, ?)");
  const missing = [];
  let inserted = 0;
  db.exec("BEGIN");
  for (const entry of entries.values()) {
    const file = path.resolve(process.cwd(), entry.file);
    if (!existsSync(file)) { missing.push(entry.file); continue; }
    const body = stripFrontmatter(readFileSync(file, "utf8"));
    insertDoc.run(entry.id, entry.source || "", entry.namespace || "", entry.engine || "", entry.url || "", entry.path || "", entry.title || "", entry.version || "", entry.updated_at || "", entry.fetched_at || "", body.length, entry.hash || "", entry.file, body);
    insertFts.run(entry.id, entry.title || "", body);
    inserted += 1;
  }
  db.exec("COMMIT");

  const total = db.prepare("SELECT COUNT(*) AS n FROM docs").get().n;
  const byNamespace = db.prepare("SELECT namespace, COUNT(*) AS n FROM docs GROUP BY namespace ORDER BY n DESC").all();
  const byEngine = db.prepare("SELECT engine, COUNT(*) AS n FROM docs GROUP BY engine ORDER BY n DESC").all();
  const summary = {
    builtAt: new Date().toISOString(),
    db: relative(dbPath),
    tokenizer,
    manifests: manifestPaths.map(relative),
    inserted,
    total,
    byNamespace,
    byEngine,
    missing,
    readErrors,
  };
  writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + "\n");
  db.close();
  console.log(JSON.stringify(summary, null, 2));
}

try {
  main();
} catch (error) {
  console.error("build-index: " + (error.message || error));
  process.exitCode = 1;
}
