#!/usr/bin/env node
// knowledge/crawl-github.mjs - index official PICO/Meta repos under a license gate.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const REPO_FILE = "knowledge/github-repos.json";
const WORK = path.resolve(".work/github");
const CORPUS = path.resolve("knowledge/corpus");
const MANIFEST = path.resolve("knowledge/manifest-github.jsonl");
const UA = "ParityXR-github/0.1";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else { out[key] = next; i += 1; }
  }
  return out;
}

function git(args, cwd, encoding) {
  return execFileSync("git", args, {
    cwd: cwd,
    encoding: encoding || "utf8",
    timeout: 180000,
    maxBuffer: 64 * 1024 * 1024,
    env: Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: "0" }),
  });
}

function engineFor(repo) {
  const n = (repo.name + " " + repo.description).toLowerCase();
  if (/unity/.test(n)) return "unity";
  if (/unreal/.test(n)) return "unreal";
  if (/spatial/.test(n)) return "spatial";
  if (/emulator/.test(n)) return "emulator";
  if (/mcp|skill|agent/.test(n)) return "ai";
  if (/tool|profil|debug/.test(n)) return "tool";
  if (/sample|demo|showcase/.test(n)) return "samples";
  return "repo";
}

function namespaceFor(repo) {
  return repo.org === "Pico-Developer" ? "pico" : "meta";
}

function frontmatter(fields) {
  const lines = ["---"];
  for (const [key, value] of Object.entries(fields)) {
    lines.push(key + ": " + JSON.stringify(value === undefined || value === null ? "" : String(value)));
  }
  lines.push("---", "");
  return lines.join("\n");
}

function sanitize(file) {
  return file.replace(/[:*?"<>|]/g, "_");
}

function selectFiles(paths) {
  const rootMeta = [];
  const docs = [];
  const readmes = [];
  const headers = [];
  const runtime = [];
  const samples = [];
  const misc = [];
  for (const p of paths) {
    const base = p.split("/").pop() || "";
    if (!p.includes("/") && /^(README|CHANGELOG|CHANGES|RELEASE|NOTICE|LICENSE)/i.test(base)) rootMeta.push(p);
    else if (/(^|\/)(docs?|Documentation~?|manual)\/.*\.(md|mdx|txt)$/i.test(p)) docs.push(p);
    else if (/(^|\/)README(\.[a-z]+)?$/i.test(p)) readmes.push(p);
    else if (/(^|\/)(include|Public|Source\/[^/]+\/Public)\/.*\.(h|hpp)$/i.test(p)) headers.push(p);
    else if (/(^|\/)(Runtime|Editor)\/.*\.(cs|h|hpp)$/i.test(p)) runtime.push(p);
    else if (/(^|\/)Samples?~?\/.*\.(md|txt)$/i.test(p)) samples.push(p);
    else if (!p.includes("/") && /\.md$/i.test(p)) misc.push(p);
  }
  const picked = [];
  const groups = [[rootMeta, 3], [docs, 6], [readmes, 5], [headers, 8], [runtime, 6], [samples, 4], [misc, 2]];
  for (const [list, max] of groups) {
    let added = 0;
    for (const p of list) {
      if (added >= max || picked.length >= 20) break;
      if (picked.indexOf(p) === -1) { picked.push(p); added += 1; }
    }
  }
  return picked;
}

function saveEntry(entry, body) {
  const localFile = entry.file;
  const file = path.join(CORPUS, localFile);
  mkdirSync(path.dirname(file), { recursive: true });
  const fm = frontmatter({
    source: "github",
    repo: entry.repo,
    url: entry.url,
    path: entry.path,
    title: entry.title,
    version: entry.version,
    license: entry.license,
    license_mode: entry.license_mode,
    commit: entry.commit,
    updated_at: entry.updated_at,
    fetched_at: entry.fetched_at,
  });
  writeFileSync(file, fm + body + "\n");
  entry.chars = body.length;
  entry.hash = createHash("sha256").update(fm + body + "\n").digest("hex");
  entry.file = "knowledge/corpus/" + localFile.replace(/\\/g, "/");
  appendFileSync(MANIFEST, JSON.stringify(entry) + "\n");
}

function saveLinkStub(repo) {
  const fetchedAt = new Date().toISOString();
  const body = [
    "# " + repo.name,
    "",
    repo.description || "(no description)",
    "",
    "License mode: link-only.",
    "License: " + (repo.license_detected || repo.license_spdx || "unknown") + " — " + (repo.license_evidence || ""),
    "Repository: " + repo.html_url,
    "",
    "Link-only by ParityXR policy. See the upstream license: " + (repo.license_text_url || repo.html_url) + ".",
    "Open the repository URL for the official source.",
  ].join("\n");
  const entry = {
    id: "github:" + repo.full_name + ":README",
    source: "github",
    namespace: namespaceFor(repo),
    engine: engineFor(repo),
    repo: repo.full_name,
    url: repo.html_url,
    path: "README.md",
    title: repo.name,
    version: repo.default_branch,
    license: repo.license_detected || repo.license_spdx || "unknown",
    license_mode: "link",
    commit: "",
    updated_at: repo.pushed_at || "",
    fetched_at: fetchedAt,
    file: path.join("github", repo.org, repo.name, "README.md").replace(/\\/g, "/"),
  };
  saveEntry(entry, body);
}

function crawlStore(repo) {
  const dir = path.join(WORK, repo.org, repo.name);
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(path.dirname(dir), { recursive: true });
  try {
    git(["clone", "--depth", "1", "--filter=blob:none", "--no-checkout", repo.html_url + ".git", dir], process.cwd());
  } catch (error) {
    saveLinkStub(Object.assign({}, repo, { license_mode: "link", license_evidence: "clone failed" }));
    return { repo: repo.full_name, mode: "store", files: 0, error: "clone failed" };
  }
  let commit = "";
  try { commit = String(git(["rev-parse", "HEAD"], dir)).trim(); } catch (error) { /* empty */ }
  let paths = [];
  try { paths = String(git(["ls-tree", "-r", "--name-only", "HEAD"], dir)).split(/\r?\n/).filter(Boolean); }
  catch (error) { saveLinkStub(repo); rmSync(dir, { recursive: true, force: true }); return { repo: repo.full_name, mode: "store", files: 0, error: "ls-tree failed" }; }
  const selected = selectFiles(paths);
  let saved = 0;
  for (const file of selected) {
    try {
      const buffer = git(["show", "HEAD:" + file], dir, "buffer");
      if (!buffer || buffer.includes(0)) continue;
      const text = buffer.toString("utf8");
      if (text.length > 300000) continue;
      const wrapped = /\.(cs|h|hpp|c|cpp)$/i.test(file) ? "~~~\n" + text + "\n~~~" : text;
      const entry = {
        id: "github:" + repo.full_name + ":" + file,
        source: "github",
        namespace: namespaceFor(repo),
        engine: engineFor(repo),
        repo: repo.full_name,
        url: "https://github.com/" + repo.full_name + "/blob/" + (commit || repo.default_branch) + "/" + file,
        path: file,
        title: repo.name + " / " + file,
        version: repo.default_branch,
        license: repo.license_detected || repo.license_spdx || "unknown",
        license_mode: "store",
        commit: commit,
        updated_at: repo.pushed_at || "",
        fetched_at: new Date().toISOString(),
        file: path.join("github", repo.org, repo.name, sanitize(/\.(md|mdx|txt)$/i.test(file) ? file : file + ".md")).replace(/\\/g, "/"),
      };
      saveEntry(entry, wrapped);
      saved += 1;
    } catch (error) { /* skip unreadable file */ }
  }
  rmSync(dir, { recursive: true, force: true });
  if (saved === 0) saveLinkStub(Object.assign({}, repo, { license_mode: "link", license_evidence: "no docs selected" }));
  return { repo: repo.full_name, mode: "store", files: saved, commit: commit.slice(0, 10) };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const data = JSON.parse(readFileSync(REPO_FILE, "utf8"));
  let repos = data.repos.slice();
  if (args.repo) repos = repos.filter((r) => r.full_name === args.repo);
  if (args.org) repos = repos.filter((r) => r.org === args.org);
  if (args["store-only"]) repos = repos.filter((r) => r.license_mode === "store");
  if (args["link-only"]) repos = repos.filter((r) => r.license_mode === "link");
  if (args.limit) repos = repos.slice(0, Number(args.limit));
  mkdirSync(CORPUS, { recursive: true });
  writeFileSync(MANIFEST, "");
  let store = 0;
  let link = 0;
  let files = 0;
  const errors = [];
  for (let i = 0; i < repos.length; i += 1) {
    const repo = repos[i];
    if (repo.license_mode === "store") {
      const result = crawlStore(repo);
      store += 1;
      files += result.files;
      if (result.error) errors.push(repo.full_name + ": " + result.error);
      console.log("[" + (i + 1) + "/" + repos.length + "] store " + repo.full_name + " files=" + result.files + (result.error ? " ERROR=" + result.error : ""));
    } else {
      saveLinkStub(repo);
      link += 1;
      console.log("[" + (i + 1) + "/" + repos.length + "] link  " + repo.full_name);
    }
  }
  console.log(JSON.stringify({ repos: repos.length, store, link, files, errors }, null, 2));
}

main();
