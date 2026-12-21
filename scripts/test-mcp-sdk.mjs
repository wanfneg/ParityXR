#!/usr/bin/env node
// scripts/test-mcp-sdk.mjs - conformance with the official MCP TypeScript SDK client.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = path.join(root, "knowledge", "mcp-server.mjs");
const index = path.join(root, "knowledge", "index.sqlite");
const transport = new StdioClientTransport({ command: process.execPath, args: [server, "--index", index], stderr: "inherit" });
const client = new Client({ name: "parityxr-sdk-conformance", version: "0.1.0" });
const textOf = (r) => (r.content || []).find((c) => c.type === "text")?.text || "";
const assert = (v, m) => { if (!v) throw new Error(m); };

try {
  await client.connect(transport);
  console.log("PASS connect");
  const capabilities = client.getServerCapabilities();
  assert(capabilities && capabilities.tools, "missing tools capability");
  console.log("PASS capabilities.tools");
  await client.ping();
  console.log("PASS ping");
  const tools = await client.listTools();
  assert(tools.tools.length === 20, "expected 20 tools, got " + tools.tools.length);
  for (const n of ["docs_search", "meta_docs_search", "pico_docs_search", "openxr_docs_search", "docs_fetch", "docs_stats", "vr_plan", "vr_capabilities", "vr_compare", "vr_checklist", "vr_troubleshoot", "vr_compatibility", "vr_migration", "vr_toolchain", "vr_guide", "vr_setup", "vr_verify", "vr_learn", "vr_project_audit", "vr_doctor"]) assert(tools.tools.some((t) => t.name === n), "missing " + n);
  console.log("PASS listTools 20 tools");
  const prompts = await client.listPrompts();
  assert(prompts.prompts.length === 5, "expected 5 prompts, got " + prompts.prompts.length);
  const prompt = await client.getPrompt({ name: "vr-verify", arguments: { claim: "hand tracking", platform: "pico" } });
  assert(String(prompt.messages?.[0]?.content?.text || "").includes("vr_verify"), "vr-verify prompt missing");
  console.log("PASS listPrompts and getPrompt");
  const stats = JSON.parse(textOf(await client.callTool({ name: "docs_stats", arguments: {} })));
  assert(stats.total >= 3635, "unexpected total " + stats.total);
  console.log("PASS docs_stats total=" + stats.total);
  const search = JSON.parse(textOf(await client.callTool({ name: "docs_search", arguments: { query: "SUPPORTS_GLTF_2_0_SUBSET_2_BIT_FB", namespace: "openxr", limit: 3 } })));
  assert(Array.isArray(search) && search.some((x) => String(x.id).includes("XrRenderModelFlagBitsFB")), "Q6 search missed");
  console.log("PASS docs_search Q6");
  const fetched = JSON.parse(textOf(await client.callTool({ name: "docs_fetch", arguments: { key: "openxr:man/html/XrRenderModelFlagBitsFB.html" } })));
  assert(String(fetched.body || "").includes("SUPPORTS_GLTF_2_0_SUBSET_2"), "docs_fetch body missing");
  console.log("PASS docs_fetch");
  const vrCapability = JSON.parse(textOf(await client.callTool({ name: "vr_capabilities", arguments: { feature: "hand tracking", platform: "pico" } })));
  assert(vrCapability.status === "check-docs" && Array.isArray(vrCapability.questions), "vr_capabilities structure missing");
  console.log("PASS vr_capabilities");
  const unknown = await client.callTool({ name: "no_such_tool", arguments: {} });
  assert(unknown.isError === true, "unknown tool should return isError");
  console.log("PASS unknown tool isError");
  await client.close();
  console.log("RESULT: PASS");
} catch (error) {
  try { await client.close(); } catch { /* ignore */ }
  console.error("RESULT: FAIL - " + (error.message || error));
  process.exitCode = 1;
}
