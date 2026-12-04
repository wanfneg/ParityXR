// scripts/lib.mjs - shared helpers for ParityXR start/verify.
// Zero dependencies. Node >= 20 (global fetch, AbortSignal.timeout).
import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DEFAULTS = {
  gatewayHost: "127.0.0.1",
  gatewayPort: 8080,
  metaPort: 8091,
  picoPort: 8092,
  metaCmd: "npx -y metavr mcp server",
  picoCmd: "pico-cli knowledge server",
};

export function log(message) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log("[" + ts + "] " + message);
}

export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) { out._.push(arg); continue; }
    const eq = arg.indexOf("=");
    if (eq !== -1) { out[arg.slice(2, eq)] = arg.slice(eq + 1); continue; }
    const key = arg.slice(2);
    if (key === "help" || key === "json") { out[key] = true; continue; }
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) { out[key] = true; continue; }
    out[key] = next;
    i += 1;
  }
  return out;
}

export function splitCommand(input) {
  const parts = [];
  let current = "";
  let quote = null;
  let has = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === "\\" && quote === '"' && (input[i + 1] === '"' || input[i + 1] === "\\")) { current += input[i + 1]; i += 1; continue; }
      if (ch === quote) { quote = null; continue; }
      current += ch;
      has = true;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; has = true; continue; }
    if (/\s/.test(ch)) {
      if (has || current) { parts.push(current); current = ""; has = false; }
      continue;
    }
    current += ch;
    has = true;
  }
  if (quote) throw new Error("Unterminated quote in command: " + input);
  if (has || current) parts.push(current);
  return parts;
}

export function readConfig(configPath) {
  let raw;
  try { raw = readFileSync(configPath, "utf8"); }
  catch (error) { throw new Error("Cannot read config " + configPath + ": " + error.message); }
  let doc;
  try { doc = JSON.parse(raw); }
  catch (error) { throw new Error("Config is not valid JSON (" + configPath + "): " + error.message); }
  if (!Array.isArray(doc.upstreams) || doc.upstreams.length === 0) throw new Error("Config must contain a non-empty upstreams array");
  const seen = new Set();
  doc.upstreams.forEach((up, index) => {
    const where = "upstreams[" + index + "]";
    if (!up || typeof up !== "object") throw new Error(where + " must be an object");
    if (!up.id) throw new Error(where + ".id is required");
    if (!up.url) throw new Error(where + ".url is required");
    if (!up.namespace) throw new Error(where + ".namespace is required");
    if (seen.has(up.namespace)) throw new Error('Duplicate namespace "' + up.namespace + '"');
    seen.add(up.namespace);
    let parsed;
    try { parsed = new URL(up.url); } catch { throw new Error(where + ".url is not a URL: " + up.url); }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error(where + ".url must be http(s): " + up.url);
  });
  return doc;
}

function firstExisting(candidates) {
  for (const candidate of candidates) {
    const resolved = path.isAbsolute(candidate) ? candidate : path.resolve(ROOT, candidate);
    if (existsSync(resolved)) return resolved;
  }
  return null;
}

function urlPort(up, fallback) {
  const parsed = new URL(up.url);
  if (parsed.port) return Number(parsed.port);
  return parsed.protocol === "https:" ? 443 : 80;
}

export function resolveOptions(argv) {
  const args = parseArgs(argv);
  if (args.help) return { help: true };
  const configPath = path.resolve(ROOT, args.config || process.env.PARITYXR_CONFIG || "fold.config.json");
  const config = readConfig(configPath);
  const find = (ns) => config.upstreams.find((up) => up.namespace === ns);
  const meta = find("meta");
  const pico = find("pico");
  if (!meta) throw new Error('Config is missing an upstream with namespace "meta"');
  if (!pico) throw new Error('Config is missing an upstream with namespace "pico"');
  const metaPort = Number(args["meta-port"] || process.env.PARITYXR_META_PORT || urlPort(meta, DEFAULTS.metaPort));
  const picoPort = Number(args["pico-port"] || process.env.PARITYXR_PICO_PORT || urlPort(pico, DEFAULTS.picoPort));
  const gatewayPort = Number(args["gateway-port"] || process.env.PARITYXR_GATEWAY_PORT || DEFAULTS.gatewayPort);
  for (const value of [metaPort, picoPort, gatewayPort]) {
    if (!Number.isInteger(value) || value < 1 || value > 65535) throw new Error("Invalid TCP port: " + value);
  }
  const gatewayHost = args["gateway-host"] || process.env.PARITYXR_GATEWAY_HOST || DEFAULTS.gatewayHost;
  const gatewayBase = "http://" + gatewayHost + ":" + gatewayPort;
  const binNames = (name) => process.platform === "win32" ? ["bin/" + name + ".exe", "bin/" + name] : ["bin/" + name];
  const foldBin = args["fold-bin"] || process.env.PARITYXR_FOLD_BIN || firstExisting(binNames("fold")) || "fold";
  const foldStdioBin = args["fold-stdio-bin"] || process.env.PARITYXR_FOLD_STDIO_BIN || firstExisting(binNames("fold-stdio")) || "fold-stdio";
  const metaCmd = args["meta-cmd"] || process.env.PARITYXR_META_CMD || DEFAULTS.metaCmd;
  const picoCmd = args["pico-cmd"] || process.env.PARITYXR_PICO_CMD || DEFAULTS.picoCmd;
  if (!String(metaCmd).trim()) throw new Error("--meta-cmd must not be empty");
  if (!String(picoCmd).trim()) throw new Error("--pico-cmd must not be empty");
  const runtimeConfigPath = path.join(ROOT, ".run", "fold.config.json");
  return {
    args, config, configPath, runtimeConfigPath,
    meta, pico,
    ports: { gateway: gatewayPort, meta: metaPort, pico: picoPort },
    gatewayHost, gatewayBase,
    commands: { meta: String(metaCmd), pico: String(picoCmd) },
    bins: { fold: foldBin, foldStdio: foldStdioBin },
  };
}

export function materializeConfig(options) {
  const wanted = new Map([["meta", options.ports.meta], ["pico", options.ports.pico]]);
  const doc = JSON.parse(JSON.stringify(options.config));
  let changed = false;
  for (const up of doc.upstreams) {
    const port = wanted.get(up.namespace);
    if (!port) continue;
    const url = new URL(up.url);
    const current = Number(url.port || (url.protocol === "https:" ? 443 : 80));
    if (current !== port) { url.port = String(port); up.url = url.toString(); changed = true; }
  }
  if (!changed) return options.configPath;
  mkdirSync(path.dirname(options.runtimeConfigPath), { recursive: true });
  writeFileSync(options.runtimeConfigPath, JSON.stringify(doc, null, 2) + "\n");
  return options.runtimeConfigPath;
}

export async function httpGet(url, timeoutMs = 5000) {
  try {
    const response = await fetch(url, { headers: { accept: "application/json, text/plain, */*" }, signal: AbortSignal.timeout(timeoutMs) });
    const text = await response.text();
    return { ok: response.ok, status: response.status, text };
  } catch (error) {
    const timedOut = error && (error.name === "TimeoutError" || error.name === "AbortError");
    return { ok: false, status: 0, text: timedOut ? "timeout" : String((error && error.message) || error) };
  }
}

export function tcpReachable(host, port, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

export async function probeService(baseUrl, timeoutMs = 3000) {
  for (const pathname of ["/health", "/healthz"]) {
    const response = await httpGet(baseUrl + pathname, timeoutMs);
    if (response.status !== 0 && response.status !== 404) {
      return { ok: response.ok, method: "GET " + pathname, status: response.status, body: response.text.slice(0, 600) };
    }
  }
  const url = new URL(baseUrl);
  const open = await tcpReachable(url.hostname, Number(url.port || 80), timeoutMs);
  return { ok: open, method: "TCP " + url.hostname + ":" + (url.port || 80), status: null, body: open ? "port open" : "connection refused" };
}

export async function waitFor(check, options = {}) {
  const timeoutMs = options.timeoutMs === undefined ? 60000 : options.timeoutMs;
  const intervalMs = options.intervalMs === undefined ? 1000 : options.intervalMs;
  const label = options.label || "condition";
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await check();
    if (last && last.ok) return last;
    await sleep(intervalMs);
  }
  const detail = last ? last.method + " -> " + (last.status === null ? "n/a" : last.status) + " " + String(last.body || "").slice(0, 200) : "no probe result";
  throw new Error("Timed out after " + timeoutMs + "ms waiting for " + label + " (" + detail + ")");
}

const MCP_HEADERS = { "content-type": "application/json", accept: "application/json, text/event-stream" };

async function mcpPost(url, payload, headers, timeoutMs) {
  const response = await fetch(url, {
    method: "POST",
    headers: Object.assign({}, MCP_HEADERS, headers),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  return { response, text };
}

function parseMessages(text, contentType) {
  const messages = [];
  const trimmed = String(text || "").trim();
  if (!trimmed) return messages;
  if ((contentType || "").includes("text/event-stream") || trimmed.startsWith("event:") || trimmed.startsWith("data:")) {
    for (const block of trimmed.split(/\r?\n\r?\n/)) {
      const data = block.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
      if (!data) continue;
      try { messages.push(JSON.parse(data)); } catch { /* keepalive or non-JSON frame */ }
    }
    return messages;
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) messages.push(...parsed); else messages.push(parsed);
  } catch { /* not JSON */ }
  return messages;
}

export async function mcpListTools(url, timeoutMs = 15000) {
  const initPayload = {
    jsonrpc: "2.0", id: 1, method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "parityxr-verify", version: "0.1.0" } },
  };
  const init = await mcpPost(url, initPayload, {}, timeoutMs);
  const sessionId = init.response.headers.get("mcp-session-id") || undefined;
  const initMessages = parseMessages(init.text, init.response.headers.get("content-type"));
  const initResult = initMessages.find((message) => message && message.id === 1);
  if (!init.response.ok || !initResult || !initResult.result) {
    const detail = initResult && initResult.error ? initResult.error.message : "HTTP " + init.response.status;
    throw new Error("MCP initialize failed at " + url + ": " + detail);
  }
  const protocolVersion = initResult.result.protocolVersion;
  const headers = {};
  if (sessionId) headers["mcp-session-id"] = sessionId;
  if (protocolVersion) headers["mcp-protocol-version"] = protocolVersion;
  try {
    await mcpPost(url, { jsonrpc: "2.0", method: "notifications/initialized" }, headers, timeoutMs);
  } catch { /* notification may be answered with 202/204 */ }
  const tools = [];
  let cursor;
  for (let page = 0; page < 20; page += 1) {
    const payload = { jsonrpc: "2.0", id: 2 + page, method: "tools/list", params: cursor ? { cursor } : {} };
    const response = await mcpPost(url, payload, headers, timeoutMs);
    const messages = parseMessages(response.text, response.response.headers.get("content-type"));
    const message = messages.find((item) => item && item.id === payload.id);
    if (!response.response.ok || !message || !message.result) {
      const detail = message && message.error ? message.error.message : "HTTP " + response.response.status;
      throw new Error("tools/list failed at " + url + ": " + detail);
    }
    tools.push(...(message.result.tools || []));
    cursor = message.result.nextCursor;
    if (!cursor) break;
  }
  return { tools, protocolVersion, sessionId };
}

export function namespaceCounts(tools) {
  const counts = { meta: 0, pico: 0, other: 0 };
  for (const tool of tools) {
    const name = (tool && tool.name) || "";
    if (name.startsWith("meta__")) counts.meta += 1;
    else if (name.startsWith("pico__")) counts.pico += 1;
    else counts.other += 1;
  }
  return counts;
}

export function ensureDir(dir) { mkdirSync(dir, { recursive: true }); }

export function tail(file, lineCount = 25) {
  try {
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    return lines.slice(-lineCount).join("\n");
  } catch { return "(no log)"; }
}

export function quoteForCmd(token) {
  if (!/[\s"&|<>^()]/.test(token)) return token;
  return '"' + token.replace(/"/g, '""') + '"';
}

export function childCommand(commandString) {
  const tokens = splitCommand(commandString);
  if (tokens.length === 0) throw new Error("Empty upstream command");
  if (process.platform !== "win32") return tokens;
  const line = tokens.map(quoteForCmd).join(" ");
  return [process.env.ComSpec || "cmd.exe", "/d", "/s", "/c", line];
}

export function runCapture(commandString, timeoutMs = 15000) {
  const tokens = childCommand(commandString);
  const result = spawnSync(tokens[0], tokens.slice(1), {
    cwd: ROOT, encoding: "utf8", timeout: timeoutMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024,
  });
  return { status: result.status, stdout: result.stdout || "", stderr: result.stderr || "", error: result.error };
}

export function spawnLogged(bin, args, logPath, options = {}) {
  ensureDir(path.dirname(logPath));
  const stream = createWriteStream(logPath, { flags: "w" });
  const child = spawn(bin, args, Object.assign({
    cwd: ROOT, env: process.env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
    detached: process.platform !== "win32",
  }, options));
  child.stdout.pipe(stream);
  child.stderr.pipe(stream);
  child.logPath = logPath;
  return { child, stream };
}

export function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    return;
  }
  try { process.kill(-child.pid, "SIGTERM"); }
  catch { try { child.kill("SIGTERM"); } catch { /* already gone */ } }
}

export function assertFoldGateway(bin) {
  const result = spawnSync(bin, ["--schema"], { encoding: "utf8", timeout: 20000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw new Error("Cannot execute fold binary " + bin + ": " + result.error.message);
  if (result.status !== 0 || !String(result.stdout || "").trim().startsWith("{")) {
    throw new Error(bin + " is not the fold gateway (fold --schema failed). On Windows the PATH \"fold\" is a coreutils text command; use bin/fold.exe or --fold-bin.");
  }
}

export function assertFoldStdio(bin) {
  const result = spawnSync(bin, ["--help"], { encoding: "utf8", timeout: 20000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
  if (result.error) throw new Error("Cannot execute fold-stdio binary " + bin + ": " + result.error.message);
  const text = String(result.stdout || "") + String(result.stderr || "");
  if (result.status !== 0 || !/fold-stdio|--port/i.test(text)) throw new Error(bin + " is not fold-stdio (fold-stdio --help failed).");
}

export function writePidFile(file, pids) {
  ensureDir(path.dirname(file));
  writeFileSync(file, JSON.stringify(pids, null, 2) + "\n");
}

export function removeFile(file) {
  try { unlinkSync(file); } catch { /* absent */ }
}