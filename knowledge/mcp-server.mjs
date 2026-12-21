#!/usr/bin/env node
// knowledge/mcp-server.mjs - stdio MCP server for the local VR corpus.
import readline from "node:readline";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openIndex, defaultIndexPath } from "./lib.mjs";
import { createToolRegistry } from "./tool-registry.mjs";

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
  "The package includes a one-document OpenXR starter index. For Meta/PICO/Android or the full corpus, build one with:",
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

const registry = createToolRegistry(db);

function send(message) {
  process.stdout.write(JSON.stringify(message) + "\n");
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
        capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        instructions: registry.instructions,
      },
    });
    return;
  }
  if (method === "server/discover") {
    send({ jsonrpc: "2.0", id: id, result: { protocolVersion: SUPPORTED_PROTOCOLS[0], capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } }, serverInfo: { name: SERVER_NAME, version: SERVER_VERSION }, instructions: registry.instructions } });
    return;
  }
  if (method === "notifications/initialized" || method === "notifications/cancelled") return;
  if (method === "ping") { send({ jsonrpc: "2.0", id: id, result: {} }); return; }
  if (method === "tools/list") { send({ jsonrpc: "2.0", id: id, result: { tools: registry.tools } }); return; }
  if (method === "prompts/list") { send({ jsonrpc: "2.0", id: id, result: { prompts: registry.prompts } }); return; }
  if (method === "prompts/get") {
    const params = message.params || {};
    try {
      send({ jsonrpc: "2.0", id: id, result: registry.getPrompt(params.name, params.arguments) });
    } catch (error) {
      send({ jsonrpc: "2.0", id: id, error: { code: -32602, message: String(error.message || error) } });
    }
    return;
  }
  if (method === "tools/call") {
    const params = message.params || {};
    try {
      const data = registry.callTool(params.name, params.arguments);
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
