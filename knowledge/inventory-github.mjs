#!/usr/bin/env node
// knowledge/inventory-github.mjs - list official PICO/Meta repos with license metadata.
import { writeFileSync } from "node:fs";

const ORGS = ["Pico-Developer", "oculus-samples", "meta-quest"];
const UA = "ParityXR-inventory/0.1";

async function fetchPage(org, page) {
  const url = "https://api.github.com/orgs/" + org + "/repos?per_page=10&page=" + page + "&sort=updated";
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(org + " page " + page + ": HTTP " + res.status);
  return await res.json();
}

const repos = [];
const errors = [];
for (const org of ORGS) {
  for (let page = 1; page <= 20; page += 1) {
    try {
      const list = await fetchPage(org, page);
      if (!Array.isArray(list) || list.length === 0) break;
      for (const item of list) {
        repos.push({
          org: org,
          name: item.name,
          full_name: item.full_name,
          description: item.description || "",
          language: item.language || "",
          stars: item.stargazers_count || 0,
          archived: Boolean(item.archived),
          fork: Boolean(item.fork),
          default_branch: item.default_branch || "main",
          license_spdx: item.license ? item.license.spdx_id : null,
          license_name: item.license ? item.license.name : null,
          license_url: item.license ? item.license.url : null,
          updated_at: item.updated_at,
          pushed_at: item.pushed_at,
          size_kb: item.size,
          html_url: item.html_url,
        });
      }
      if (list.length < 10) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    } catch (error) {
      errors.push(String(error.message || error));
      break;
    }
  }
}
writeFileSync("knowledge/github-repos.json", JSON.stringify({ generatedAt: new Date().toISOString(), orgs: ORGS, repos, errors }, null, 2) + "\n");
const byOrg = {};
for (const r of repos) byOrg[r.org] = (byOrg[r.org] || 0) + 1;
const byLicense = {};
for (const r of repos) byLicense[r.license_spdx || "NONE"] = (byLicense[r.license_spdx || "NONE"] || 0) + 1;
console.log(JSON.stringify({ total: repos.length, byOrg, byLicense, errors }, null, 2));
