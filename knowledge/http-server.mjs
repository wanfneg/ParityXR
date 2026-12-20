#!/usr/bin/env node
// knowledge/http-server.mjs - MCP Streamable HTTP server for the local VR corpus.
import http from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { openIndex, defaultIndexPath, searchDocs, fetchDoc, stats } from "./lib.mjs";

const HELP = [
  "Usage: parityxr-http [options]",
  "",
  "Start the ParityXR MCP server over Streamable HTTP.",
  "",
  "Options:",
  "  --index <path>    SQLite index to open (default: knowledge/index.sqlite or the bundled OpenXR starter).",
  "  --port <port>     Listen port (default: PARITYXR_PORT, KNOWLEDGE_PORT, or 8093).",
  "  --help, -h        Show this help.",
  "  --version, -V     Show the ParityXR version.",
  "",
  "Environment:",
  "  PARITYXR_INDEX          Index path when --index is not provided.",
  "  PARITYXR_HOST           Bind address (default: 127.0.0.1).",
  "  PARITYXR_PORT           Listen port (takes precedence over KNOWLEDGE_PORT).",
  "  PARITYXR_AUTH_TOKEN     Optional bearer token for POST /mcp only.",
  "  PARITYXR_CORS_ORIGIN    Optional CORS response origin.",
  "  PARITYXR_MAX_BODY_BYTES Request body limit (default: 8388608).",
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

function argValue(name) {
  const eq = process.argv.find((a) => a.startsWith("--" + name + "="));
  if (eq) return eq.slice(name.length + 3);
  const at = process.argv.indexOf("--" + name);
  if (at >= 0 && process.argv[at + 1] && !process.argv[at + 1].startsWith("--")) return process.argv[at + 1];
  return undefined;
}

const rawArgs = process.argv.slice(2);
if (rawArgs.includes("--help") || rawArgs.includes("-h")) { console.log(HELP); process.exit(0); }
if (rawArgs.includes("--version") || rawArgs.includes("-V")) { console.log(packageVersion()); process.exit(0); }

function resolveIndexPath() {
  const cli = argValue("index");
  if (cli) return path.resolve(cli);
  if (process.env.PARITYXR_INDEX) return path.resolve(process.env.PARITYXR_INDEX);
  return defaultIndexPath(path.dirname(fileURLToPath(import.meta.url)));
}
const INDEX = resolveIndexPath();
let db;
try { db = openIndex(INDEX); }
catch (error) { console.error("parityxr-http: " + error.message); process.exit(1); }
const PORT = Number(argValue("port") || process.env.PARITYXR_PORT || process.env.KNOWLEDGE_PORT || 8093);
const HOST = process.env.PARITYXR_HOST || process.env.KNOWLEDGE_HOST || "127.0.0.1";
const AUTH_TOKEN = process.env.PARITYXR_AUTH_TOKEN || "";
const CORS_ORIGIN = process.env.PARITYXR_CORS_ORIGIN || "";
const MAX_BODY = Number(process.env.PARITYXR_MAX_BODY_BYTES || 8 * 1024 * 1024);
const SUPPORTED_PROTOCOLS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_NAME = "parityxr";
const SERVER_VERSION = packageVersion();
const sessions = new Set();

function authorized(req) {
  if (!AUTH_TOKEN) return true;
  const provided = Buffer.from(req.headers.authorization || "");
  const expected = Buffer.from("Bearer " + AUTH_TOKEN);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

const searchProps = {
  query: { type: "string", description: "Natural-language or API query." },
  engine: { type: "string", description: "Optional engine filter: native, unity, unreal, spatial, pico-cli, spec." },
  version: { type: "string", description: "Optional exact documentation version filter." },
  limit: { type: "integer", minimum: 1, maximum: 20, description: "Max results (default 8)." },
};
const searchSchema = { type: "object", properties: searchProps, required: ["query"] };

const tools = [
  {
    name: "docs_search",
    description: "Search the local VR corpus (Meta + PICO + OpenXR + Android). Returns title, namespace, version, URL and a snippet. Call docs_fetch for exact wording; cite the returned URL/version.",
    inputSchema: { type: "object", properties: Object.assign({ namespace: { type: "string", enum: ["meta", "pico", "openxr", "android"] } }, searchProps), required: ["query"] },
  },
  {
    name: "meta_docs_search",
    description: "Search only Meta Horizon OS documentation. Cite the returned URL/version.",
    inputSchema: searchSchema,
  },
  {
    name: "pico_docs_search",
    description: "Search only PICO developer documentation. Cite the returned URL/version.",
    inputSchema: searchSchema,
  },
  {
    name: "openxr_docs_search",
    description: "Search only the Khronos OpenXR specification sources. Cite the returned source URL and spec version.",
    inputSchema: searchSchema,
  },
  {
    name: "docs_fetch",
    description: "Fetch the full local text of a document by id, path, or URL. Use after search when an API behavior question needs exact wording.",
    inputSchema: { type: "object", properties: { key: { type: "string", description: "Document id, source path, or URL returned by search." } }, required: ["key"] },
  },
  {
    name: "docs_stats",
    description: "Show corpus counts by namespace and engine.",
    inputSchema: { type: "object", properties: {} },
  },
];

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

function sendJson(res, status, payload, session) {
  const text = JSON.stringify(payload);
  const headers = { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(text) };
  if (session) headers["mcp-session-id"] = session;
  if (CORS_ORIGIN) { headers["access-control-allow-origin"] = CORS_ORIGIN; headers["vary"] = "Origin"; }
  res.writeHead(status, headers);
  res.end(text);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error("Request too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function handleRpc(message, session) {
  const id = message.id;
  if (message.method === "initialize") {
    const requested = message.params && message.params.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[0];
    return { jsonrpc: "2.0", id, result: { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: { name: SERVER_NAME, version: SERVER_VERSION }, instructions: "Search the local ParityXR VR documentation corpus. Use docs_search first, then docs_fetch for exact wording; cite namespace, URL and version." } };
  }
  if (message.method === "notifications/initialized" || message.method === "notifications/cancelled") return null;
  if (message.method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (message.method === "tools/list") return { jsonrpc: "2.0", id, result: { tools } };
  if (message.method === "tools/call") {
    const params = message.params || {};
    try {
      const data = callTool(params.name, params.arguments);
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], isError: false } };
    } catch (error) {
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: String(error.message || error) }], isError: true } };
    }
  }
  if (id !== undefined && id !== null) return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found: " + message.method } };
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    if (CORS_ORIGIN) { res.setHeader("access-control-allow-origin", CORS_ORIGIN); res.setHeader("vary", "Origin"); }
    if (req.method === "OPTIONS" && url.pathname === "/mcp") {
      res.writeHead(204, { "access-control-allow-methods": "POST, GET, DELETE, OPTIONS", "access-control-allow-headers": "content-type, authorization, mcp-session-id, accept", "access-control-max-age": "600" });
      res.end();
      return;
    }
    if (req.method === "GET" && url.pathname === "/health") {
      return sendJson(res, 200, { status: "ok", service: "parityxr", docs: stats(db).total, version: SERVER_VERSION });
    }
    if (url.pathname !== "/mcp") return sendJson(res, 404, { error: "not found" });
    if (!authorized(req)) {
      return sendJson(res, 401, { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized" } });
    }
    if (req.method === "DELETE") { res.writeHead(200); res.end(); return; }
    if (req.method === "GET") {
      res.writeHead(405, { allow: "POST, DELETE", "content-type": "text/plain" });
      res.end("Use POST /mcp for MCP Streamable HTTP; SSE stream is not enabled.");
      return;
    }
    if (req.method !== "POST") { res.writeHead(405, { allow: "POST, DELETE" }); res.end(); return; }
    const body = await readBody(req);
    let message;
    try { message = JSON.parse(body); } catch (error) { return sendJson(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
    const incomingSession = req.headers["mcp-session-id"];
    const session = incomingSession || randomUUID();
    sessions.add(session);
    const response = handleRpc(message, session);
    if (!response) { res.writeHead(202, { "mcp-session-id": session }); res.end(); return; }
    return sendJson(res, 200, response, session);
  } catch (error) {
    if (String(error.message || error) === "Request too large") {
      return sendJson(res, 413, { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request too large" } });
    }
    return sendJson(res, 500, { jsonrpc: "2.0", id: null, error: { code: -32603, message: String(error.message || error) } });
  }
});

server.listen(PORT, HOST, () => {
  console.error("parityxr HTTP MCP on http://" + HOST + ":" + PORT + "/mcp (" + stats(db).total + " docs)");
});

function close() {
  try { db.close(); } catch (error) { /* closed */ }
  server.close(() => process.exit(0));
}
process.on("SIGINT", close);
process.on("SIGTERM", close);
