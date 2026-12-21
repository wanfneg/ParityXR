#!/usr/bin/env node
// scripts/test-mcp-http.mjs - zero-dependency Streamable HTTP MCP smoke test.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = path.join(root, "knowledge", "http-server.mjs");
const index = path.join(root, "knowledge", "index.sqlite");
const port = 18093;
const token = "test-token";
const base = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, [server, "--index", index], {
  env: { ...process.env, PARITYXR_PORT: String(port), PARITYXR_HOST: "127.0.0.1", PARITYXR_AUTH_TOKEN: token, PARITYXR_CORS_ORIGIN: "*" },
  stdio: ["ignore", "pipe", "inherit"],
});
function assert(condition, message) { if (!condition) throw new Error(message); }
async function waitReady() {
  for (let i = 0; i < 60; i += 1) {
    try { const r = await fetch(base + "/health"); if (r.ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("HTTP server did not become ready");
}
async function rpc(method, params, auth = true) {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  if (auth) headers.authorization = "Bearer " + token;
  const r = await fetch(base + "/mcp", { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const text = await r.text();
  return { status: r.status, session: r.headers.get("mcp-session-id"), json: (() => { try { return JSON.parse(text); } catch { return null; } })(), text };
}
function textOf(result) { return (result?.result?.content || []).find((c) => c.type === "text")?.text || ""; }
try {
  await waitReady();
  console.log("PASS health");
  const denied = await rpc("tools/list", {}, false);
  assert(denied.status === 401, "expected 401 without auth, got " + denied.status);
  console.log("PASS auth 401");
  const init = await rpc("initialize", { protocolVersion: "2026-07-28", capabilities: {}, clientInfo: { name: "parityxr-http-smoke", version: "0.1.0" } });
  assert(init.status === 200 && init.json?.result?.protocolVersion === "2026-07-28", "initialize failed");
  assert(init.session, "missing mcp-session-id");
  console.log("PASS initialize " + init.json.result.protocolVersion);
  const list = await rpc("tools/list", {});
  assert(list.json?.result?.tools?.length === 20, "tools/list count mismatch");
  console.log("PASS tools/list 20 tools");
  const stats = await rpc("tools/call", { name: "docs_stats", arguments: {} });
  const data = JSON.parse(textOf(stats.json));
  assert(data.total >= 3633, "docs_stats total mismatch");
  console.log("PASS docs_stats total=" + data.total);
  const vrChecklist = await rpc("tools/call", { name: "vr_checklist", arguments: { stage: "performance" } });
  const vrData = JSON.parse(textOf(vrChecklist.json));
  assert(vrData.sections?.[0]?.stage === "performance", "vr_checklist HTTP structure missing");
  console.log("PASS vr_checklist over HTTP");
  const opt = await fetch(base + "/mcp", { method: "OPTIONS", headers: { origin: "http://example.com" } });
  assert(opt.status === 204, "OPTIONS status " + opt.status);
  console.log("PASS CORS OPTIONS");
  child.kill();
  console.log("RESULT: PASS");
} catch (error) {
  child.kill();
  console.error("RESULT: FAIL - " + (error.message || error));
  process.exitCode = 1;
}
