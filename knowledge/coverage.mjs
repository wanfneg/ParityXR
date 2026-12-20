#!/usr/bin/env node
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

function readEntries() {
  const files = readdirSync("knowledge").filter((name) => /^manifest.*\.jsonl$/.test(name));
  const entries = [];
  for (const file of files) {
    const lines = readFileSync(path.join("knowledge", file), "utf8").split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      try { entries.push(JSON.parse(line)); } catch (error) { /* skip */ }
    }
  }
  return entries;
}

async function openxrInventory() {
  try {
    const res = await fetch("https://api.github.com/repos/KhronosGroup/OpenXR-Docs/git/trees/main?recursive=1", {
      headers: { "user-agent": "ParityXR-coverage/0.1", accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    return json.tree
      .filter((item) => item.path.startsWith("specification/sources/chapters") && item.path.endsWith(".adoc"))
      .map((item) => item.path.replace("specification/sources/", ""));
  } catch (error) {
    try {
      const local = JSON.parse(readFileSync("knowledge/openxr-inventory.json", "utf8"));
      return local.paths;
    } catch (localError) {
      return { error: String(error.message || error) };
    }
  }
}

const entries = readEntries();
let github = { total: 0, store: 0, link: 0, indexed: 0 };
try {
  const g = JSON.parse(readFileSync("knowledge/github-repos.json", "utf8"));
  github.total = g.repos.length;
  github.store = g.repos.filter((r) => r.license_mode === "store").length;
  github.link = g.repos.filter((r) => r.license_mode === "link").length;
  github.indexed = new Set(entries.filter((e) => e.source === "github").map((e) => e.repo)).size;
} catch (error) { /* inventory absent */ }
const githubEntries = entries.filter((e) => e.source === "github");
github.contentEntries = githubEntries.length;
const openxrEntries = entries.filter((e) => e.source === "khronos");
const picoEntries = entries.filter((e) => e.source === "pico");
const metaEntries = entries.filter((e) => e.source === "meta");
const inv = await openxrInventory();
const present = new Set(openxrEntries.map((e) => e.path));
const openxr = { expected: null, present: openxrEntries.length };
if (Array.isArray(inv)) {
  const core = inv.filter((p) => !p.includes("/extensions/"));
  const ext = inv.filter((p) => p.includes("/extensions/"));
  const missingCore = core.filter((p) => !present.has(p));
  const missingExt = ext.filter((p) => !present.has(p));
  openxr.expected = inv.length;
  openxr.coreExpected = core.length;
  openxr.corePresent = core.filter((p) => present.has(p)).length;
  openxr.extExpected = ext.length;
  openxr.extPresent = ext.filter((p) => present.has(p)).length;
  openxr.missingCore = missingCore;
  openxr.missingExtCount = missingExt.length;
  openxr.missingExtSample = missingExt.slice(0, 20);
  openxr.chaptersPresent = openxr.corePresent + openxr.extPresent;
  openxr.chaptersExpected = openxr.coreExpected + openxr.extExpected;
  openxr.manPages = openxrEntries.filter((e) => String(e.path || "").startsWith("man/")).length;
  openxr.coverage = Math.round((openxr.chaptersPresent / openxr.chaptersExpected) * 1000) / 10;
} else {
  openxr.inventoryError = inv.error;
}
const picoByEngine = {};
for (const e of picoEntries) picoByEngine[e.engine] = (picoByEngine[e.engine] || 0) + 1;
const picoVersions = {};
for (const e of picoEntries) picoVersions[e.version || "unknown"] = (picoVersions[e.version || "unknown"] || 0) + 1;
const androidEntries = entries.filter((e) => e.namespace === "android");
const otherEntries = entries.filter((e) => e.source === "godot-xr" || e.source === "webspatial");
const report = {
  builtAt: new Date().toISOString(),
  openxr,
  pico: { present: picoEntries.length, byEngine: picoByEngine, versions: picoVersions, fullTree: "unknown" },
  meta: { present: metaEntries.length, fullTree: "unknown" },
  android: { present: androidEntries.length },
  other: { present: otherEntries.length, sources: otherEntries.map((e) => e.source) },
  github,
  overall: "partial",
  note: "Counts are local corpus vs known/unknown source inventories. This is not a completeness guarantee.",
};
writeFileSync("knowledge/coverage.json", JSON.stringify(report, null, 2) + "\n");
const lines = [];
lines.push("# 语料覆盖报告");
lines.push("");
lines.push("> 生成时间：" + report.builtAt);
lines.push("> 结论：**partial**。这不是全量镜像，不能保证完整。");
lines.push("");
lines.push("## 总览");
lines.push("");
lines.push("| 来源 | 已入库 | 已知预期 | 覆盖率 | 说明 |");
lines.push("|---|---:|---:|---:|---|");
lines.push("| OpenXR chapters/extensions | " + (openxr.chaptersPresent === undefined ? openxr.present : openxr.chaptersPresent) + " | " + (openxr.chaptersExpected === undefined ? "未知" : openxr.chaptersExpected) + " | " + (openxr.coverage === undefined ? "未知" : openxr.coverage + "%") + " | 另有 " + (openxr.manPages === undefined ? "?" : openxr.manPages) + " 篇 man/ 条目 |");
lines.push("| PICO | " + picoEntries.length + " | 未知 | 未知 | 门户文档树未完整枚举 |");
lines.push("| Meta 文档站 | " + metaEntries.length + " | 未知 | 未知 | 已按 sitemap 抓取，见 META.md |");
lines.push("| Android 平台 | " + androidEntries.length + " | 未知 | 未知 | 官方平台页面 |");
lines.push("| Godot / WebSpatial | " + otherEntries.length + " | " + otherEntries.length + " | 100% | 各 1 篇外部来源 |");
lines.push("| GitHub 仓库 | " + github.indexed + " | " + github.total + " | " + (github.total ? Math.round((github.indexed / github.total) * 1000) / 10 + "%" : "0%") + " | store " + github.store + " / link-only " + github.link + " |");
lines.push("");
lines.push("## OpenXR");
lines.push("");
lines.push("- 核心章节：" + openxr.corePresent + "/" + openxr.coreExpected);
lines.push("- 扩展：" + openxr.extPresent + "/" + openxr.extExpected);
lines.push("");
lines.push("缺失核心章节：");
lines.push("");
for (const p of openxr.missingCore || []) lines.push("- " + p);
lines.push("");
lines.push("缺失扩展数量：" + (openxr.missingExtCount === undefined ? "未知" : openxr.missingExtCount));
lines.push("");
lines.push("## PICO");
lines.push("");
lines.push("| 路径 | 篇数 |");
lines.push("|---|---:|");
for (const [key, value] of Object.entries(picoByEngine)) lines.push("| " + key + " | " + value + " |");
lines.push("");
lines.push("## 人工复核");
lines.push("");
lines.push("- 是否需要人工复核：**需要**，但不是逐页读。");
lines.push("- 复核范围：文档范围、版本、授权、覆盖缺口、关键结论。");
lines.push("- 详见 [REVIEW.md](REVIEW.md)。");
lines.push("");
writeFileSync("knowledge/coverage.md", lines.join("\n"));
console.log(JSON.stringify(report, null, 2));
