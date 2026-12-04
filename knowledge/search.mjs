#!/usr/bin/env node
// knowledge/search.mjs - query the local FTS5 index.
import { openIndex, searchDocs, fetchDoc, stats } from "./lib.mjs";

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

const args = parseArgs(process.argv.slice(2));
const db = openIndex(args.index);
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
