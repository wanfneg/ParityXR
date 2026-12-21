#!/usr/bin/env node
// knowledge/search.mjs - query the local FTS5 index.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openIndex, defaultIndexPath, searchDocs, stats } from "./lib.mjs";

const HELP = [
  "Usage: parityxr-search [options] <query>",
  "",
  "Query a ParityXR SQLite FTS5 index.",
  "",
  "Options:",
  "  --index <path>       Index path (default: PARITYXR_INDEX, knowledge/index.sqlite, or the bundled OpenXR starter).",
  "  --namespace <name>   meta, pico, openxr, or android.",
  "  --engine <name>      Exact engine filter.",
  "  --version <value>    Exact version filter.",
  "  --limit <n>          Max results, 1-20 (default: 8).",
  "  --json               Print JSON instead of a text summary.",
  "  --stats              Print corpus counts instead of searching.",
  "  --help, -h           Show this help.",
  "  -V                   Show the ParityXR version.",
].join("\n");

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else { out[key] = next; i += 1; }
  }
  return out;
}

function packageVersion() {
  try {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    return pkg.version || "0.0.0";
  } catch (error) {
    return "0.0.0";
  }
}

const rawArgs = process.argv.slice(2);
if (rawArgs.includes("--help") || rawArgs.includes("-h")) { console.log(HELP); process.exit(0); }
if (rawArgs.includes("-V")) { console.log(packageVersion()); process.exit(0); }

const args = parseArgs(rawArgs);
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const db = openIndex(args.index || defaultIndexPath(serverDir));
if (args.stats || args._.length === 0) {
  console.log(JSON.stringify(stats(db), null, 2));
  db.close();
  process.exit(0);
}
const query = args._.join(" ");
const rows = searchDocs(db, query, { namespace: args.namespace, engine: args.engine, version: args.version, limit: args.limit });
if (args.json) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  console.log("query: " + query);
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    console.log("");
    console.log("[" + (i + 1) + "] " + r.title + "  (" + r.namespace + "/" + r.engine + " " + (r.version || "?") + ")");
    console.log("    " + r.url);
    console.log("    " + r.snippet);
  }
  if (rows.length === 0) console.log("(no results)");
}
db.close();
