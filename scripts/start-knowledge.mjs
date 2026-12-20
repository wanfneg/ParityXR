#!/usr/bin/env node
// scripts/start-knowledge.mjs - start the local knowledge HTTP MCP + fold gateway.
import { existsSync } from "node:fs";
import path from "node:path";
import {
  assertFoldGateway,
  ensureDir,
  killTree,
  log,
  probeService,
  removeFile,
  ROOT,
  spawnLogged,
  tail,
  tcpReachable,
  waitFor,
  writePidFile,
} from "./lib.mjs";

const HELP = [
  "Usage: node scripts/start-knowledge.mjs [options]",
  "",
  "Starts knowledge/http-server.mjs and the fold gateway (knowledge upstream).",
  "Meta/PICO shims are optional; the gateway exposes vr__* knowledge tools even when they are down.",
  "",
  "Options:",
  "  --gateway-port <port>    fold port (default: 8080)",
  "  --knowledge-port <port>  knowledge HTTP MCP port (default: 8093)",
  "  --config <path>          fold config (default: fold.config.json)",
  "  --fold-bin <path>        fold binary (default: bin/fold.exe on Windows, bin/fold elsewhere)",
  "  --help                   show this help",
].join("\n");

const DEFAULT_FOLD_NAME = process.platform === "win32" ? "bin/fold.exe" : "bin/fold";

function resolveBinary(value) {
  if (path.isAbsolute(value)) return value;
  const local = path.resolve(ROOT, value);
  if (existsSync(local) || value.includes("/") || value.includes("\\")) return local;
  return value;
}

function argValue(argv, name, fallback) {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--help")) { console.log(HELP); return; }
  const gatewayPort = Number(argValue(argv, "--gateway-port", "8080"));
  const knowledgePort = Number(argValue(argv, "--knowledge-port", "8093"));
  const configPath = path.resolve(ROOT, argValue(argv, "--config", "fold.config.json"));
  const foldBin = resolveBinary(argValue(argv, "--fold-bin", DEFAULT_FOLD_NAME));
  const gatewayBase = "http://127.0.0.1:" + gatewayPort;
  const knowledgeBase = "http://127.0.0.1:" + knowledgePort;
  const logDir = path.join(ROOT, ".run", "logs");
  const pidFile = path.join(ROOT, ".run", "knowledge-pids.json");
  const children = [];
  let stopping = false;

  const shutdown = (code) => {
    if (stopping) return;
    stopping = true;
    log("stopping knowledge service and gateway");
    for (const child of children.slice().reverse()) killTree(child);
    removeFile(pidFile);
    setTimeout(() => process.exit(code), 300);
  };
  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  process.on("exit", () => { for (const child of children) killTree(child); });

  const watch = (name, child) => {
    child.on("exit", (code, signal) => {
      if (stopping) return;
      console.error("ERROR: " + name + " exited (code=" + code + ", signal=" + signal + ")");
      console.error(tail(child.logPath, 25));
      shutdown(1);
    });
  };

  try {
    assertFoldGateway(foldBin);
    for (const [name, port] of [["knowledge", knowledgePort], ["gateway", gatewayPort]]) {
      if (await tcpReachable("127.0.0.1", port, 500)) throw new Error("Port " + port + " (" + name + ") is already in use");
    }
    ensureDir(logDir);

    log("starting knowledge HTTP MCP :" + knowledgePort);
    const knowledgeLog = path.join(logDir, "knowledge-http.log");
    const knowledge = spawnLogged(process.execPath, ["knowledge/http-server.mjs"], knowledgeLog, {
      env: Object.assign({}, process.env, {
        KNOWLEDGE_PORT: String(knowledgePort),
        PARITYXR_PORT: String(knowledgePort),
      }),
    });
    children.push(knowledge.child);
    watch("knowledge HTTP MCP", knowledge.child);

    log("waiting for knowledge /health ...");
    await waitFor(() => probeService(knowledgeBase), { timeoutMs: 30000, intervalMs: 500, label: "knowledge /health" });

    log("starting fold gateway :" + gatewayPort);
    const gatewayLog = path.join(logDir, "gateway.log");
    const gateway = spawnLogged(foldBin, ["--config", configPath, "--port", String(gatewayPort)], gatewayLog);
    children.push(gateway.child);
    watch("fold gateway", gateway.child);

    log("waiting for fold /health ...");
    await waitFor(() => probeService(gatewayBase), { timeoutMs: 30000, intervalMs: 500, label: "fold /health" });

    writePidFile(pidFile, {
      knowledge: { pid: knowledge.child.pid, url: knowledgeBase, log: path.relative(ROOT, knowledgeLog) },
      gateway: { pid: gateway.child.pid, url: gatewayBase, log: path.relative(ROOT, gatewayLog) },
      startedAt: new Date().toISOString(),
    });

    console.log("");
    log("ParityXR knowledge gateway is up");
    log("  knowledge : " + knowledgeBase + "/mcp  pid " + knowledge.child.pid);
    log("  DSH endpoint: " + gatewayBase + "/mcp  pid " + gateway.child.pid);
    log("  tools     : vr__docs_search / vr__meta_docs_search / vr__pico_docs_search / vr__openxr_docs_search / vr__docs_fetch / vr__docs_stats");
    log("  verify    : node scripts/verify-knowledge.mjs");
    log("  logs      : " + path.relative(ROOT, logDir));
    log("Press Ctrl+C to stop.");
    await new Promise(() => {});
  } catch (error) {
    console.error("ERROR: " + error.message);
    for (const child of children) {
      if (child.logPath) console.error(tail(child.logPath, 20));
    }
    shutdown(1);
  }
}

main();
