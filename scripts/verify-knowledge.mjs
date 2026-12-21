#!/usr/bin/env node
// scripts/verify-knowledge.mjs - verify knowledge HTTP MCP + fold vr__* tools.
import { mcpListTools, probeService, httpGet } from "./lib.mjs";

const HELP = [
  "Usage: node scripts/verify-knowledge.mjs [options]",
  "",
  "Checks knowledge /health, fold /health, and vr__* tools through fold.",
  "",
  "Options:",
  "  --gateway-port <port>    fold port (default: 8080)",
  "  --knowledge-port <port>  knowledge port (default: 8093)",
  "  --json                   machine-readable output",
  "  --help                   show this help",
].join("\n");

function argValue(argv, name, fallback) {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--help")) { console.log(HELP); return; }
  const json = argv.includes("--json");
  const gatewayPort = Number(argValue(argv, "--gateway-port", "8080"));
  const knowledgePort = Number(argValue(argv, "--knowledge-port", "8093"));
  const checks = [];
  const record = (id, ok, detail) => {
    checks.push({ id, ok: Boolean(ok), detail });
    if (!json) console.log((ok ? "PASS" : "FAIL") + "  " + id.padEnd(24) + " " + detail);
  };

  const knowledgeBase = "http://127.0.0.1:" + knowledgePort;
  const gatewayBase = "http://127.0.0.1:" + gatewayPort;
  const knowledge = await probeService(knowledgeBase);
  let docs = "?";
  try { docs = JSON.parse(knowledge.body).docs; } catch (error) { /* not json */ }
  record("knowledge health", knowledge.ok, knowledge.method + " -> " + knowledge.status + " docs=" + docs);

  const gateway = await probeService(gatewayBase);
  let gatewayStatus = "?";
  try { gatewayStatus = JSON.parse(gateway.body).status; } catch (error) { /* not json */ }
  record("gateway health", gateway.ok, gateway.method + " -> " + gateway.status + " status=" + gatewayStatus);

  let tools = [];
  try {
    const list = await mcpListTools(gatewayBase + "/mcp", 30000);
    tools = list.tools;
    record("gateway MCP handshake", true, tools.length + " tool(s), protocol " + (list.protocolVersion || "?"));
  } catch (error) {
    record("gateway MCP handshake", false, error.message);
  }

  const vr = tools.filter((tool) => String(tool.name || "").startsWith("vr__"));
  record("vr__ tools", vr.length >= 19, vr.length + " tool(s): " + (vr.map((tool) => tool.name).slice(0, 8).join(", ") || "none"));
  const meta = tools.filter((tool) => String(tool.name || "").startsWith("meta__")).length;
  const pico = tools.filter((tool) => String(tool.name || "").startsWith("pico__")).length;
  if (!json) console.log("      meta=" + meta + " pico=" + pico + " (degraded is expected until fold-stdio shims run)");

  const failed = checks.filter((check) => !check.ok);
  if (json) {
    console.log(JSON.stringify({ ok: failed.length === 0, checks, tools: { total: tools.length, vr: vr.length, meta, pico }, docs }, null, 2));
  } else {
    console.log(failed.length === 0 ? "RESULT: PASS (" + checks.length + "/" + checks.length + " checks)" : "RESULT: FAIL (" + (checks.length - failed.length) + "/" + checks.length + " checks)");
  }
  process.exitCode = failed.length === 0 ? 0 : 1;
}

main();
