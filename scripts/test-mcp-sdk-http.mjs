#!/usr/bin/env node
// scripts/test-mcp-sdk-http.mjs - official MCP SDK Streamable HTTP conformance.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = path.join(root, "knowledge", "http-server.mjs");
const index = path.join(root, "knowledge", "index.sqlite");
const port = 18094;
const token = "test-token";
const base = "http://127.0.0.1:" + port;
const textOf = (r) => (r.content || []).find((c) => c.type === "text")?.text || "";
const assert = (v, m) => { if (!v) throw new Error(m); };
const child = spawn(process.execPath, [server, "--index", index], {
  env: { ...process.env, PARITYXR_PORT: String(port), PARITYXR_HOST: "127.0.0.1", PARITYXR_AUTH_TOKEN: token },
  stdio: ["ignore", "pipe", "inherit"],
});
async function waitReady() {
  for (let i = 0; i < 60; i += 1) {
    try { const r = await fetch(base + "/health"); if (r.ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("HTTP server not ready");
}
const transport = new StreamableHTTPClientTransport(new URL(base + "/mcp"), { requestInit: { headers: { Authorization: "Bearer " + token } } });
const client = new Client({ name: "parityxr-sdk-http-conformance", version: "0.1.0" });
try {
  await waitReady();
  console.log("PASS health");
  await client.connect(transport);
  console.log("PASS connect");
  const tools = await client.listTools();
  assert(tools.tools.length === 20, "expected 20 tools, got " + tools.tools.length);
  console.log("PASS listTools 20 tools");
  const stats = JSON.parse(textOf(await client.callTool({ name: "docs_stats", arguments: {} })));
  assert(stats.total >= 3635, "unexpected total " + stats.total);
  console.log("PASS docs_stats total=" + stats.total);
  const plan = JSON.parse(textOf(await client.callTool({ name: "vr_plan", arguments: { project: "Build a VR app", targetPlatforms: ["pico"], teamSkills: ["unity"] } })));
  assert(Array.isArray(plan.candidates) && plan.candidates.length >= 3, "vr_plan HTTP structure missing");
  console.log("PASS vr_plan over SDK HTTP");
  await client.close();
  console.log("RESULT: PASS");
} catch (error) {
  try { await client.close(); } catch { /* ignore */ }
  child.kill();
  console.error("RESULT: FAIL - " + (error.message || error));
  process.exitCode = 1;
} finally {
  child.kill();
}
