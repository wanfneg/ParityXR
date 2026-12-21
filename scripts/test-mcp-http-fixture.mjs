#!/usr/bin/env node
// scripts/test-mcp-http-fixture.mjs - HTTP MCP smoke test against the synthetic fixture.
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = path.join(root, "knowledge", "http-server.mjs");
const index = path.join(root, "test", "fixtures", "index.sqlite");
const token = "fixture-token";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => resolve(address.port));
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth(base, timeoutMs = 15000) {
  const started = Date.now();
  let lastError;
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(base + "/health");
      if (response.ok) return response;
      lastError = new Error("health HTTP " + response.status);
    } catch (error) {
      lastError = error;
    }
    await sleep(150);
  }
  throw lastError || new Error("health timeout");
}

const port = await freePort();
const base = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, [server, "--index", index, "--port", String(port)], {
  env: Object.assign({}, process.env, { PARITYXR_AUTH_TOKEN: token }),
  stdio: ["ignore", "ignore", "pipe"],
});

function rpcBody(method, params) {
  return JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method,
    params,
  });
}

try {
  await waitForHealth(base);

  const health = await fetch(base + "/health");
  const healthBody = await health.json();
  assert(health.status === 200, "health status " + health.status);
  assert(healthBody.service === "parityxr", "unexpected health service " + healthBody.service);
  assert(healthBody.docs === 4, "health docs should be 4, got " + healthBody.docs);
  console.log("PASS /health docs=4");

  const initBody = rpcBody("initialize", {
    protocolVersion: "2026-07-28",
    capabilities: {},
    clientInfo: { name: "parityxr-http-fixture", version: "0.1.0" },
  });

  const unauthorized = await fetch(base + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: initBody,
  });
  assert(unauthorized.status === 401, "expected 401 without token, got " + unauthorized.status);
  console.log("PASS 401 without token");

  const init = await fetch(base + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
    },
    body: initBody,
  });
  assert(init.status === 200, "expected 200 with token, got " + init.status);
  const initResult = await init.json();
  assert(initResult.result?.serverInfo?.name === "parityxr", "unexpected server name");
  assert(String(initResult.result?.instructions || "").includes("vr_plan"), "instructions should route to vr_plan");
  console.log("PASS initialize with token");

  const list = await fetch(base + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
    },
    body: rpcBody("tools/list", {}),
  });
  const listResult = await list.json();
  assert(Array.isArray(listResult.result?.tools) && listResult.result.tools.length === 20, "expected 20 tools");
  console.log("PASS tools/list 20 tools");

  const promptList = await fetch(base + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
    },
    body: rpcBody("prompts/list", {}),
  });
  const promptResult = await promptList.json();
  assert(Array.isArray(promptResult.result?.prompts) && promptResult.result.prompts.length === 5, "expected 5 prompts over HTTP");
  console.log("PASS prompts/list over HTTP");

  const vrCall = await fetch(base + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
    },
    body: rpcBody("tools/call", {
      name: "vr_plan",
      arguments: { project: "Build a VR training app", targetPlatforms: ["pico"], teamSkills: ["unity"] },
    }),
  });
  const vrResult = await vrCall.json();
  const vrText = (vrResult.result?.content || []).find((item) => item.type === "text")?.text || "{}";
  const vrPlan = JSON.parse(vrText);
  assert(Array.isArray(vrPlan.candidates) && vrPlan.candidates.length >= 3, "vr_plan HTTP structure missing");
  console.log("PASS vr_plan over HTTP");

  const verifyCall = await fetch(base + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
    },
    body: rpcBody("tools/call", {
      name: "vr_verify",
      arguments: { claim: "Meta passthrough is supported", platform: "meta-quest" },
    }),
  });
  const verifyResult = await verifyCall.json();
  const verifyText = (verifyResult.result?.content || []).find((item) => item.type === "text")?.text || "{}";
  const verifyData = JSON.parse(verifyText);
  assert(verifyData.status === "official-required" && verifyData.mustCall?.length > 0, "vr_verify HTTP structure missing");
  console.log("PASS vr_verify over HTTP");

  const getMcp = await fetch(base + "/mcp", {
    method: "GET",
    headers: { authorization: "Bearer " + token },
  });
  assert(getMcp.status === 405, "expected 405 for GET /mcp, got " + getMcp.status);
  console.log("PASS GET /mcp 405");

  console.log("RESULT: PASS");
} catch (error) {
  console.error("RESULT: FAIL - " + (error.message || error));
  process.exitCode = 1;
} finally {
  child.kill();
  await new Promise((resolve) => {
    child.once("exit", resolve);
    setTimeout(resolve, 2000);
  });
}
