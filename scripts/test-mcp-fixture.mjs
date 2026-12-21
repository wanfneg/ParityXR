#!/usr/bin/env node
// scripts/test-mcp-fixture.mjs - stdio MCP smoke test against the synthetic fixture.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = path.join(root, "knowledge", "mcp-server.mjs");
const index = path.join(root, "test", "fixtures", "index.sqlite");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function textOf(result) {
  return (result && result.content ? result.content.find((c) => c.type === "text") : null)?.text || "";
}

function checkMissingIndex() {
  const missing = spawnSync(process.execPath, [server, "--index", path.join(root, "test", "fixtures", "missing.sqlite")], {
    encoding: "utf8",
    timeout: 15000,
  });
  assert(missing.status === 1, "missing index should exit 1, got " + missing.status);
  assert(String(missing.stderr).includes("Index not found"), "missing index should explain the problem");
  console.log("PASS missing index error");
}

const child = spawn(process.execPath, [server, "--index", index], { stdio: ["pipe", "pipe", "inherit"] });
const rl = readline.createInterface({ input: child.stdout });
let nextId = 1;
const pending = new Map();

rl.on("line", (line) => {
  let message;
  try { message = JSON.parse(line); } catch { return; }
  if (message.id == null || !pending.has(message.id)) return;
  const item = pending.get(message.id);
  clearTimeout(item.timer);
  pending.delete(message.id);
  if (message.error) item.reject(new Error(message.error.message || "MCP error"));
  else item.resolve(message.result);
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

try {
  checkMissingIndex();

  const init = await call("initialize", {
    protocolVersion: "2026-07-28",
    capabilities: {},
    clientInfo: { name: "parityxr-fixture", version: "0.1.0" },
  });
  assert(init.protocolVersion === "2026-07-28", "protocol version mismatch: " + init.protocolVersion);
  assert(init.serverInfo && init.serverInfo.name === "parityxr", "unexpected server name: " + init.serverInfo?.name);
  assert(String(init.instructions || "").includes("vr_plan"), "instructions should route to vr_plan");
  assert(String(init.instructions || "").includes("vr_troubleshoot"), "instructions should route to vr_troubleshoot");
  assert(String(init.instructions || "").includes("vr_learn"), "instructions should route to vr_learn");
  assert(String(init.instructions || "").includes("vr_project_audit"), "instructions should route to vr_project_audit");
  notify("notifications/initialized");
  console.log("PASS initialize " + init.protocolVersion);

  const list = await call("tools/list", {});
  const names = (list.tools || []).map((tool) => tool.name);
  assert(names.length === 20, "expected 20 tools, got " + names.length);
  for (const name of ["docs_search", "meta_docs_search", "pico_docs_search", "openxr_docs_search", "docs_fetch", "docs_stats", "vr_plan", "vr_capabilities", "vr_compare", "vr_checklist", "vr_troubleshoot", "vr_compatibility", "vr_migration", "vr_toolchain", "vr_guide", "vr_setup", "vr_verify", "vr_learn", "vr_project_audit", "vr_doctor"]) {
    assert(names.includes(name), "missing tool " + name);
  }
  console.log("PASS tools/list 20 tools");
  const doctor = JSON.parse(textOf(await call("tools/call", { name: "vr_doctor", arguments: { probe: false } })));
  assert(doctor.status === "ok" && doctor.package.tools === 20, "vr_doctor status/count mismatch");
  assert(doctor.checks.some((check) => check.id === "index.docs"), "vr_doctor index check missing");
  console.log("PASS vr_doctor");

  const prompts = await call("prompts/list", {});
  assert(Array.isArray(prompts.prompts) && prompts.prompts.length === 5, "expected 5 prompts");
  const prompt = await call("prompts/get", { name: "vr-implement", arguments: { goal: "hand tracking", platform: "pico", engine: "unity" } });
  assert(String(prompt.messages?.[0]?.content?.text || "").includes("vr_guide"), "vr-implement prompt missing vr_guide");
  console.log("PASS prompts/list and prompts/get");

  const stats = JSON.parse(textOf(await call("tools/call", { name: "docs_stats", arguments: {} })));
  assert(stats.total === 4, "fixture should contain 4 docs, got " + stats.total);
  const namespaces = new Map((stats.byNamespace || []).map((row) => [row.namespace, row.n]));
  for (const namespace of ["meta", "pico", "openxr", "android"]) {
    assert(namespaces.get(namespace) === 1, "missing fixture namespace " + namespace);
  }
  console.log("PASS docs_stats total=4");

  const search = JSON.parse(textOf(await call("tools/call", {
    name: "docs_search",
    arguments: { query: "sample fixture", limit: 10 },
  })));
  assert(Array.isArray(search) && search.length === 4, "expected 4 fixture search hits, got " + search.length);
  console.log("PASS docs_search");

  const filtered = JSON.parse(textOf(await call("tools/call", {
    name: "docs_search",
    arguments: { query: "sample marker", namespace: "meta", limit: 10 },
  })));
  assert(Array.isArray(filtered) && filtered.length === 1 && filtered[0].namespace === "meta", "namespace filter failed");
  console.log("PASS docs_search namespace filter");

  const fetched = JSON.parse(textOf(await call("tools/call", {
    name: "docs_fetch",
    arguments: { key: "fixture:openxr:sample" },
  })));
  assert(String(fetched.body || "").includes("XR_SAMPLE_FLAG_FIXTURE"), "docs_fetch body missing fixture marker");
  const boundedFetch = JSON.parse(textOf(await call("tools/call", {
    name: "docs_fetch",
    arguments: { key: "fixture:openxr:sample", maxChars: 120, offset: 0 },
  })));
  assert(boundedFetch.totalChars > 0 && boundedFetch.maxChars >= 1000, "docs_fetch boundary fields missing");
  const missingKey = await call("tools/call", { name: "docs_fetch", arguments: {} });
  assert(missingKey.isError === true, "docs_fetch missing key should be an error");
  const pastEnd = await call("tools/call", { name: "docs_fetch", arguments: { key: "fixture:openxr:sample", offset: 999999 } });
  assert(pastEnd.isError === true, "docs_fetch past-end offset should be an error");
  console.log("PASS docs_fetch body and boundary fields");

  const plan = JSON.parse(textOf(await call("tools/call", {
    name: "vr_plan",
    arguments: { project: "Build a hand-tracked VR training app", targetPlatforms: ["Quest"], teamSkills: ["unity"], features: ["hand tracking"] },
  })));
  assert(Array.isArray(plan.candidates) && plan.candidates.length >= 3, "vr_plan candidates missing");
  assert(Array.isArray(plan.nextTools) && plan.nextTools.includes("vr_capabilities"), "vr_plan nextTools missing");
  const visionPlan = JSON.parse(textOf(await call("tools/call", {
    name: "vr_plan",
    arguments: { project: "Build a visionOS spatial app", targetPlatforms: ["visionos"], teamSkills: ["swift", "swiftui"] },
  })));
  assert(visionPlan.recommendation?.engine === "visionos-native", "vr_plan visionOS recommendation missing");
  assert(visionPlan.performanceBudget?.status === "curated", "vr_plan visionOS performance budget missing");
  console.log("PASS vr_plan");

  const capability = JSON.parse(textOf(await call("tools/call", {
    name: "vr_capabilities",
    arguments: { feature: "hand tracking", platform: "pico" },
  })));
  assert(capability.status === "check-docs" && Array.isArray(capability.questions), "vr_capabilities structure missing");
  console.log("PASS vr_capabilities");

  const comparison = JSON.parse(textOf(await call("tools/call", {
    name: "vr_compare",
    arguments: { options: ["unity", "unreal"] },
  })));
  assert(Array.isArray(comparison.options) && comparison.options.length === 2, "vr_compare options missing");
  const platformComparison = JSON.parse(textOf(await call("tools/call", {
    name: "vr_compare",
    arguments: { options: ["PICO", "PCVR"] },
  })));
  assert(platformComparison.options?.[0]?.id === "pico" && platformComparison.options?.[1]?.id === "pcvr", "vr_compare platform resolution failed");
  assert(platformComparison.options[0].values.performance !== platformComparison.options[1].values.performance, "vr_compare platform dimensions are not distinct");
  console.log("PASS vr_compare platform aliases and dimensions");

  const checklist = JSON.parse(textOf(await call("tools/call", {
    name: "vr_checklist",
    arguments: { stage: "performance", platform: "meta-quest" },
  })));
  assert(checklist.sections?.[0]?.stage === "performance" && checklist.sections[0].items.length > 0, "vr_checklist stage missing");
  assert(checklist.performanceBudget?.status === "curated" && checklist.performanceBudget.refreshRates["90"] === "11.1 ms", "vr_checklist performance budget missing");
  const gameChecklist = JSON.parse(textOf(await call("tools/call", {
    name: "vr_checklist",
    arguments: { stage: "gameplay", platform: "meta-quest" },
  })));
  assert(gameChecklist.sections?.[0]?.stage === "gameplay", "vr_checklist gameplay stage missing");
  const visionChecklist = JSON.parse(textOf(await call("tools/call", {
    name: "vr_checklist",
    arguments: { stage: "visionos", platform: "visionos" },
  })));
  assert(visionChecklist.sections?.[0]?.stage === "visionos", "vr_checklist visionOS stage missing");
  console.log("PASS vr_checklist");

  const gameCapability = JSON.parse(textOf(await call("tools/call", {
    name: "vr_capabilities",
    arguments: { feature: "multiplayer networking", platform: "meta-quest" },
  })));
  assert(gameCapability.capability?.id === "networking", "vr_capabilities game capability missing");
  console.log("PASS vr_capabilities game capability");

  const troubleshoot = JSON.parse(textOf(await call("tools/call", {
    name: "vr_troubleshoot",
    arguments: { symptom: "black screen", platform: "meta-quest" },
  })));
  assert(troubleshoot.matchedIssue?.id === "black-screen" && Array.isArray(troubleshoot.checks), "vr_troubleshoot match missing");
  console.log("PASS vr_troubleshoot");

  const compatibility = JSON.parse(textOf(await call("tools/call", {
    name: "vr_compatibility",
    arguments: { component: "openxr" },
  })));
  assert(compatibility.status === "verify" && Array.isArray(compatibility.checks), "vr_compatibility structure missing");
  console.log("PASS vr_compatibility");

  const migration = JSON.parse(textOf(await call("tools/call", {
    name: "vr_migration",
    arguments: { from: "unreal", to: "unity" },
  })));
  assert(migration.route?.matched === "direct" && Array.isArray(migration.phases), "vr_migration route missing");
  console.log("PASS vr_migration");

  const migrationAlias = JSON.parse(textOf(await call("tools/call", {
    name: "vr_migration",
    arguments: { from: "Quest", to: "PICO" },
  })));
  assert(migrationAlias.route?.matched === "direct", "vr_migration alias route missing");
  const reverseMigration = JSON.parse(textOf(await call("tools/call", {
    name: "vr_migration",
    arguments: { from: "standalone", to: "pcvr" },
  })));
  assert(reverseMigration.route?.matched === "reverse" && reverseMigration.phases.length === 6, "vr_migration reverse handling failed");
  console.log("PASS vr_migration aliases and reverse");

  const toolchain = JSON.parse(textOf(await call("tools/call", {
    name: "vr_toolchain",
    arguments: { projectRoot: root, platform: "pico", task: "PICO knowledge query", probe: false },
  })));
  assert(Array.isArray(toolchain.tools) && toolchain.tools.some((tool) => tool.id === "pico-cli"), "vr_toolchain tools missing");
  assert(toolchain.routes?.some((route) => route.id === "pico-knowledge"), "vr_toolchain route missing");
  const symptomToolchain = JSON.parse(textOf(await call("tools/call", {
    name: "vr_toolchain",
    arguments: { task: "black screen", platform: "meta-quest", probe: false },
  })));
  assert(symptomToolchain.routes?.length > 0, "vr_toolchain symptom route missing");
  const visionosToolchain = JSON.parse(textOf(await call("tools/call", {
    name: "vr_toolchain",
    arguments: { task: "visionOS SwiftUI app", platform: "visionos", probe: false },
  })));
  assert(visionosToolchain.routes?.some((route) => route.id === "visionos-toolchain"), "visionOS toolchain route missing");
  console.log("PASS vr_toolchain");

  const guide = JSON.parse(textOf(await call("tools/call", {
    name: "vr_guide",
    arguments: { goal: "Add hand tracking to a PICO Unity project", platform: "pico", engine: "unity", probe: false },
  })));
  assert(guide.flow?.id === "pico-unity-hand-tracking", "vr_guide flow mismatch: " + guide.flow?.id);
  assert(Array.isArray(guide.workflow) && guide.workflow.length >= 4, "vr_guide workflow missing");
  assert(guide.workflow.some((step) => step.officialTool.includes("pico-dev-knowledge")), "vr_guide official tool missing");
  const multiplayerGuide = JSON.parse(textOf(await call("tools/call", {
    name: "vr_guide",
    arguments: { goal: "Implement VR multiplayer networking", platform: "meta-quest", engine: "unity", probe: false },
  })));
  assert(multiplayerGuide.flow?.id === "multiplayer", "vr_guide multiplayer flow mismatch: " + multiplayerGuide.flow?.id);
  const visionosGuide = JSON.parse(textOf(await call("tools/call", {
    name: "vr_guide",
    arguments: { goal: "Build a visionOS spatial UI app", platform: "visionos", engine: "visionos-native", probe: false },
  })));
  assert(visionosGuide.flow?.id === "visionos-app", "vr_guide visionOS flow mismatch: " + visionosGuide.flow?.id);
  assert(visionosGuide.routes?.some((route) => route.id === "visionos-toolchain"), "vr_guide visionOS route missing");
  const badStage = JSON.parse(textOf(await call("tools/call", {
    name: "vr_guide",
    arguments: { goal: "Add hand tracking to a PICO Unity project", platform: "pico", engine: "unity", stage: "not-a-stage", probe: false },
  })));
  assert(badStage.stageError && badStage.workflow.length > 0, "vr_guide stage error missing");
  console.log("PASS vr_guide");

  const setup = JSON.parse(textOf(await call("tools/call", {
    name: "vr_setup",
    arguments: { tool: "pico-cli", client: "claude-desktop", probe: false },
  })));
  assert(Array.isArray(setup.steps) && setup.steps.length > 0, "vr_setup steps missing");
  assert(setup.steps.some((step) => step.title.includes("setup")), "vr_setup setup step missing");
  const picoEntry = setup.clientConfig?.config?.mcpServers?.["pico-dev-knowledge"];
  assert(picoEntry?.command === "pico-cli" && picoEntry.args?.join(" ") === "knowledge server", "vr_setup client config missing");
  const claudeHttp = JSON.parse(textOf(await call("tools/call", {
    name: "vr_setup",
    arguments: { tool: "unreal-mcp", client: "claude-desktop", probe: false },
  })));
  assert(claudeHttp.clientConfig?.status === "manual" && !claudeHttp.clientConfig?.config?.mcpServers?.url, "Claude Desktop HTTP config should be manual");
  const adbSetup = JSON.parse(textOf(await call("tools/call", {
    name: "vr_setup",
    arguments: { tool: "adb", probe: false },
  })));
  assert(adbSetup.readiness?.id === "adb" && adbSetup.docs, "vr_setup adb readiness or docs missing");
  const xcodeSetup = JSON.parse(textOf(await call("tools/call", {
    name: "vr_setup",
    arguments: { tool: "xcode", probe: false },
  })));
  assert(xcodeSetup.readiness?.id === "xcode" && xcodeSetup.steps.some((step) => step.title.includes("Xcode")), "vr_setup xcode guide missing");
  console.log("PASS vr_setup");

  const verify = JSON.parse(textOf(await call("tools/call", {
    name: "vr_verify",
    arguments: { claim: "PICO hand tracking is supported", platform: "pico" },
  })));
  assert(verify.status === "official-required", "vr_verify should require official evidence");
  assert(verify.mustCall?.includes("pico-dev-knowledge.query_graph"), "vr_verify official tool missing");
  const unrelated = JSON.parse(textOf(await call("tools/call", {
    name: "vr_verify",
    arguments: { claim: "the sky is blue", platform: "pico" },
  })));
  assert(unrelated.status !== "official-required", "vr_verify should not route unrelated claims to official tooling");
  const openxrClaim = JSON.parse(textOf(await call("tools/call", {
    name: "vr_verify",
    arguments: { claim: "OpenXR XrSwapchainCreateInfo", platform: "pcvr" },
  })));
  assert(openxrClaim.status === "local-evidence-only", "OpenXR spec claims should be local-evidence-only");
  console.log("PASS vr_verify");

  const learn = JSON.parse(textOf(await call("tools/call", {
    name: "vr_learn",
    arguments: { platform: "pico", engine: "unity" },
  })));
  assert(Array.isArray(learn.steps) && learn.steps.length > 0, "vr_learn steps missing");
  console.log("PASS vr_learn");

  const auditRoot = mkdtempSync(path.join(os.tmpdir(), "parityxr-audit-"));
  try {
    mkdirSync(path.join(auditRoot, "ProjectSettings"), { recursive: true });
    mkdirSync(path.join(auditRoot, "Packages"), { recursive: true });
    writeFileSync(path.join(auditRoot, "ProjectSettings", "ProjectVersion.txt"), "m_EditorVersion: 6000.0.66f2\n");
    writeFileSync(path.join(auditRoot, "Packages", "manifest.json"), JSON.stringify({ dependencies: { "com.unity.ai.assistant": "2.0.0", "com.unity.xr.openxr": "1.14.0" } }));
    const audit = JSON.parse(textOf(await call("tools/call", {
      name: "vr_project_audit",
      arguments: { projectRoot: auditRoot },
    })));
    assert(audit.project?.detected?.unity === true, "vr_project_audit did not detect Unity");
    assert(Array.isArray(audit.routes), "vr_project_audit routes missing");
    const projectToolchain = JSON.parse(textOf(await call("tools/call", {
      name: "vr_toolchain",
      arguments: { projectRoot: auditRoot, probe: false },
    })));
    const unityState = projectToolchain.tools.find((tool) => tool.id === "unity-mcp");
    assert(unityState?.installed === true && unityState.status === "project-ready", "vr_toolchain Unity package state wrong");
    assert(projectToolchain.status === "project-ready", "vr_toolchain should report project-ready when probes are skipped");
    console.log("PASS vr_toolchain project state");

    const fileAudit = await call("tools/call", {
      name: "vr_project_audit",
      arguments: { projectRoot: path.join(auditRoot, "Packages", "manifest.json") },
    });
    assert(fileAudit.isError === true, "vr_project_audit should reject a file path");

    const unrealRoot = mkdtempSync(path.join(os.tmpdir(), "parityxr-unreal-"));
    try {
      writeFileSync(path.join(unrealRoot, "MyGame.uproject"), JSON.stringify({ FileVersion: 3, Plugins: [] }));
      const unrealAudit = JSON.parse(textOf(await call("tools/call", {
        name: "vr_project_audit",
        arguments: { projectRoot: unrealRoot },
      })));
      assert(unrealAudit.project?.detected?.unreal === true, "vr_project_audit did not detect Unreal");
      assert(unrealAudit.missing.some((item) => item.id === "unreal-mcp-plugin"), "vr_project_audit missed Unreal MCP plugin gap");
      console.log("PASS vr_project_audit unreal gap");
    } finally {
      rmSync(unrealRoot, { recursive: true, force: true });
    }
  } finally {
    rmSync(auditRoot, { recursive: true, force: true });
  }

  const unknown = await call("tools/call", { name: "no_such_tool", arguments: {} });
  assert(unknown.isError === true, "unknown tool should be isError");
  console.log("PASS unknown tool error");

  child.stdin.end();
  await new Promise((resolve) => child.once("exit", resolve));
  console.log("RESULT: PASS");
} catch (error) {
  child.kill();
  console.error("RESULT: FAIL - " + (error.message || error));
  process.exitCode = 1;
}
