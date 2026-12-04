#!/usr/bin/env node
// scripts/start.mjs - start both fold-stdio shims and the fold gateway.
import path from "node:path";
import {
  assertFoldGateway,
  assertFoldStdio,
  childCommand,
  ensureDir,
  killTree,
  log,
  materializeConfig,
  probeService,
  removeFile,
  resolveOptions,
  ROOT,
  spawnLogged,
  tail,
  tcpReachable,
  waitFor,
  writePidFile,
} from "./lib.mjs";

const HELP = [
  "Usage: node scripts/start.mjs [options]",
  "",
  "Starts two fold-stdio shims (Meta, PICO) and the fold gateway, then waits.",
  "Ctrl+C stops the whole process tree.",
  "",
  "Options:",
  "  --config <path>        fold config (default: fold.config.json)",
  "  --gateway-port <port>  fold port (default: 8080)",
  "  --meta-port <port>     Meta shim port (default: from config URL, 8091)",
  "  --pico-port <port>     PICO shim port (default: from config URL, 8092)",
  "  --meta-cmd <cmd>       stdio command for Meta (default: npx -y metavr mcp server)",
  "  --pico-cmd <cmd>       stdio command for PICO (default: pico-cli knowledge server)",
  "  --fold-bin <path>      fold binary (default: bin/fold.exe, then PATH)",
  "  --fold-stdio-bin <path> fold-stdio binary (default: bin/fold-stdio.exe, then PATH)",
  "  --help                 show this help",
  "",
  "Environment: PARITYXR_CONFIG, PARITYXR_GATEWAY_PORT, PARITYXR_META_PORT,",
  "             PARITYXR_PICO_PORT, PARITYXR_META_CMD, PARITYXR_PICO_CMD,",
  "             PARITYXR_FOLD_BIN, PARITYXR_FOLD_STDIO_BIN",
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

  const { ports, gatewayBase } = options;
  const children = [];
  const runDir = path.join(ROOT, ".run");
  const logDir = path.join(runDir, "logs");
  const pidFile = path.join(runDir, "pids.json");
  let shuttingDown = false;

  const shutdown = (code) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log("stopping gateway and shims");
    for (const child of children.slice().reverse()) killTree(child);
    removeFile(pidFile);
    setTimeout(() => process.exit(code), 300);
  };

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  process.on("exit", () => { for (const child of children) killTree(child); });

  const watch = (name, child) => {
    child.on("exit", (code, signal) => {
      if (shuttingDown) return;
      console.error("ERROR: " + name + " exited (code=" + code + ", signal=" + signal + ")");
      console.error("--- " + child.logPath + " (tail) ---");
      console.error(tail(child.logPath, 30));
      shutdown(1);
    });
  };

  try {
    assertFoldGateway(options.bins.fold);
    assertFoldStdio(options.bins.foldStdio);
    for (const [name, port] of Object.entries(ports)) {
      if (await tcpReachable("127.0.0.1", port, 500)) {
        throw new Error("Port " + port + " (" + name + ") is already in use");
      }
    }
    ensureDir(logDir);
    const configPath = materializeConfig(options);
    if (configPath !== options.configPath) log("non-default ports: using " + path.relative(ROOT, configPath));

    const metaUrl = "http://127.0.0.1:" + ports.meta;
    const picoUrl = "http://127.0.0.1:" + ports.pico;
    const metaLog = path.join(logDir, "meta-shim.log");
    const picoLog = path.join(logDir, "pico-shim.log");
    const gatewayLog = path.join(logDir, "gateway.log");

    log("starting meta shim :" + ports.meta + "  (" + options.commands.meta + ")");
    const meta = spawnLogged(options.bins.foldStdio, ["--port", String(ports.meta), "--"].concat(childCommand(options.commands.meta)), metaLog);
    children.push(meta.child);
    watch("meta shim", meta.child);

    log("starting pico shim :" + ports.pico + "  (" + options.commands.pico + ")");
    const pico = spawnLogged(options.bins.foldStdio, ["--port", String(ports.pico), "--"].concat(childCommand(options.commands.pico)), picoLog);
    children.push(pico.child);
    watch("pico shim", pico.child);

    log("waiting for meta shim ...");
    await waitFor(() => probeService(metaUrl), { timeoutMs: 180000, intervalMs: 1000, label: "meta shim readiness" });
    log("waiting for pico shim ...");
    await waitFor(() => probeService(picoUrl), { timeoutMs: 180000, intervalMs: 1000, label: "pico shim readiness" });

    log("starting fold gateway :" + ports.gateway);
    const gateway = spawnLogged(options.bins.fold, ["--config", configPath, "--port", String(ports.gateway)], gatewayLog);
    children.push(gateway.child);
    watch("fold gateway", gateway.child);

    log("waiting for fold /health ...");
    await waitFor(() => probeService(gatewayBase), { timeoutMs: 60000, intervalMs: 1000, label: "fold /health" });

    writePidFile(pidFile, {
      gateway: { pid: gateway.child.pid, url: gatewayBase, log: path.relative(ROOT, gatewayLog) },
      meta: { pid: meta.child.pid, url: metaUrl, log: path.relative(ROOT, metaLog) },
      pico: { pid: pico.child.pid, url: picoUrl, log: path.relative(ROOT, picoLog) },
      startedAt: new Date().toISOString(),
    });

    console.log("");
    log("ParityXR gateway is up");
    log("  DSH endpoint : " + gatewayBase + "/mcp");
    log("  meta shim    : " + metaUrl + "  pid " + meta.child.pid);
    log("  pico shim    : " + picoUrl + "  pid " + pico.child.pid);
    log("  logs         : " + path.relative(ROOT, logDir));
    log("  verify       : node scripts/verify.mjs");
    log("Press Ctrl+C to stop.");
    await new Promise(() => {});
  } catch (error) {
    console.error("");
    console.error("ERROR: " + error.message);
    for (const child of children) {
      if (child.logPath) {
        console.error("--- " + child.logPath + " (tail) ---");
        console.error(tail(child.logPath, 20));
      }
    }
    shutdown(1);
  }
}

main();