#!/usr/bin/env node
// scripts/test-starter.mjs - verify the bundled OpenXR starter index.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openIndex, fetchDoc, searchDocs, stats } from "../knowledge/lib.mjs";
import { createToolRegistry } from "../knowledge/tool-registry.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const index = path.join(root, "data", "openxr-starter.sqlite");
const metadata = JSON.parse(readFileSync(path.join(root, "data", "openxr-starter.json"), "utf8"));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const bytes = readFileSync(index);
const digest = createHash("sha256").update(bytes).digest("hex");
assert(digest === metadata.sha256, "starter index hash mismatch");
assert(metadata.license === "CC-BY-4.0", "starter license should be CC-BY-4.0");
console.log("PASS starter hash and license");

const db = openIndex(index);
try {
  const counts = stats(db);
  assert(counts.total === 1, "starter should contain 1 document, got " + counts.total);
  assert(counts.byNamespace.some((row) => row.namespace === "openxr" && row.n === 1), "starter namespace mismatch");
  console.log("PASS starter stats total=1");

  const rows = searchDocs(db, "xrCreateInstance", { limit: 1 });
  assert(rows.length === 1, "starter search returned no result");
  assert(String(rows[0].id).includes("openxr"), "starter result is not OpenXR");
  assert(String(rows[0].snippet).includes("xrCreateInstance"), "starter snippet missing API symbol");
  console.log("PASS starter search");

  const doc = fetchDoc(db, "openxr:man/html/openxr.html");
  assert(doc && String(doc.body).includes("xrCreateInstance"), "starter fetch missing API text");
  console.log("PASS starter fetch");

  const registry = createToolRegistry(db);
  const plan = registry.callTool("vr_plan", { project: "Starter VR app", targetPlatforms: ["pico"], teamSkills: ["unity"] });
  assert(Array.isArray(plan.candidates) && plan.candidates.length >= 3, "starter vr_plan missing candidates");
  console.log("PASS starter vr_plan");
  const toolchain = registry.callTool("vr_toolchain", { probe: false, projectRoot: root });
  assert(Array.isArray(toolchain.tools) && toolchain.tools.some((tool) => tool.id === "metavr"), "starter vr_toolchain missing");
  console.log("PASS starter vr_toolchain");
} finally {
  db.close();
}

console.log("RESULT: PASS");
