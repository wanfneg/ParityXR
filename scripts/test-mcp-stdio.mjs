#!/usr/bin/env node
// scripts/test-mcp-stdio.mjs - zero-dependency MCP stdio conformance smoke test.
import { spawn } from "node:child_process";
import readline from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = path.join(root, "knowledge", "mcp-server.mjs");
const index = path.join(root, "knowledge", "index.sqlite");
const child = spawn(process.execPath, [server, "--index", index], { stdio: ["pipe", "pipe", "inherit"] });
const rl = readline.createInterface({ input: child.stdout });
let nextId = 1;
const pending = new Map();

rl.on("line", (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  if (msg.id == null || !pending.has(msg.id)) return;
  const p = pending.get(msg.id);
  clearTimeout(p.timer);
  pending.delete(msg.id);
  if (msg.error) p.reject(new Error(msg.error.message || "MCP error"));
  else p.resolve(msg.result);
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
function textOf(result) {
  return (result && result.content ? result.content.find((c) => c.type === "text") : null)?.text || "";
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
async function waitExit() {
  await new Promise((resolve) => child.once("exit", resolve));
}

try {
  const init = await call("initialize", {
    protocolVersion: "2026-07-28",
    capabilities: {},
    clientInfo: { name: "parityxr-smoke", version: "0.1.0" },
  });
  assert(init.protocolVersion === "2026-07-28", "protocol version mismatch: " + init.protocolVersion);
  notify("notifications/initialized");
  console.log("PASS initialize " + init.protocolVersion);

  const list = await call("tools/list", {});
  const names = (list.tools || []).map((t) => t.name);
  assert(names.length === 20, "expected 20 tools, got " + names.length);
  for (const name of ["docs_search", "meta_docs_search", "pico_docs_search", "openxr_docs_search", "docs_fetch", "docs_stats", "vr_plan", "vr_capabilities", "vr_compare", "vr_checklist", "vr_troubleshoot", "vr_compatibility", "vr_migration", "vr_toolchain", "vr_guide", "vr_setup", "vr_verify", "vr_learn", "vr_project_audit", "vr_doctor"]) {
    assert(names.includes(name), "missing tool " + name);
  }
  console.log("PASS tools/list 20 tools");

  const stats = JSON.parse(textOf(await call("tools/call", { name: "docs_stats", arguments: {} })));
  assert(stats.total >= 3633, "unexpected corpus total " + stats.total);
  console.log("PASS docs_stats total=" + stats.total + " android=" + (stats.byNamespace || []).find((x) => x.namespace === "android")?.n);

  const search = JSON.parse(textOf(await call("tools/call", {
    name: "docs_search",
    arguments: { query: "SUPPORTS_GLTF_2_0_SUBSET_2_BIT_FB", namespace: "openxr", limit: 3 },
  })));
  assert(Array.isArray(search) && search.some((x) => String(x.id).includes("XrRenderModelFlagBitsFB")), "Q6 enum search missed");
  console.log("PASS docs_search Q6 enum");

  const fetched = JSON.parse(textOf(await call("tools/call", {
    name: "docs_fetch",
    arguments: { key: "openxr:man/html/XrRenderModelFlagBitsFB.html" },
  })));
  assert(String(fetched.body || "").includes("SUPPORTS_GLTF_2_0_SUBSET_2"), "docs_fetch body missing enum");
  console.log("PASS docs_fetch body");

  const vrPlan = JSON.parse(textOf(await call("tools/call", {
    name: "vr_plan",
    arguments: { project: "Build a VR training app", targetPlatforms: ["meta-quest"], teamSkills: ["unity"] },
  })));
  assert(Array.isArray(vrPlan.candidates) && vrPlan.candidates.length >= 3, "vr_plan candidates missing");
  console.log("PASS vr_plan");

  const unknown = await call("tools/call", { name: "no_such_tool", arguments: {} });
  assert(unknown.isError === true, "unknown tool should be isError");
  console.log("PASS unknown tool error");

  child.stdin.end();
  await waitExit();
  console.log("RESULT: PASS");
} catch (error) {
  child.kill();
  console.error("RESULT: FAIL - " + (error.message || error));
  process.exitCode = 1;
}
