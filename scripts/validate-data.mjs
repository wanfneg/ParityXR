#!/usr/bin/env node
// scripts/validate-data.mjs - dependency-free validation of the curated playbooks.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function readJson(relative) {
  try {
    return JSON.parse(readFileSync(path.join(root, relative), "utf8"));
  } catch (error) {
    failures.push(relative + ": " + error.message);
    return null;
  }
}

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function uniqueIds(items, label) {
  const seen = new Set();
  for (const item of items || []) {
    assert(item && typeof item.id === "string" && item.id.length > 0, label + ": item without id");
    if (!item || !item.id) continue;
    assert(!seen.has(item.id), label + ": duplicate id " + item.id);
    seen.add(item.id);
  }
}

const pkg = readJson("package.json");
const playbook = readJson("data/vr-playbook.json");
const tooling = readJson("data/official-tooling.json");
const guides = readJson("data/official-guides.json");
const workflows = readJson("data/official-workflows.json");

if (pkg && playbook) assert(playbook.version === pkg.version, "vr-playbook.json version must match package.json");
if (pkg && tooling) assert(tooling.version === pkg.version, "official-tooling.json version must match package.json");
if (pkg && guides) assert(guides.version === pkg.version, "official-guides.json version must match package.json");
if (pkg && workflows) assert(workflows.version === pkg.version, "official-workflows.json version must match package.json");

if (playbook) {
  for (const [key, budget] of Object.entries(playbook.performanceBudgets || {})) {
    assert(budget.refreshRates && Object.keys(budget.refreshRates).length > 0, "performance budget " + key + " missing refreshRates");
    assert(Array.isArray(budget.notes) && budget.notes.length > 0, "performance budget " + key + " missing notes");
  }
  const dimensions = ["performance", "ecosystem", "iteration", "portability", "buildSize", "teamFit", "platformAccess"];
  for (const [key, platform] of Object.entries(playbook.platforms || {})) {
    for (const dimension of dimensions) {
      assert(platform.dimensions && platform.dimensions[dimension], "vr-playbook platform " + key + " missing dimension " + dimension);
    }
  }
  for (const [key, capability] of Object.entries(playbook.capabilities || {})) {
    assert(capability.title, "capability " + key + " missing title");
    assert(Array.isArray(capability.considerations) && capability.considerations.length > 0, "capability " + key + " missing considerations");
    assert(Array.isArray(capability.queries) && capability.queries.length > 0, "capability " + key + " missing queries");
  }
  for (const [key, items] of Object.entries(playbook.checklists || {})) {
    assert(Array.isArray(items) && items.length > 0, "checklist " + key + " is empty");
  }
  uniqueIds(playbook.troubleshooting, "troubleshooting");
  uniqueIds(playbook.migrations, "migrations");
}

if (tooling) {
  const toolIds = new Set(Object.keys(tooling.tools || {}));
  uniqueIds(tooling.routes, "routes");
  uniqueIds(tooling.tutorials, "tutorials");
  for (const route of tooling.routes || []) {
    assert(toolIds.has(route.tool) || route.tool === "tutorials", "route " + route.id + " references unknown tool " + route.tool);
    if (route.tool === "metavr" || route.tool === "iwsdk" || route.tool === "pico-cli") {
      const known = new Set(tooling.tools[route.tool].tools || []);
      for (const name of route.mcpTools || []) {
        if (String(name).includes(" ")) continue;
        assert(known.has(name), "route " + route.id + " references undeclared " + route.tool + " tool " + name);
      }
    }
  }
  for (const [key, tool] of Object.entries(tooling.tools || {})) {
    assert(tool.title, "tool " + key + " missing title");
    assert(tool.docs, "tool " + key + " missing docs");
  }
  assert(tooling.verification && Array.isArray(tooling.verification.rules), "verification rules missing");
}

if (guides) {
  const toolIds = new Set(Object.keys(tooling?.tools || {}));
  const aliases = { adb: "android-xr" };
  for (const key of Object.keys(guides.tools || {})) {
    assert(toolIds.has(aliases[key] || key), "guide " + key + " has no catalog tool");
    const guide = guides.tools[key];
    assert(Array.isArray(guide.steps) && guide.steps.length > 0, "guide " + key + " missing steps");
    assert(Array.isArray(guide.usage) && guide.usage.length > 0, "guide " + key + " missing usage");
  }
}

if (workflows) {
  uniqueIds(workflows.flows, "workflows");
  for (const flow of workflows.flows || []) {
    assert(Array.isArray(flow.steps) && flow.steps.length > 0, "flow " + flow.id + " missing steps");
    for (const step of flow.steps || []) {
      for (const field of ["stage", "title", "action", "officialTool", "doneWhen"]) {
        assert(step[field], "flow " + flow.id + " step " + step.title + " missing " + field);
      }
    }
  }
}

try {
  const { createToolRegistry } = await import("../knowledge/tool-registry.mjs");
  const registry = createToolRegistry(null);
  const names = registry.tools.map((tool) => tool.name);
  assert(new Set(names).size === names.length, "tool registry has duplicate names");
  assert(names.length === 20, "tool registry should expose 20 tools, got " + names.length);
  for (const name of ["docs_search", "docs_fetch", "vr_plan", "vr_guide", "vr_setup", "vr_verify", "vr_toolchain", "vr_learn", "vr_project_audit", "vr_doctor"]) {
    assert(names.includes(name), "tool registry missing " + name);
  }
  assert(Array.isArray(registry.prompts) && registry.prompts.length === 5, "prompt registry should expose 5 prompts");
  for (const name of ["vr-start", "vr-implement", "vr-debug", "vr-ship", "vr-verify"]) {
    assert(registry.prompts.some((prompt) => prompt.name === name), "prompt registry missing " + name);
  }
} catch (error) {
  failures.push("tool registry import: " + error.message);
}

if (failures.length) {
  console.error("FAILED:");
  for (const failure of failures) console.error("  - " + failure);
  process.exit(1);
}
console.log("RESULT: PASS");
