#!/usr/bin/env node
// knowledge/classify-licenses.mjs - conservative license gate for GitHub repos.
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "knowledge/github-repos.json";
const data = JSON.parse(readFileSync(FILE, "utf8"));
const STORE_SPDX = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD", "Unlicense", "CC0-1.0", "CC-BY-4.0"]);
const LINK_SPDX = new Set(["GPL-2.0", "GPL-3.0", "LGPL-2.1", "LGPL-3.0", "AGPL-3.0", "MPL-2.0"]);
const CANDIDATES = ["LICENSE", "LICENSE.md", "LICENSE.txt", "COPYING", "COPYING.md", "COPYING.txt"];
const UA = "ParityXR-license/0.1";

function classify(text) {
  const t = String(text || "").toLowerCase();
  if (/gnu affero general public license|agpl/.test(t)) return { mode: "link", id: "AGPL", evidence: "AGPL" };
  if (/gnu lesser general public license|lgpl/.test(t)) return { mode: "link", id: "LGPL", evidence: "LGPL" };
  if (/gnu general public license|gpl/.test(t)) return { mode: "link", id: "GPL", evidence: "GPL" };
  if (/mozilla public license/.test(t)) return { mode: "link", id: "MPL-2.0", evidence: "MPL" };
  if (/apache license/.test(t) && /version 2\.0/.test(t)) return { mode: "store", id: "Apache-2.0", evidence: "Apache-2.0" };
  if (/mit license/.test(t) || /permission is hereby granted, free of charge/.test(t)) return { mode: "store", id: "MIT", evidence: "MIT" };
  if (/redistribution and use in source and binary forms/.test(t)) return { mode: "store", id: "BSD", evidence: "BSD" };
  if (/isc license/.test(t) || /permission to use, copy, modify, and\/or distribute/.test(t)) return { mode: "store", id: "ISC", evidence: "ISC" };
  if (/zero-clause bsd|0bsd/.test(t)) return { mode: "store", id: "0BSD", evidence: "0BSD" };
  if (/cc0 1\.0|creative commons zero/.test(t)) return { mode: "store", id: "CC0-1.0", evidence: "CC0" };
  if (/creative commons attribution/.test(t)) return { mode: "store", id: "CC-BY", evidence: "CC-BY" };
  if (/unlicense|free and unencumbered software/.test(t)) return { mode: "store", id: "Unlicense", evidence: "Unlicense" };
  return { mode: "link", id: "Unknown", evidence: "unrecognized license" };
}

async function findLicense(repo) {
  for (const name of CANDIDATES) {
    const url = "https://raw.githubusercontent.com/" + repo.full_name + "/" + repo.default_branch + "/" + name;
    try {
      const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20000) });
      if (res.ok) return { name, url, text: await res.text() };
      if (res.status === 404) continue;
    } catch (error) { /* try next */ }
  }
  return null;
}

const results = [];
let cursor = 0;
async function worker() {
  while (cursor < data.repos.length) {
    const index = cursor;
    cursor += 1;
    const repo = data.repos[index];
    if (STORE_SPDX.has(repo.license_spdx)) {
      results[index] = { mode: "store", id: repo.license_spdx, evidence: "SPDX: " + repo.license_spdx, file: null };
    } else if (LINK_SPDX.has(repo.license_spdx)) {
      results[index] = { mode: "link", id: repo.license_spdx, evidence: "SPDX: " + repo.license_spdx, file: null };
    } else {
      const found = await findLicense(repo);
      if (!found) results[index] = { mode: "link", id: "NONE", evidence: "no license file", file: null };
      else {
        const c = classify(found.text);
        results[index] = { mode: c.mode, id: c.id, evidence: c.evidence, file: found.name, url: found.url };
      }
    }
  }
}
await Promise.all([worker(), worker(), worker(), worker(), worker()]);
const updated = data.repos.map((repo, index) => Object.assign({}, repo, {
  license_mode: results[index].mode,
  license_detected: results[index].id,
  license_evidence: results[index].evidence,
  license_file: results[index].file,
  license_text_url: results[index].url || null,
}));
const store = updated.filter((r) => r.license_mode === "store");
const link = updated.filter((r) => r.license_mode === "link");
writeFileSync(FILE, JSON.stringify({ generatedAt: new Date().toISOString(), orgs: data.orgs, repos: updated, errors: data.errors }, null, 2) + "\n");
const lines = ["# GitHub 授权分级报告", "", "> 基于 SPDX 与 LICENSE 文本的保守分类；不是法律意见。", "", "## 汇总", "", "| 模式 | 数量 | 含义 |", "|---|---:|---|", "| store | " + store.length + " | 可本地保存全文（MIT/Apache/BSD/ISC/0BSD/CC0/CC-BY/Unlicense） |", "| link | " + link.length + " | 不保存全文，只存元数据 + 链接 |", "", "## link-only 仓库", "", "| 仓库 | SPDX/识别 | 证据 |", "|---|---|---|"];
for (const r of link) lines.push("| " + r.full_name + " | " + (r.license_detected || r.license_spdx || "NONE") + " | " + r.license_evidence + " |");
lines.push("", "## 需要人工确认", "", "- NOASSERTION 但文本可识别为 MIT/Apache 的仓库已按文本归入 store；请抽查。", "- GPL/LGPL/AGPL/MPL、无 LICENSE、未知文本一律 link-only。", "- 公开可读不等于可再分发；对外产品仍需法务确认。", "");
writeFileSync("knowledge/license-report.md", lines.join("\n"));
console.log(JSON.stringify({ total: updated.length, store: store.length, link: link.length, linkSamples: link.slice(0, 20).map((r) => r.full_name) }, null, 2));
