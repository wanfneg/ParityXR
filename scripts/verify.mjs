#!/usr/bin/env node
// scripts/verify.mjs - verify gateway health, shims, and namespace federation.
import {
  mcpListTools,
  namespaceCounts,
  probeService,
  resolveOptions,
  runCapture,
} from "./lib.mjs";

const HELP = [
  "Usage: node scripts/verify.mjs [options]",
  "",
  "Checks: fold /health, both shims, and meta__*/pico__* in /mcp tools/list.",
  "Exit code 0 only when every check passes.",
  "",
  "Options:",
  "  --config <path>              fold config (default: fold.config.json)",
  "  --gateway-port <port>        fold port (default: 8080)",
  "  --gateway-host <host>        fold host (default: 127.0.0.1)",
  "  --meta-port <port>           expected Meta shim port",
  "  --pico-port <port>           expected PICO shim port",
  "  --expect-pico-version <v>    default 6.2; use 'any' to skip",
  "  --json                       machine-readable output",
  "  --help                       show this help",
].join("\n");

async function main() {
  let options;
  try {
    options = resolveOptions(process.argv.slice(2));
  } catch (error) {
    console.error("ERROR: " + error.message);
    process.exit(1);
  }
  if (options.help) { console.log(HELP); return; }

  const json = Boolean(options.args.json);
  const checks = [];
  const record = (id, ok, detail) => {
    checks.push({ id, ok: Boolean(ok), detail });
    if (!json) console.log((ok ? "PASS" : "FAIL") + "  " + id.padEnd(24) + " " + detail);
  };

  if (!json) {
    console.log("ParityXR verification");
    console.log("  gateway : " + options.gatewayBase);
    console.log("  meta    : " + options.meta.url);
    console.log("  pico    : " + options.pico.url);
    console.log("");
  }

  const gatewayProbe = await probeService(options.gatewayBase);
  record("gateway health", gatewayProbe.ok, gatewayProbe.method + " -> " + (gatewayProbe.status === null ? "n/a" : gatewayProbe.status));

  for (const [name, upstream] of [["meta", options.meta], ["pico", options.pico]]) {
    const origin = new URL(upstream.url).origin;
    const probe = await probeService(origin);
    let ok = probe.ok;
    let detail = probe.method + " -> " + (probe.status === null ? "n/a" : probe.status);
    if (!ok) {
      try {
        const list = await mcpListTools(upstream.url, 10000);
        ok = true;
        detail = "MCP initialize -> " + list.tools.length + " tools";
      } catch (error) {
        detail += "; MCP initialize: " + error.message;
      }
    }
    record(name + " shim reachable", ok, detail);
  }

  let tools = [];
  let protocolVersion = "unknown";
  try {
    const list = await mcpListTools(options.gatewayBase + "/mcp", 30000);
    tools = list.tools;
    protocolVersion = list.protocolVersion || "unknown";
    record("gateway MCP handshake", true, tools.length + " tool(s), protocol " + protocolVersion);
  } catch (error) {
    record("gateway MCP handshake", false, error.message);
  }

  const counts = namespaceCounts(tools);
  record("meta__ tools", counts.meta > 0, counts.meta + " tool(s)");
  record("pico__ tools", counts.pico > 0, counts.pico + " tool(s)");

  const expectedRaw = options.args["expect-pico-version"] || process.env.PARITYXR_EXPECT_PICO_VERSION || "6.2";
  const expected = String(expectedRaw).toLowerCase() === "any" ? null : String(expectedRaw);
  const doctor = runCapture("pico-cli knowledge doctor", 20000);
  const versionMatch = /Effective version:\s*\[([^\]]+)\]/.exec(doctor.stdout);
  const effective = versionMatch ? versionMatch[1] : "unknown";
  record("pico knowledge version", expected ? effective === expected : true, effective + (expected ? " (expected " + expected + ")" : ""));

  if (!json) {
    const metaNames = tools.filter((tool) => String(tool.name || "").startsWith("meta__")).slice(0, 5).map((tool) => tool.name);
    const picoNames = tools.filter((tool) => String(tool.name || "").startsWith("pico__")).slice(0, 5).map((tool) => tool.name);
    if (metaNames.length) console.log("      meta sample: " + metaNames.join(", "));
    if (picoNames.length) console.log("      pico sample: " + picoNames.join(", "));
    console.log("");
    console.log("tools: total=" + tools.length + " meta=" + counts.meta + " pico=" + counts.pico + " other=" + counts.other);
    console.log("pico knowledge version: " + effective);
  }

  const failed = checks.filter((check) => !check.ok);
  if (json) {
    console.log(JSON.stringify({ ok: failed.length === 0, checks, protocolVersion, tools: { total: tools.length, meta: counts.meta, pico: counts.pico, other: counts.other }, picoVersion: effective }, null, 2));
  } else {
    console.log(failed.length === 0
      ? "RESULT: PASS (" + checks.length + "/" + checks.length + " checks)"
      : "RESULT: FAIL (" + (checks.length - failed.length) + "/" + checks.length + " checks)");
  }
  process.exitCode = failed.length === 0 ? 0 : 1;
}

main();