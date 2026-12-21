// knowledge/lib.mjs - SQLite FTS5 access for the local VR corpus.
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import path from "node:path";

export function defaultIndexPath(serverDir) {
  const local = path.join(serverDir, "index.sqlite");
  if (existsSync(local)) return local;
  const starter = path.resolve(serverDir, "..", "data", "openxr-starter.sqlite");
  if (existsSync(starter)) return starter;
  return local;
}

export function openIndex(file) {
  const dbPath = path.resolve(file || "knowledge/index.sqlite");
  if (!existsSync(dbPath)) {
    throw new Error(
      "Index not found: " + dbPath + ". Set PARITYXR_INDEX to an existing index, " +
      "or build one with `node knowledge/build-index.mjs`. " +
      "The npm package normally includes data/openxr-starter.sqlite. " +
      "See https://github.com/wanfneg/ParityXR#data-and-licensing"
    );
  }
  const db = new DatabaseSync(dbPath);
  db.__parityxrPath = dbPath;
  return db;
}

export function queryTerms(query) {
  const cleaned = String(query || "").replace(/[\u0000-\u001f]/g, " ").trim();
  if (!cleaned) return [];
  return cleaned.split(/\s+/).map((t) => t.replace(/["'()*:^\-\[\]]/g, " ").trim()).filter((t) => t.length >= 2);
}

function ftsMatch(terms, op) {
  const usable = terms.filter((t) => t.length >= 3);
  if (!usable.length) return null;
  return usable.map((t) => '"' + t.replace(/"/g, '""') + '"').join(op);
}

function makeSnippet(body, terms, width) {
  const source = String(body || "").replace(/\s+/g, " ").trim();
  const lower = source.toLowerCase();
  const size = width || 320;
  const positions = [];
  const termFreq = {};
  for (const term of terms) {
    const needle = term.toLowerCase();
    let idx = lower.indexOf(needle);
    let count = 0;
    while (idx !== -1 && count < 25) {
      positions.push(idx);
      idx = lower.indexOf(needle, idx + 1);
      count += 1;
    }
    termFreq[term] = count;
  }
  if (!positions.length) return source.slice(0, size) + (source.length > size ? "..." : "");
  let bestPos = positions[0];
  let bestScore = -1;
  for (const pos of positions) {
    const probeStart = Math.max(0, pos - 110);
    const probeEnd = Math.min(source.length, probeStart + size);
    const windowText = lower.slice(probeStart, probeEnd);
    let score = 0;
    for (const term of terms) if (windowText.indexOf(term.toLowerCase()) !== -1) score += 1 / Math.max(1, termFreq[term] || 1);
    if (score > bestScore) { bestScore = score; bestPos = pos; }
  }
  const start = Math.max(0, bestPos - 110);
  const end = Math.min(source.length, start + size);
  return (start > 0 ? "..." : "") + source.slice(start, end) + (end < source.length ? "..." : "");
}

function baseFilters(options) {
  const filters = [];
  const params = [];
  for (const key of ["namespace", "engine", "version"]) {
    if (options[key]) { filters.push("d." + key + " = ?"); params.push(String(options[key])); }
  }
  return { filters, params };
}

function escapeLike(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export function searchDocs(db, query, options) {
  const opts = options || {};
  const terms = queryTerms(query);
  if (!terms.length) return [];
  const limit = Math.min(Math.max(Number(opts.limit) || 8, 1), 20);
  const { filters, params: filterParams } = baseFilters(opts);
  const filterSql = filters.length ? " AND " + filters.join(" AND ") : "";
  const select = "SELECT d.id, d.title, d.namespace, d.engine, d.version, d.url, d.path, d.updated_at, d.chars, d.body, bm25(docs_fts, 0.0, 2.0, 1.0) AS score FROM docs_fts JOIN docs d ON d.id = docs_fts.id ";
  function runFts(match) {
    const stmt = db.prepare(select + "WHERE docs_fts MATCH ?" + filterSql + " ORDER BY score LIMIT ?");
    return stmt.all(...[match, ...filterParams, limit]);
  }
  let rows = [];
  const andMatch = ftsMatch(terms, " AND ");
  if (andMatch) rows = runFts(andMatch);
  if (!rows.length) {
    const orMatch = ftsMatch(terms, " OR ");
    if (orMatch) rows = runFts(orMatch);
  }
  if (!rows.length) {
    const likeStmt = db.prepare("SELECT d.id, d.title, d.namespace, d.engine, d.version, d.url, d.path, d.updated_at, d.chars, d.body, 0.0 AS score FROM docs d WHERE (d.title LIKE ? ESCAPE '\\' OR d.body LIKE ? ESCAPE '\\')" + filterSql + " LIMIT ?");
    const like = "%" + escapeLike(String(query).trim()) + "%";
    rows = likeStmt.all(...[like, like, ...filterParams, limit]);
  }
  if (!rows.length) {
    for (const term of terms) {
      const likeStmt = db.prepare("SELECT d.id, d.title, d.namespace, d.engine, d.version, d.url, d.path, d.updated_at, d.chars, d.body, 0.0 AS score FROM docs d WHERE (d.title LIKE ? ESCAPE '\\' OR d.body LIKE ? ESCAPE '\\')" + filterSql + " LIMIT ?");
      const like = "%" + escapeLike(term) + "%";
      const part = likeStmt.all(...[like, like, ...filterParams, limit]);
      if (part.length) { rows = part; break; }
    }
  }
  return rows.map((row) => {
    const snippet = makeSnippet(row.body, terms, 320);
    const copy = Object.assign({}, row);
    delete copy.body;
    copy.snippet = snippet;
    return copy;
  });
}

export function fetchDoc(db, key) {
  return db.prepare("SELECT id, title, namespace, engine, version, url, path, updated_at, fetched_at, chars, body FROM docs WHERE id = ? OR path = ? OR url = ? LIMIT 1").get(key, key, key);
}

export function stats(db) {
  const total = db.prepare("SELECT COUNT(*) AS n FROM docs").get().n;
  const byNamespace = db.prepare("SELECT namespace, COUNT(*) AS n FROM docs GROUP BY namespace ORDER BY n DESC").all();
  const byEngine = db.prepare("SELECT engine, COUNT(*) AS n FROM docs GROUP BY engine ORDER BY n DESC").all();
  return { total, byNamespace, byEngine };
}
