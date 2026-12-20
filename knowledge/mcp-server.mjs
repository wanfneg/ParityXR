#!/usr/bin/env node
// knowledge/mcp-server.mjs - stdio MCP server for the local VR corpus.
import readline from "node:readline";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openIndex, defaultIndexPath, searchDocs, fetchDoc, stats } from "./lib.mjs";

const HELP = [
  "Usage: parityxr [options]",
  "",
  "Start the ParityXR MCP server over stdio.",
  "",
  "Options:",
  "  --index <path>    SQLite index to open (default: knowledge/index.sqlite or the bundled OpenXR starter).",
  "  --help, -h        Show this help.",
  "  --version, -V     Show the ParityXR version.",
  "",
  "Environment:",
  "  PARITYXR_INDEX    Index path when --index is not provided.",
  "",
  "The repository does not bundle an index. Build one with:",
  "  node knowledge/build-index.mjs --manifest <manifest.jsonl> --out <index.sqlite>",
].join("\n");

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
if (rawArgs.includes("--version") || rawArgs.includes("-V")) { console.log(packageVersion()); process.exit(0); }

const SERVER_NAME = "parityxr";
const SERVER_VERSION = packageVersion();
const SUPPORTED_PROTOCOLS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
function resolveIndexPath() {
  const eq = process.argv.find((a) => a.startsWith("--index="));
  if (eq) return path.resolve(eq.slice("--index=".length));
  const at = process.argv.indexOf("--index");
  if (at >= 0 && process.argv[at + 1]) return path.resolve(process.argv[at + 1]);
  if (process.env.PARITYXR_INDEX) return path.resolve(process.env.PARITYXR_INDEX);
  return defaultIndexPath(path.dirname(fileURLToPath(import.meta.url)));
}
const INDEX = resolveIndexPath();
let db;
try { db = openIndex(INDEX); }
catch (error) { console.error("parityxr: " + error.message); process.exit(1); }

const searchSchema = {
  type: "object",
  properties: {
    query: { type: "string", description: "Natural-language or API query." },
    engine: { type: "string", description: "Optional engine filter: native, unity, unreal, spatial, pico-cli, spec." },
    version: { type: "string", description: "Optional exact documentation version filter." },
    limit: { type: "integer", minimum: 1, maximum: 20, description: "Max results (default 8)." },
  },
  required: ["query"],
};

const tools = [
  {
    name: "docs_search",
    description: "Search the local VR documentation corpus (Meta + PICO + OpenXR + Android). Returns title, namespace, version, URL and a snippet. Call docs_fetch for the full page; cite the returned URL/version.",
    inputSchema: {
      type: "object",
      properties: Object.assign({ namespace: { type: "string", enum: ["meta", "pico", "openxr", "android"] } }, searchSchema.properties),
      required: ["query"],
    },
  },
  {
    name: "meta_docs_search",
    description: "Search only Meta Horizon OS documentation. Cite the returned URL/version.",
    inputSchema: searchSchema,
  },
  {
    name: "pico_docs_search",
    description: "Search only PICO developer docs (PICO Spatial / Unity / Unreal / Native / pico-cli). Cite the returned URL/version.",
    inputSchema: searchSchema,
  },
  {
    name: "openxr_docs_search",
    description: "Search only Khronos OpenXR specification sources. Cite the returned source URL and spec version.",
    inputSchema: searchSchema,
  },
  {
    name: "docs_fetch",
    description: "Fetch the full local text of a document by id, path, or URL. Use after search when an API behavior question needs exact wording.",
    inputSchema: {
      type: "object",
      properties: { key: { type: "string", description: "Document id, source path, or URL returned by search." } },
      required: ["key"],
    },
  },
  {
    name: "docs_stats",
    description: "Show corpus counts by namespace and engine.",
    inputSchema: { type: "object", properties: {} },
  },
];

function send(message) {
  process.stdout.write(JSON.stringify(message) + "\n");
}

function callTool(name, args) {
  const input = args || {};
  if (name === "docs_search") return searchDocs(db, input.query, { namespace: input.namespace, engine: input.engine, version: input.version, limit: input.limit });
  if (name === "meta_docs_search") return searchDocs(db, input.query, { namespace: "meta", engine: input.engine, version: input.version, limit: input.limit });
  if (name === "pico_docs_search") return searchDocs(db, input.query, { namespace: "pico", engine: input.engine, version: input.version, limit: input.limit });
  if (name === "openxr_docs_search") return searchDocs(db, input.query, { namespace: "openxr", engine: input.engine, version: input.version, limit: input.limit });
  if (name === "docs_fetch") {
    const row = fetchDoc(db, input.key);
    if (!row) throw new Error("Document not found: " + input.key);
    return row;
  }
  if (name === "docs_stats") return stats(db);
  throw new Error("Unknown tool: " + name);
}

function handle(message) {
  const id = message.id;
  const method = message.method;
  if (method === "initialize") {
    const requested = message.params && message.params.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[0];
    send({
      jsonrpc: "2.0",
      id: id,
      result: {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        instructions: "Search the local ParityXR VR documentation corpus. Use docs_search first, then docs_fetch for exact wording; cite namespace, URL and version.",
      },
    });
    return;
  }
  if (method === "notifications/initialized" || method === "notifications/cancelled") return;
  if (method === "ping") { send({ jsonrpc: "2.0", id: id, result: {} }); return; }
  if (method === "tools/list") { send({ jsonrpc: "2.0", id: id, result: { tools: tools } }); return; }
  if (method === "tools/call") {
    const params = message.params || {};
    try {
      const data = callTool(params.name, params.arguments);
      send({ jsonrpc: "2.0", id: id, result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], isError: false } });
    } catch (error) {
      send({ jsonrpc: "2.0", id: id, result: { content: [{ type: "text", text: String(error.message || error) }], isError: true } });
    }
    return;
  }
  if (id !== undefined && id !== null) {
    send({ jsonrpc: "2.0", id: id, error: { code: -32601, message: "Method not found: " + method } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let message;
  try { message = JSON.parse(line); } catch (error) {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    return;
  }
  handle(message);
});
rl.on("close", () => { try { db.close(); } catch (error) { /* already closed */ } });
