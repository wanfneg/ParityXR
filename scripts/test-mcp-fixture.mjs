#!/usr/bin/env node
// scripts/test-mcp-fixture.mjs - stdio MCP smoke test against the synthetic fixture.
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = path.join(root, "knowledge", "mcp-server.mjs");
const index = path.join(root, "test", "fixtures", "index.sqlite");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function textOf(result) {
  return (result && result.content ? result.content.find((c) => c.type === "text") : null)?.text || "";
}

function checkMissingIndex() {
  const missing = spawnSync(process.execPath, [server, "--index", path.join(root, "test", "fixtures", "missing.sqlite")], {
    encoding: "utf8",
    timeout: 15000,
  });
  assert(missing.status === 1, "missing index should exit 1, got " + missing.status);
  assert(String(missing.stderr).includes("Index not found"), "missing index should explain the problem");
  console.log("PASS missing index error");
}

const child = spawn(process.execPath, [server, "--index", index], { stdio: ["pipe", "pipe", "inherit"] });
const rl = readline.createInterface({ input: child.stdout });
let nextId = 1;
const pending = new Map();

rl.on("line", (line) => {
  let message;
  try { message = JSON.parse(line); } catch { return; }
  if (message.id == null || !pending.has(message.id)) return;
  const item = pending.get(message.id);
  clearTimeout(item.timer);
  pending.delete(message.id);
  if (message.error) item.reject(new Error(message.error.message || "MCP error"));
  else item.resolve(message.result);
});

function call(method, params, timeoutMs = 15000) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("timeout: " + method)); }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}

function notify(method, params) {
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
}

try {
  checkMissingIndex();

  const init = await call("initialize", {
    protocolVersion: "2026-07-28",
    capabilities: {},
    clientInfo: { name: "parityxr-fixture", version: "0.1.0" },
  });
  assert(init.protocolVersion === "2026-07-28", "protocol version mismatch: " + init.protocolVersion);
  assert(init.serverInfo && init.serverInfo.name === "parityxr", "unexpected server name: " + init.serverInfo?.name);
  notify("notifications/initialized");
  console.log("PASS initialize " + init.protocolVersion);

  const list = await call("tools/list", {});
  const names = (list.tools || []).map((tool) => tool.name);
  assert(names.length === 6, "expected 6 tools, got " + names.length);
  for (const name of ["docs_search", "meta_docs_search", "pico_docs_search", "openxr_docs_search", "docs_fetch", "docs_stats"]) {
    assert(names.includes(name), "missing tool " + name);
  }
  console.log("PASS tools/list 6 tools");

  const stats = JSON.parse(textOf(await call("tools/call", { name: "docs_stats", arguments: {} })));
  assert(stats.total === 4, "fixture should contain 4 docs, got " + stats.total);
  const namespaces = new Map((stats.byNamespace || []).map((row) => [row.namespace, row.n]));
  for (const namespace of ["meta", "pico", "openxr", "android"]) {
    assert(namespaces.get(namespace) === 1, "missing fixture namespace " + namespace);
  }
  console.log("PASS docs_stats total=4");

  const search = JSON.parse(textOf(await call("tools/call", {
    name: "docs_search",
    arguments: { query: "sample fixture", limit: 10 },
  })));
  assert(Array.isArray(search) && search.length === 4, "expected 4 fixture search hits, got " + search.length);
  console.log("PASS docs_search");

  const filtered = JSON.parse(textOf(await call("tools/call", {
    name: "docs_search",
    arguments: { query: "sample marker", namespace: "meta", limit: 10 },
  })));
  assert(Array.isArray(filtered) && filtered.length === 1 && filtered[0].namespace === "meta", "namespace filter failed");
  console.log("PASS docs_search namespace filter");

  const fetched = JSON.parse(textOf(await call("tools/call", {
    name: "docs_fetch",
    arguments: { key: "fixture:openxr:sample" },
  })));
  assert(String(fetched.body || "").includes("XR_SAMPLE_FLAG_FIXTURE"), "docs_fetch body missing fixture marker");
  console.log("PASS docs_fetch body");

  const unknown = await call("tools/call", { name: "no_such_tool", arguments: {} });
  assert(unknown.isError === true, "unknown tool should be isError");
  console.log("PASS unknown tool error");

  child.stdin.end();
  await new Promise((resolve) => child.once("exit", resolve));
  console.log("RESULT: PASS");
} catch (error) {
  child.kill();
  console.error("RESULT: FAIL - " + (error.message || error));
  process.exitCode = 1;
}
