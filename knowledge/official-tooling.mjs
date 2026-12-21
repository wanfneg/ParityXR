// knowledge/official-tooling.mjs - official VR toolchain discovery, routing, verification, and project audit.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchDocs } from "./lib.mjs";

const CATALOG = JSON.parse(readFileSync(new URL("../data/official-tooling.json", import.meta.url), "utf8"));
const GUIDES = JSON.parse(readFileSync(new URL("../data/official-guides.json", import.meta.url), "utf8"));
const WORKFLOWS = JSON.parse(readFileSync(new URL("../data/official-workflows.json", import.meta.url), "utf8"));
const ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const READ_LIMIT = 1024 * 1024;
const SUPPORTED_CLIENTS = ["claude-desktop", "cursor", "vscode", "vscode-insiders", "claude-code", "codex", "dsh", "android-studio", "generic"];

function normalize(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function readText(file, limit) {
  try {
    if (!existsSync(file) || !statSync(file).isFile()) return null;
    if (statSync(file).size > (limit || READ_LIMIT)) return null;
    return readFileSync(file, "utf8");
  } catch (error) {
    return null;
  }
}

function readJson(file) {
  const text = readText(file);
  if (!text) return null;
  try { return JSON.parse(text); } catch (error) { return null; }
}

const existsCache = new Map();
const versionCache = new Map();

function commandExists(name) {
  if (!name) return false;
  const cached = existsCache.get(name);
  if (cached && cached.expires > Date.now()) return cached.value;
  const command = process.platform === "win32" ? "where" : "which";
  const result = spawnSync(command, [name], { encoding: "utf8", timeout: 3000, windowsHide: true });
  const value = result.status === 0 && Boolean(String(result.stdout || "").trim());
  existsCache.set(name, { value, expires: Date.now() + 60000 });
  return value;
}

function runCli(name, args, timeout) {
  const options = { encoding: "utf8", timeout, windowsHide: true };
  if (process.platform === "win32") {
    return spawnSync(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", [name].concat(args).join(" ")], options);
  }
  return spawnSync(name, args, options);
}

function commandVersion(name, args) {
  if (!commandExists(name)) return null;
  const key = name + " " + (args || ["--version"]).join(" ");
  const cached = versionCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;
  const result = runCli(name, args || ["--version"], 5000);
  const value = result.error || result.status !== 0 ? null : String(result.stdout || result.stderr || "").trim().split(/\r?\n/)[0] || null;
  versionCache.set(key, { value, expires: Date.now() + 60000 });
  return value;
}

function commandOutput(name, args, timeout) {
  if (!commandExists(name)) return null;
  const result = runCli(name, args, timeout || 8000);
  if (result.error) return null;
  return String(result.stdout || result.stderr || "").trim();
}

function skippedState(id, title, extra) {
  return Object.assign({
    id,
    title,
    installed: null,
    version: null,
    status: "not-probed",
    skipped: true,
    probe: false,
  }, extra || {});
}

function metavrState(probe) {
  if (probe === false) return skippedState("metavr", CATALOG.tools.metavr.title, { transport: "stdio", serverName: "metavr" });
  const installed = commandExists("metavr");
  const npx = commandExists("npx");
  return {
    id: "metavr",
    title: CATALOG.tools.metavr.title,
    installed,
    version: installed ? commandVersion("metavr", ["--version"]) : null,
    status: installed ? "ready" : npx ? "available-via-npx" : "missing",
    transport: "stdio",
    serverName: "metavr",
    mcpCommand: CATALOG.tools.metavr.mcpCommand,
    authoritativeFor: CATALOG.tools.metavr.authoritativeFor,
    setup: CATALOG.tools.metavr.setup,
    docs: CATALOG.tools.metavr.docs,
    probe: Boolean(probe),
  };
}

function picoState(probe) {
  if (probe === false) return skippedState("pico-cli", CATALOG.tools["pico-cli"].title, { transport: "stdio", serverName: "pico-dev-knowledge" });
  const installed = commandExists("pico-cli");
  let knowledge = { installed: null, detail: "not probed" };
  if (installed && probe) {
    const list = commandOutput("pico-cli", ["knowledge", "list"], 8000);
    if (list) {
      const missing = /No PICO development knowledge installed/i.test(list);
      knowledge = { installed: !missing, detail: list.split(/\r?\n/).slice(0, 4).join(" | ") };
    } else {
      knowledge = { installed: null, detail: "knowledge list returned no output" };
    }
  }
  return {
    id: "pico-cli",
    title: CATALOG.tools["pico-cli"].title,
    installed,
    version: installed ? commandVersion("pico-cli", ["--version"]) : null,
    status: !installed ? "missing" : knowledge.installed === false ? "setup-required" : knowledge.installed === true ? "ready" : "unknown",
    transport: "stdio",
    serverName: "pico-dev-knowledge",
    mcpCommand: CATALOG.tools["pico-cli"].mcpCommand,
    knowledge,
    authoritativeFor: CATALOG.tools["pico-cli"].authoritativeFor,
    setup: CATALOG.tools["pico-cli"].setup,
    docs: CATALOG.tools["pico-cli"].docs,
    probe: Boolean(probe),
  };
}

function adbState(probe) {
  if (probe === false) return skippedState("adb", "Android Debug Bridge (adb)");
  const candidates = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT]
    .filter(Boolean)
    .map((root) => path.join(root, "platform-tools", process.platform === "win32" ? "adb.exe" : "adb"));
  const local = candidates.find((candidate) => existsSync(candidate));
  const installed = Boolean(local) || commandExists("adb");
  let version = null;
  if (installed) {
    const result = local
      ? spawnSync(local, ["version"], { encoding: "utf8", timeout: 5000, windowsHide: true })
      : runCli("adb", ["version"], 5000);
    version = String(result.stdout || result.stderr || "").trim().split(/\r?\n/)[0] || null;
  }
  return {
    id: "adb",
    title: "Android Debug Bridge (adb)",
    installed,
    version,
    path: local || null,
    status: installed ? "ready" : "missing",
    transport: "cli",
    setup: ["Install Android SDK platform-tools.", "Verify `adb devices`."],
    docs: CATALOG.tools["android-xr"].docs,
  };
}

function xcodeState(probe) {
  if (probe === false) return skippedState("xcode", CATALOG.tools.xcode.title, { transport: "cli" });
  if (process.platform !== "darwin") {
    return {
      id: "xcode",
      title: CATALOG.tools.xcode.title,
      installed: false,
      version: null,
      status: "unsupported-host",
      transport: "cli",
      notes: CATALOG.tools.xcode.notes,
      setup: CATALOG.tools.xcode.setup,
      docs: CATALOG.tools.xcode.docs,
    };
  }
  const installed = commandExists("xcodebuild");
  const xcrun = commandExists("xcrun");
  return {
    id: "xcode",
    title: CATALOG.tools.xcode.title,
    installed,
    version: installed ? commandVersion("xcodebuild", ["-version"]) : null,
    xcrun,
    status: installed ? "ready" : xcrun ? "partial" : "missing",
    transport: "cli",
    notes: CATALOG.tools.xcode.notes,
    setup: CATALOG.tools.xcode.setup,
    docs: CATALOG.tools.xcode.docs,
  };
}

function foldState(probe) {
  if (probe === false) return skippedState("fold", CATALOG.tools.fold.title, { transport: "http", serverName: "fold" });
  const packageRoot = fileURLToPath(new URL("..", import.meta.url));
  const localFold = path.join(packageRoot, "bin", process.platform === "win32" ? "fold.exe" : "fold");
  let installed = false;
  let version = null;
  if (existsSync(localFold)) {
    installed = true;
    const result = spawnSync(localFold, ["--version"], { encoding: "utf8", timeout: 5000, windowsHide: true });
    version = String(result.stdout || result.stderr || "").trim().split(/\r?\n/)[0] || null;
  } else if (commandExists("fold")) {
    version = commandVersion("fold", ["--version"]);
    installed = Boolean(version && /fold\s+(?:v|version\s+)?\d/i.test(version));
  }
  const stdio = commandExists("fold-stdio")
    || existsSync(path.join(packageRoot, "bin", "fold-stdio.exe"))
    || existsSync(path.join(packageRoot, "bin", "fold-stdio"));
  return {
    id: "fold",
    title: CATALOG.tools.fold.title,
    installed,
    version,
    foldStdioInstalled: stdio,
    status: installed ? (stdio ? "ready" : "degraded") : (version ? "unrelated-binary" : "missing"),
    transport: "http",
    serverName: "fold",
    notes: CATALOG.tools.fold.notes,
    docs: CATALOG.tools.fold.docs,
  };
}

function detectProject(root) {
  const absolute = path.resolve(root || process.cwd());
  const result = {
    root: absolute,
    exists: existsSync(absolute),
    markers: {},
    packages: { unity: [], node: [] },
    detected: { unity: false, unreal: false, pico: false, webxr: false, visionos: false, android: false, metaQuest: false, openxr: false },
    mcpServers: [],
    warnings: [],
  };
  if (!result.exists) return result;

  const mark = (key, relative) => { result.markers[key] = relative; };
  const unityVersion = path.join(absolute, "ProjectSettings", "ProjectVersion.txt");
  if (existsSync(unityVersion)) {
    result.detected.unity = true;
    mark("unityProject", "ProjectSettings/ProjectVersion.txt");
    const text = readText(unityVersion, 8192);
    if (text) result.projectVersion = text.trim();
  }

  const unityManifest = readJson(path.join(absolute, "Packages", "manifest.json"));
  if (unityManifest) {
    result.detected.unity = true;
    mark("unityManifest", "Packages/manifest.json");
    result.packages.unity = Object.keys(unityManifest.dependencies || {});
    result.packages.unityVersions = unityManifest.dependencies || {};
    result.detected.openxr = result.packages.unity.some((name) => /openxr/i.test(name));
    result.detected.metaQuest = result.packages.unity.some((name) => /com\.meta\.xr|meta-openxr/i.test(name));
    result.detected.pico = result.packages.unity.some((name) => /pico/i.test(name));
  }

  try {
    const uprojects = readdirSync(absolute).filter((name) => name.toLowerCase().endsWith(".uproject"));
    if (uprojects.length) {
      result.detected.unreal = true;
      mark("unrealProject", uprojects[0]);
      const uproject = readText(path.join(absolute, uprojects[0]), 262144);
      if (uproject && /ModelContextProtocol|UnrealMCP/i.test(uproject)) mark("unrealMcpPlugin", uprojects[0]);
    }
  } catch (error) {
    result.warnings.push("Could not list project root: " + error.message);
  }
  const unrealConfigPath = path.join(absolute, "Config", "DefaultEngine.ini");
  if (existsSync(unrealConfigPath)) {
    result.detected.unreal = true;
    mark("unrealConfig", "Config/DefaultEngine.ini");
    const config = readText(unrealConfigPath, 262144);
    if (config && /ModelContextProtocol|UnrealMCP/i.test(config)) mark("unrealMcpConfig", "Config/DefaultEngine.ini");
  }

  const packageJson = readJson(path.join(absolute, "package.json"));
  if (packageJson) {
    mark("nodePackage", "package.json");
    result.packages.node = Object.keys(Object.assign({}, packageJson.dependencies, packageJson.devDependencies));
    result.detected.webxr = result.packages.node.some((name) => /iwsdk|webxr|@react-three\/xr/i.test(name)) || existsSync(path.join(absolute, "iwsdk.config.json"));
    result.detected.pico = result.detected.pico || result.packages.node.some((name) => /pico/i.test(name));
  }
  if (existsSync(path.join(absolute, "iwsdk.config.json"))) {
    result.detected.webxr = true;
    mark("iwsdkConfig", "iwsdk.config.json");
  }

  try {
    const xcodeProjects = readdirSync(absolute).filter((name) => /\.(xcodeproj|xcworkspace)$/i.test(name));
    for (const name of xcodeProjects) {
      const pbx = path.join(absolute, name, "project.pbxproj");
      const text = readText(pbx, 1024 * 1024);
      if (text && /SDKROOT\s*=\s*xros|XROS_DEPLOYMENT_TARGET|visionOS/i.test(text)) {
        result.detected.visionos = true;
        mark("visionosProject", name);
        break;
      }
    }
  } catch (error) {
    result.warnings.push("Could not inspect Xcode projects: " + error.message);
  }

  const gradleFiles = ["build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts", "gradle/libs.versions.toml"];
  for (const relative of gradleFiles) {
    const text = readText(path.join(absolute, relative));
    if (!text) continue;
    result.detected.android = true;
    mark("androidGradle", relative);
    if (/com\.pico\.spatial|pico/i.test(text)) result.detected.pico = true;
    if (/com\.meta\.xr|meta/i.test(text)) result.detected.metaQuest = true;
    if (/openxr/i.test(text)) result.detected.openxr = true;
    break;
  }

  for (const relative of ["AndroidManifest.xml", "app/src/main/AndroidManifest.xml", "Assets/Plugins/Android/AndroidManifest.xml"]) {
    if (existsSync(path.join(absolute, relative))) {
      result.detected.android = true;
      mark("androidManifest", relative);
      break;
    }
  }

  if (existsSync(path.join(absolute, ".pico-env.json"))) {
    result.detected.pico = true;
    mark("picoEnv", ".pico-env.json");
  }
  if (existsSync(path.join(absolute, "public", "scenes"))) {
    result.detected.webxr = true;
    mark("webxrScenes", "public/scenes");
  }

  for (const relative of [".mcp.json", ".cursor/mcp.json", ".vscode/mcp.json"]) {
    const config = readJson(path.join(absolute, relative));
    if (!config) continue;
    const servers = config.mcpServers || config.servers || {};
    result.mcpServers.push({ file: relative, names: Object.keys(servers) });
  }

  result.detected.unity = result.detected.unity || result.packages.unity.length > 0;
  return result;
}

function routeMatches(route, platform, engine, task, strict) {
  const platformId = normalize(platform);
  const engineId = normalize(engine);
  const text = String(task || "").toLowerCase();
  const platforms = (route.platforms || []).map(normalize);
  const engines = (route.engines || []).map(normalize);
  if (platformId && platforms.length && !platforms.includes(platformId)) return 0;
  if (engineId && engines.length && !engines.includes(engineId)) return 0;
  let score = 0;
  if (platformId && platforms.includes(platformId)) score += 4;
  if (engineId && engines.includes(engineId)) score += 4;
  if (!platformId && !engineId && !text) score += 1;
  const keywordMatches = (route.keywords || []).filter((keyword) => text.includes(String(keyword).toLowerCase())).length;
  if (strict && text.trim() && (route.keywords || []).length && keywordMatches === 0) return 0;
  score += keywordMatches;
  if (!platformId && !engineId && !text) score = 1;
  return score;
}

function evidenceClass(tool) {
  if (tool === "tutorials") return "tutorial";
  if (tool === "openxr") return "official-spec";
  return "vendor-tool";
}

export function officialRoutesFor(options) {
  const opts = options || {};
  const scored = CATALOG.routes
    .map((route) => ({ route, score: routeMatches(route, opts.platform, opts.engine, opts.task, opts.strict) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  const fallback = opts.strict && opts.fallback === true
    ? CATALOG.routes
      .map((route) => ({
        route,
        score: routeMatches(route, opts.platform, opts.engine, opts.task, false),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
    : [];
  const selected = scored.length ? scored : fallback;
  return selected.slice(0, opts.limit || 4).map((item) => {
    const catalog = CATALOG.tools[item.route.tool];
    return Object.assign({}, item.route, {
      evidenceClass: evidenceClass(item.route.tool),
      server: catalog ? (catalog.serverName || item.route.tool) : item.route.tool,
      docs: catalog ? catalog.docs : null,
    });
  });
}

export function verificationFor(options) {
  const opts = options || {};
  const routes = officialRoutesFor(opts).filter((route) => route.evidenceClass !== "tutorial");
  const tools = [];
  const seen = new Set();
  for (const route of routes) {
    const tool = CATALOG.tools[route.tool];
    if (tool && !seen.has(route.tool)) {
      seen.add(route.tool);
      tools.push({
        id: route.tool,
        title: tool.title,
        mcpCommand: tool.mcpCommand || null,
        serverName: tool.serverName || null,
        docs: tool.docs || null,
        evidenceClass: route.evidenceClass,
      });
    }
  }
  const hasVendor = tools.some((tool) => tool.evidenceClass === "vendor-tool");
  const hasSpec = tools.some((tool) => tool.evidenceClass === "official-spec");
  return {
    status: hasVendor ? "official-required" : hasSpec ? "local-evidence-only" : "needs-verification",
    routes,
    officialTools: tools,
    priority: CATALOG.verification.priority,
    rules: CATALOG.verification.rules,
    sources: [...new Set(routes.map((route) => route.docs).filter(Boolean))],
  };
}

function evidence(db, queries, options) {
  const opts = options || {};
  const found = new Map();
  for (const query of queries.filter(Boolean)) {
    let rows = [];
    try { rows = searchDocs(db, query, { namespace: opts.namespace, limit: 3 }); } catch (error) { /* keep going */ }
    for (const row of rows) {
      if (!found.has(row.id)) {
        found.set(row.id, {
          id: row.id,
          title: row.title,
          namespace: row.namespace,
          engine: row.engine,
          version: row.version,
          url: row.url,
          snippet: row.snippet,
        });
      }
    }
    if (found.size >= (opts.max || 6)) break;
  }
  return [...found.values()].slice(0, opts.max || 6);
}

function platformNamespace(platform) {
  const key = normalize(platform);
  return { "meta-quest": "meta", quest: "meta", pico: "pico", pcvr: "openxr", visionos: "visionos" }[key] || null;
}

function toolchainTool(db, input) {
  const probe = input.probe !== false;
  const project = detectProject(input.projectRoot || process.cwd());
  const states = [metavrState(probe), picoState(probe), adbState(probe), xcodeState(probe), foldState(probe)];
  const unityPackage = project.packages.unity.find((name) => /ai\.assistant/i.test(name));
  states.push({
    id: "unity-mcp",
    title: CATALOG.tools["unity-mcp"].title,
    installed: Boolean(unityPackage),
    projectDetected: project.detected.unity,
    version: unityPackage && project.packages.unityVersions ? project.packages.unityVersions[unityPackage] : null,
    status: !project.detected.unity ? "not-detected" : unityPackage ? "project-ready" : "requires-package",
    transport: "stdio-relay",
    serverName: CATALOG.tools["unity-mcp"].serverName,
    setup: CATALOG.tools["unity-mcp"].setup,
    docs: CATALOG.tools["unity-mcp"].docs,
  });
  states.push({
    id: "unreal-mcp",
    title: CATALOG.tools["unreal-mcp"].title,
    installed: Boolean(project.markers.unrealMcpPlugin || project.markers.unrealMcpConfig),
    projectDetected: project.detected.unreal,
    version: null,
    status: !project.detected.unreal ? "not-detected" : (project.markers.unrealMcpPlugin || project.markers.unrealMcpConfig) ? "project-ready" : "requires-plugin",
    transport: "streamable-http",
    serverName: CATALOG.tools["unreal-mcp"].serverName,
    mcpUrl: CATALOG.tools["unreal-mcp"].mcpUrl,
    setup: CATALOG.tools["unreal-mcp"].setup,
    docs: CATALOG.tools["unreal-mcp"].docs,
  });
  states.push({
    id: "iwsdk",
    title: CATALOG.tools.iwsdk.title,
    installed: Boolean(project.detected.webxr && project.markers.iwsdkConfig),
    projectDetected: project.detected.webxr,
    version: null,
    status: !project.detected.webxr ? "not-detected" : project.markers.iwsdkConfig ? "project-ready" : "requires-config",
    transport: "stdio",
    serverName: CATALOG.tools.iwsdk.serverName,
    mcpCommand: CATALOG.tools.iwsdk.mcpCommand,
    inspectCommand: CATALOG.tools.iwsdk.inspectCommand,
    setup: CATALOG.tools.iwsdk.setup,
    docs: CATALOG.tools.iwsdk.docs,
  });
  const routes = officialRoutesFor({ platform: input.platform, engine: input.engine, task: input.task || "", strict: true, fallback: true });
  const recommendations = [];
  for (const tool of states) {
    if (tool.status === "missing") {
      recommendations.push({ tool: tool.id, action: "install", commands: tool.setup || [], docs: tool.docs || null });
    } else if (tool.status === "setup-required") {
      recommendations.push({ tool: tool.id, action: "setup", commands: tool.setup || [], detail: tool.knowledge ? tool.knowledge.detail : null });
    } else if (tool.status === "available-via-npx") {
      recommendations.push({ tool: tool.id, action: "run-via-npx", commands: [CATALOG.tools.metavr.mcpCommand], docs: tool.docs });
    } else if (tool.status === "degraded" && tool.id === "fold") {
      recommendations.push({ tool: tool.id, action: "install-fold-stdio", commands: ["Install the fold-stdio sidecar to federate stdio MCP servers."], detail: tool.notes });
    } else if (["requires-package", "requires-plugin", "requires-config"].includes(tool.status)) {
      recommendations.push({ tool: tool.id, action: "project-setup", commands: tool.setup || [], docs: tool.docs || null });
    } else if (tool.id === "xcode" && ["unsupported-host", "partial"].includes(tool.status)) {
      recommendations.push({
        tool: tool.id,
        action: tool.status === "unsupported-host" ? "use-macos" : "install-xcode",
        commands: tool.status === "unsupported-host" ? [] : (tool.setup || []),
        docs: tool.docs || null,
        detail: tool.notes,
      });
    }
  }
  if (project.detected.unity) {
    const hasUnityMcp = project.packages.unity.some((name) => /ai\.assistant/i.test(name));
    recommendations.push({
      tool: "unity-mcp",
      action: hasUnityMcp ? "open-editor" : "install-package",
      commands: hasUnityMcp ? ["Open the project in Unity and enable Project Settings > AI > Unity MCP."] : ["Install com.unity.ai.assistant in the Unity project."],
      docs: CATALOG.tools["unity-mcp"].docs,
    });
  }
  if (project.detected.unreal) {
    recommendations.push({ tool: "unreal-mcp", action: "open-editor", commands: ["Enable Unreal MCP and All Toolsets, then connect to http://127.0.0.1:8000/mcp."], docs: CATALOG.tools["unreal-mcp"].docs });
  }
  if (project.detected.webxr) {
    recommendations.push({ tool: "iwsdk", action: "inspect", commands: ["npx @iwsdk/cli mcp inspect"], docs: CATALOG.tools.iwsdk.docs });
  }
  if (project.detected.visionos) {
    recommendations.push({ tool: "xcode", action: "open-xcode", commands: ["Open the .xcodeproj in Xcode and select a visionOS destination.", "xcodebuild -version"], docs: CATALOG.tools.xcode.docs });
  }
  for (const recommendation of recommendations) recommendation.guide = "vr_setup";
  const cliStates = states.filter((tool) => ["metavr", "pico-cli", "adb", "xcode", "fold"].includes(tool.id));
  const probed = cliStates.some((tool) => tool.status !== "not-probed");
  const installed = states.some((tool) => ["ready", "project-ready"].includes(tool.status));
  const npxOnly = states.some((tool) => tool.status === "available-via-npx");
  const blocked = states.some((tool) => [
    "missing", "setup-required", "degraded", "partial", "unsupported-host", "requires-package", "requires-plugin", "requires-config",
  ].includes(tool.status));
  const overall = !probed
    ? (installed ? "project-ready" : "not-probed")
    : installed
      ? (blocked ? "degraded" : "ready")
      : npxOnly
        ? (blocked ? "degraded" : "available-via-npx")
        : "missing";
  return {
    summary: "Official VR toolchain: " + states.map((tool) => tool.id + "=" + tool.status).join(", "),
    status: overall,
    tools: states,
    routes,
    project,
    recommendations,
    verification: CATALOG.verification,
    nextTools: ["vr_guide", "vr_setup", "vr_verify", "vr_learn", "vr_project_audit"],
    caveat: "Detection is read-only and does not install, sign in, or change device/project state. Confirm missing setup commands with the user before running them.",
  };
}

function resolveGuide(input) {
  const direct = normalize(input.tool);
  if (GUIDES.tools[direct]) return direct;
  const text = String(input.task || "").toLowerCase();
  if (text.includes("fold")) return "fold";
  if (text.includes("adb")) return "adb";
  if (text.includes("pico")) return "pico-cli";
  if (text.includes("iwsdk") || text.includes("webxr")) return "iwsdk";
  if (text.includes("visionos") || text.includes("vision pro") || text.includes("xcode") || text.includes("swiftui") || text.includes("realitykit")) return "xcode";
  if (text.includes("unreal")) return "unreal-mcp";
  if (text.includes("unity")) return "unity-mcp";
  if (/\bmetavr\b|\bmeta\b|\bquest\b/.test(text)) return "metavr";
  const platform = normalize(input.platform);
  if (platform === "meta-quest") return "metavr";
  if (platform === "pico") return "pico-cli";
  if (platform === "webxr") return "iwsdk";
  if (platform === "visionos") return "xcode";
  const engine = normalize(input.engine);
  if (engine === "unity") return "unity-mcp";
  if (engine === "unreal") return "unreal-mcp";
  if (engine === "webxr") return "iwsdk";
  if (engine === "visionos-native") return "xcode";
  return null;
}

function readinessFor(tool, probe) {
  if (tool === "metavr") return metavrState(probe);
  if (tool === "pico-cli") return picoState(probe);
  if (tool === "adb") return adbState(probe);
  if (tool === "xcode") return xcodeState(probe);
  if (tool === "fold") return foldState(probe);
  return null;
}

function flowScore(flow, platform, engine, goal) {
  const platformId = normalize(platform);
  const engineId = normalize(engine);
  const text = String(goal || "").toLowerCase();
  const platforms = (flow.platforms || []).map(normalize);
  const engines = (flow.engines || []).map(normalize);
  if (platformId && platforms.length && !platforms.includes(platformId)) return 0;
  if (engineId && engines.length && !engines.includes(engineId)) return 0;
  let score = 0;
  if (platformId && platforms.includes(platformId)) score += 4;
  if (engineId && engines.includes(engineId)) score += 4;
  for (const keyword of flow.keywords || []) {
    if (text.includes(String(keyword).toLowerCase())) score += 1;
  }
  return score;
}

function guideTool(db, input) {
  const goal = String(input.goal || "").trim();
  if (!goal) throw new Error("vr_guide requires a goal");
  const scored = WORKFLOWS.flows
    .map((flow) => ({ flow, score: flowScore(flow, input.platform, input.engine, goal) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  const selected = scored[0] ? scored[0].flow : WORKFLOWS.flows.find((flow) => flow.id === "new-vr-project");
  const toolchain = toolchainTool(db, {
    platform: input.platform,
    engine: input.engine,
    task: goal,
    projectRoot: input.projectRoot,
    probe: input.probe,
  });
  const verification = verificationFor({ platform: input.platform, engine: input.engine, task: goal, limit: 4 });
  const tutorials = CATALOG.tutorials
    .filter((tutorial) => {
      const platforms = (tutorial.platforms || []).map(normalize);
      const engines = (tutorial.engines || []).map(normalize);
      return (!input.platform || !platforms.length || platforms.includes(normalize(input.platform)))
        && (!input.engine || !engines.length || engines.includes(normalize(input.engine)));
    })
    .slice(0, 5);
  const allowedStages = [...new Set(selected.steps.map((step) => normalize(step.stage)))];
  const stage = normalize(input.stage);
  const steps = stage ? selected.steps.filter((step) => normalize(step.stage) === stage) : selected.steps;
  const workflow = steps.length ? steps : selected.steps;
  const clientConfig = input.client && verification.officialTools[0]
    ? clientConfigFor(verification.officialTools[0].id, input.client)
    : null;
  return {
    summary: "Implementation guide: " + selected.title,
    goal,
    stage: steps.length ? (input.stage || "all") : "all",
    allowedStages,
    stageError: stage && !steps.length ? "Unknown stage '" + input.stage + "'; allowed: " + allowedStages.join(", ") : null,
    flow: { id: selected.id, title: selected.title, summary: selected.summary },
    toolchain: {
      status: toolchain.status,
      summary: toolchain.summary,
      tools: toolchain.tools,
      recommendations: toolchain.recommendations,
    },
    project: toolchain.project,
    workflow,
    routes: toolchain.routes,
    officialTools: verification.officialTools,
    verification,
    learning: tutorials.map((tutorial) => ({ id: tutorial.id, title: tutorial.title, stage: tutorial.stage, url: tutorial.url, doneWhen: tutorial.doneWhen })),
    docs: selected.docs,
    client: input.client || null,
    clientConfig,
    nextTools: ["vr_setup", "vr_verify", "vr_toolchain", "vr_project_audit"],
    caveat: "This is an official routing and verification plan. ParityXR does not execute the commands or proxy the official tools. Confirm installations, device actions, and Editor changes with the user.",
  };
}

function clientEntry(tool) {
  if (tool === "metavr") {
    return { name: "metavr", command: "npx", args: ["-y", "metavr@latest", "mcp", "server"], transport: "stdio" };
  }
  if (tool === "pico-cli") {
    return { name: "pico-dev-knowledge", command: "pico-cli", args: ["knowledge", "server"], transport: "stdio", note: "pico-cli setup already registers pico-dev-knowledge; prefer that entry and avoid duplicate registrations." };
  }
  if (tool === "iwsdk") {
    return null;
  }
  if (tool === "unreal-mcp") {
    return { name: "unreal-mcp", url: "http://127.0.0.1:8000/mcp", transport: "http" };
  }
  if (tool === "fold") {
    return { name: "parityxr-gateway", url: "http://127.0.0.1:8080/mcp", transport: "http" };
  }
  return null;
}

function clientConfigFor(tool, client) {
  const id = normalize(client);
  if (!id) return null;
  const entry = clientEntry(tool);
  if (!entry) {
    return {
      status: "manual",
      client: id,
      note: tool === "unity-mcp"
        ? "Unity writes the relay configuration itself. Use Project Settings > AI > Unity MCP > Integrations > Configure, then approve the pending connection."
        : "This tool is not a directly spawnable MCP server. Use its CLI or project settings.",
      supportedClients: SUPPORTED_CLIENTS,
    };
  }
  if (id === "claude-desktop") {
    if (entry.transport === "http") {
      return {
        status: "manual",
        client: id,
        note: "Claude Desktop's local JSON config is stdio-only. Use a public HTTPS remote connector or an .mcpb extension for HTTP; for loopback, configure the stdio server instead.",
        supportedClients: SUPPORTED_CLIENTS,
      };
    }
    const file = process.platform === "win32"
      ? "%APPDATA%\\Claude\\claude_desktop_config.json"
      : process.platform === "darwin"
        ? "~/Library/Application Support/Claude/claude_desktop_config.json"
        : "~/.config/Claude/claude_desktop_config.json";
    return {
      status: "ready",
      client: id,
      file,
      format: "json",
      config: { mcpServers: { [entry.name]: { command: entry.command, args: entry.args } } },
      note: "Fully quit and restart Claude Desktop after saving.",
    };
  }
  if (id === "cursor") {
    return {
      status: "ready",
      client: id,
      file: ".cursor/mcp.json",
      alternativeFiles: ["~/.cursor/mcp.json"],
      format: "json",
      config: { mcpServers: { [entry.name]: entry.transport === "http" ? { url: entry.url } : { type: "stdio", command: entry.command, args: entry.args } } },
      note: "Restart Cursor after saving; tool calls may require per-call approval.",
    };
  }
  if (id === "vscode" || id === "vscode-insiders") {
    return {
      status: "ready",
      client: id,
      file: ".mcp.json",
      alternativeFiles: ["~/.copilot/mcp-config.json", ".vscode/mcp.json"],
      format: "json",
      config: { mcpServers: { [entry.name]: entry.transport === "http" ? { type: "http", url: entry.url } : { type: "stdio", command: entry.command, args: entry.args } } },
      note: "Current workspace `.mcp.json` uses mcpServers. `.vscode/mcp.json` with `servers` is the deprecated Local-harness format; keep it only for legacy in-editor compatibility.",
    };
  }
  if (id === "claude-code") {
    return {
      status: "ready",
      client: id,
      file: ".mcp.json",
      alternativeFiles: ["~/.claude.json"],
      format: "json",
      config: { mcpServers: { [entry.name]: entry.transport === "http" ? { type: "http", url: entry.url } : { command: entry.command, args: entry.args } } },
      note: "Project scope requires approval in an interactive `claude` session. An entry with `url` but no `type` is skipped.",
    };
  }
  if (id === "android-studio") {
    if (entry.transport !== "http") {
      return { status: "manual", client: id, note: "Android Studio MCP is HTTP-only and does not support stdio. Start parityxr-http and use the httpUrl form.", supportedClients: [id] };
    }
    return {
      status: "ready",
      client: id,
      file: "mcp.json in the Android Studio configuration directory",
      format: "json",
      config: { mcpServers: { parityxr: { httpUrl: entry.url } } },
      note: "Android Studio uses httpUrl for Streamable HTTP; stdio is unsupported. Add via Settings > Tools > AI > MCP Servers > Add via JSON.",
    };
  }
  if (id === "dsh") {
    return {
      status: "ready",
      client: id,
      file: "~/.dsh/profiles/<profile>/cordis.patch.yml",
      format: "yaml",
      text: "- insert:\n    - id: mcp-" + entry.name + "\n      name: '@deepseek-ai/dsh-mcp-client'\n      config:\n        serverName: " + entry.name + "\n        transport: " + (entry.transport === "http" ? "streamable-http" : "stdio") + (entry.transport === "http" ? "\n        url: " + entry.url : "\n        command: " + entry.command + "\n        args: " + JSON.stringify(entry.args)) + "\n",
      note: "Restart DSH and verify with `dsh web --dump-config`.",
    };
  }
  if (id === "codex") {
    if (entry.transport === "http") {
      return { status: "ready", client: id, file: "~/.codex/config.toml", alternativeFiles: [".codex/config.toml"], format: "toml", text: "[mcp_servers." + entry.name + "]\nurl = \"" + entry.url + "\"\n", note: "Merge into the TOML. Use bearer_token_env_var or http_headers for auth, not `headers`. Verify with `codex mcp list`." };
    }
    return {
      status: "ready",
      client: id,
      file: "~/.codex/config.toml",
      alternativeFiles: [".codex/config.toml"],
      format: "toml",
      text: "[mcp_servers." + entry.name + "]\ncommand = \"" + entry.command + "\"\nargs = [" + entry.args.map((arg) => JSON.stringify(arg)).join(", ") + "]\n",
      note: "Merge into the TOML. Project `.codex/config.toml` works only in a trusted project. Verify with `codex mcp list` or /mcp.",
    };
  }
  if (!SUPPORTED_CLIENTS.includes(id)) {
    return {
      status: "unsupported",
      client: id,
      supportedClients: SUPPORTED_CLIENTS,
      note: "No validated config template for this client. Use the generic stdio/HTTP entry and the client's official MCP documentation.",
    };
  }
  return {
    status: "generic",
    client: id,
    format: "json",
    config: entry.transport === "http" ? { url: entry.url } : { command: entry.command, args: entry.args },
    note: "Use this in the client's stdio/HTTP MCP server configuration. The client must support the selected transport.",
  };
}

function setupTool(db, input) {
  const tool = resolveGuide(input);
  if (!tool) {
    return {
      summary: "Choose an official tool guide",
      status: "guide-required",
      availableGuides: Object.entries(GUIDES.tools).map(([id, guide]) => ({ id, title: guide.title, summary: guide.summary })),
      nextTools: ["vr_toolchain", "vr_learn"],
      caveat: "No guide was selected. Provide tool, platform, engine, or task.",
    };
  }
  const guide = GUIDES.tools[tool];
  const catalog = CATALOG.tools[tool] || (tool === "adb" ? CATALOG.tools["android-xr"] : {}) || {};
  const readiness = readinessFor(tool, input.probe !== false);
  const clientConfig = clientConfigFor(tool, input.client);
  if (clientConfig && clientConfig.status === "ready" && readiness && readiness.status !== "ready") {
    clientConfig.status = readiness.status;
  }
  const projectRoot = input.projectRoot
    ? { root: path.resolve(String(input.projectRoot)), exists: existsSync(path.resolve(String(input.projectRoot))) }
    : null;
  const recommendations = [];
  if (readiness) {
    recommendations.push({
      status: readiness.status,
      read: readiness.knowledge ? readiness.knowledge.detail : null,
      commands: catalog.setup || [],
    });
  }
  return {
    summary: "Official setup guide: " + guide.title,
    tool,
    title: guide.title,
    status: "guide",
    client: input.client || null,
    clientConfig,
    supportedClients: SUPPORTED_CLIENTS,
    projectRoot,
    readiness,
    prerequisites: guide.prerequisites,
    steps: guide.steps,
    verify: guide.verify,
    usage: guide.usage,
    troubleshooting: guide.troubleshooting,
    warnings: guide.warnings,
    docs: catalog.docs || (guide.sources || [])[0] || null,
    sources: guide.sources || [],
    recommendations,
    nextTools: ["vr_guide", "vr_toolchain", "vr_verify", "vr_learn"],
    caveat: "This tool returns instructions only. It does not install, sign in, start a server, or change device/project state. Confirm commands with the user before running them.",
  };
}

function verifyTool(db, input) {
  const claim = String(input.claim || "").trim();
  if (!claim) throw new Error("vr_verify requires a claim");
  const routes = officialRoutesFor({ platform: input.platform, engine: input.engine, task: claim, strict: true, limit: 4 })
    .filter((route) => route.evidenceClass !== "tutorial");
  const namespace = platformNamespace(input.platform);
  const queries = [claim, input.platform ? claim + " " + input.platform : "", input.engine ? claim + " " + input.engine : "", input.version ? claim + " " + input.version : ""];
  let local = evidence(db, queries, { namespace, max: 6 });
  if (!local.length && namespace) local = evidence(db, queries, { max: 6 });
  const mustCall = [];
  const mustRun = [];
  const mustFetch = [];
  for (const route of routes) {
    if (route.docs) mustFetch.push(route.docs);
    for (const toolName of route.mcpTools || []) {
      if (route.tool === "pico-cli" && String(toolName).includes(" ")) {
        mustRun.push(toolName);
        continue;
      }
      if (route.tool === "unity-mcp" || route.tool === "xcode") {
        mustRun.push(route.tool === "unity-mcp" ? "Use Unity MCP: " + toolName : toolName);
        continue;
      }
      let label = toolName;
      if (route.tool === "metavr") label = "metavr." + toolName;
      else if (route.tool === "pico-cli") label = "pico-dev-knowledge." + toolName;
      else if (route.tool === "iwsdk") label = "iwsdk-runtime." + toolName;
      else if (route.tool === "unreal-mcp") label = "unreal-mcp." + toolName;
      mustCall.push(label);
    }
  }
  const hasVendor = routes.some((route) => route.evidenceClass === "vendor-tool");
  const hasSpec = routes.some((route) => route.evidenceClass === "official-spec");
  const status = hasVendor ? "official-required" : hasSpec || local.length ? "local-evidence-only" : "needs-verification";
  return {
    summary: "Verification required for: " + claim,
    claim,
    platform: input.platform || null,
    engine: input.engine || null,
    version: input.version || null,
    status,
    officialTools: routes,
    mustCall: [...new Set(mustCall)],
    mustRun: [...new Set(mustRun)],
    mustFetch: [...new Set(mustFetch)],
    steps: [
      "Call the listed official MCP tool with the exact API/feature/version from the claim.",
      "If the official tool is unavailable, open the listed official documentation URL and fetch the full page.",
      "Cite the official URL, page title, and version; do not answer from memory.",
      "If neither official nor local evidence is available, label the claim as needs-verification.",
    ],
    localEvidence: local,
    answerPolicy: "Do not present this claim as fact until mustCall has been executed or the official page has been fetched and cited.",
    verification: CATALOG.verification,
    nextTools: ["vr_guide", "vr_toolchain", "vr_learn", "docs_fetch"],
  };
}

function learnTool(db, input) {
  const platform = normalize(input.platform);
  const engine = normalize(input.engine);
  const goal = String(input.goal || "").toLowerCase();
  let tutorials = CATALOG.tutorials.filter((tutorial) => {
    const platforms = (tutorial.platforms || []).map(normalize);
    const engines = (tutorial.engines || []).map(normalize);
    const platformMatch = !platform || platforms.length === 0 || platforms.includes(platform);
    const engineMatch = !engine || engines.length === 0 || engines.includes(engine);
    return platformMatch && engineMatch;
  });
  if (!tutorials.length) tutorials = CATALOG.tutorials.slice();
  const stageOrder = { design: 1, setup: 2, tooling: 3, implement: 4, verify: 5, qa: 6, reference: 7 };
  tutorials = tutorials.slice().sort((a, b) => (stageOrder[a.stage] || 9) - (stageOrder[b.stage] || 9));
  if (goal) {
    const matched = tutorials.filter((tutorial) => (tutorial.title + " " + tutorial.why).toLowerCase().includes(goal));
    if (matched.length) tutorials = matched;
  }
  const tools = [];
  const seen = new Set();
  for (const tutorial of tutorials) {
    for (const tool of tutorial.officialTools || []) {
      if (!seen.has(tool)) { seen.add(tool); tools.push(tool); }
    }
  }
  const queries = tutorials.map((tutorial) => tutorial.title);
  if (platform) queries.push(platform + " official tutorial");
  if (engine) queries.push(engine + " official tutorial");
  return {
    summary: "Official learning path: " + (platform || "VR") + (engine ? " / " + engine : ""),
    platform: input.platform || null,
    engine: input.engine || null,
    steps: tutorials.map((tutorial, index) => Object.assign({ order: index + 1 }, tutorial)),
    officialTools: tools,
    evidence: evidence(db, queries, { max: 6 }),
    nextTools: ["vr_toolchain", "vr_verify", "vr_checklist"],
    caveat: "Use the official tutorial and current SDK version for the target device; do not substitute remembered steps.",
  };
}

function projectAuditTool(db, input) {
  const root = String(input.projectRoot || "").trim();
  if (!root) throw new Error("vr_project_audit requires projectRoot");
  const project = detectProject(root);
  if (!project.exists) throw new Error("Project not found: " + project.root);
  if (!statSync(project.root).isDirectory()) throw new Error("Project root must be a directory, not a file: " + project.root);
  const missing = [];
  if (project.detected.unity && !project.packages.unity.some((name) => /ai\.assistant/i.test(name))) {
    missing.push({ id: "unity-mcp-package", detail: "com.unity.ai.assistant not detected in Packages/manifest.json", tool: "unity-mcp" });
  }
  if (project.detected.pico && !project.markers.picoEnv) {
    missing.push({ id: "pico-project-env", detail: ".pico-env.json not detected; run pico-cli project configure for the target platform", tool: "pico-cli" });
  }
  if (project.detected.webxr && !project.markers.iwsdkConfig) {
    missing.push({ id: "iwsdk-config", detail: "iwsdk.config.json not detected", tool: "iwsdk" });
  }
  if (project.detected.unreal && !project.markers.unrealMcpPlugin && !project.markers.unrealMcpConfig) {
    missing.push({ id: "unreal-mcp-plugin", detail: "Unreal MCP / ModelContextProtocol plugin not detected in the .uproject or DefaultEngine.ini", tool: "unreal-mcp" });
  }
  if (project.detected.visionos && process.platform !== "darwin") {
    missing.push({ id: "visionos-host", detail: "visionOS builds require macOS with Apple silicon and Xcode; this host cannot build the project.", tool: "xcode" });
  }
  if (project.detected.android && !project.markers.androidManifest) {
    missing.push({ id: "android-manifest", detail: "AndroidManifest.xml not detected", tool: "android-xr" });
  }
  const routes = officialRoutesFor({
    platform: project.detected.visionos ? "visionos" : project.detected.metaQuest ? "meta-quest" : project.detected.pico ? "pico" : project.detected.webxr ? "webxr" : input.platform,
    engine: project.detected.visionos ? "visionos-native" : project.detected.unity ? "unity" : project.detected.unreal ? "unreal" : project.detected.webxr ? "webxr" : input.engine,
    task: "project audit",
  });
  const commands = [];
  if (project.detected.pico) commands.push("pico-cli project detect --project \"" + project.root + "\" --format json");
  if (project.detected.unity) commands.push("Open Unity and enable Project Settings > AI > Unity MCP.");
  if (project.detected.unreal) commands.push("Connect the MCP client to http://127.0.0.1:8000/mcp.");
  if (project.detected.webxr) commands.push("npx @iwsdk/cli mcp inspect");
  if (project.detected.visionos) commands.push("xcodebuild -version");
  if (project.detected.metaQuest) commands.push("npx -y metavr@latest doctor");
  const detectedAny = Object.values(project.detected).some(Boolean) || project.mcpServers.length > 0;
  return {
    summary: "Project toolchain audit: " + project.root,
    status: missing.length ? "gaps-found" : detectedAny ? "no-known-gaps" : "not-a-project",
    project,
    routes,
    missing,
    commands,
    nextActions: missing.length ? ["Resolve the listed gaps with the owning official tool.", "Re-run vr_project_audit."] : ["Run vr_toolchain to verify installed CLIs and MCP servers."],
    evidence: evidence(db, [project.detected.unity ? "Unity XR project setup" : "", project.detected.pico ? "PICO project setup" : "", project.detected.unreal ? "Unreal XR project setup" : "", project.detected.webxr ? "IWSDK project setup" : ""], { max: 6 }),
    nextTools: ["vr_guide", "vr_toolchain", "vr_verify", "vr_learn"],
    caveat: "This audit reads project files only. It does not prove that the Editor, device, or MCP server is connected.",
  };
}

const TOOLS = [
  {
    name: "vr_toolchain",
    title: "Official VR toolchain status and routing",
    description: "Use before starting a VR/XR task when you need to know which official tools are installed, ready, or missing, or whether to use Meta metavr, PICO pico-cli/pico-dev-knowledge, Unity MCP, Unreal MCP, IWSDK, adb, or fold. Read-only: detects CLIs, project markers, and MCP registration; returns exact official setup commands and routes. Never installs or changes device state.",
    inputSchema: {
      type: "object",
      properties: {
        task: { type: "string", description: "Task or symptom to route, e.g. 'Quest logcat', 'PICO knowledge query', 'Unity scene edit'." },
        platform: { type: "string", description: "Optional platform: meta-quest, pico, pcvr, webxr, visionos." },
        engine: { type: "string", description: "Optional engine: unity, unreal, openxr-native, pico-spatial, webxr, visionos-native." },
        projectRoot: { type: "string", description: "Optional absolute project directory to inspect for markers and MCP config." },
        probe: { type: "boolean", description: "Probe installed CLI knowledge state (default true). Does not install or sign in." },
      },
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_guide",
    title: "Official implementation guide",
    description: "Use when the user asks how to implement a VR feature or stage, such as hand tracking, passthrough, spatial anchors, performance profiling, device debugging, store submission, Unity/Unreal Editor work, or WebXR runtime verification. Maps the goal to ordered official tools, commands, documentation, and acceptance checks. It does not execute anything.",
    inputSchema: {
      type: "object",
      properties: {
        goal: { type: "string", description: "What the user wants to implement or verify, in their own words." },
        platform: { type: "string", description: "Optional platform: meta-quest, pico, pcvr, webxr, visionos." },
        engine: { type: "string", description: "Optional engine: unity, unreal, openxr-native, pico-spatial, webxr, visionos-native." },
        stage: { type: "string", description: "Optional stage filter. The response's allowedStages lists valid values for the selected workflow (for example setup, implement, validate, or verify)." },
        projectRoot: { type: "string", description: "Optional project directory for readiness and marker checks." },
        client: { type: "string", description: "Optional AI client name." },
        probe: { type: "boolean", description: "Read-only readiness probe (default true)." },
      },
      required: ["goal"],
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_setup",
    title: "Official tool setup and usage guide",
    description: "Use when an official tool is missing or setup-required, or when the user asks how to install, connect, verify, or use metavr, pico-cli, Unity MCP, Unreal MCP, IWSDK, adb, or fold. Returns detailed prerequisites, commands, verification, usage examples, troubleshooting, warnings, and sources. It only returns instructions; it never installs or executes.",
    inputSchema: {
      type: "object",
      properties: {
        tool: { type: "string", description: "Official tool id: metavr, pico-cli, unity-mcp, unreal-mcp, iwsdk, adb, fold." },
        platform: { type: "string", description: "Optional platform if tool is omitted." },
        engine: { type: "string", description: "Optional engine if tool is omitted." },
        task: { type: "string", description: "Optional task if tool is omitted." },
        client: { type: "string", description: "Optional AI client name for config notes." },
        projectRoot: { type: "string", description: "Optional project directory for context." },
        probe: { type: "boolean", description: "Read-only readiness probe for CLI-based tools (default true)." },
      },
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_verify",
    title: "Verify a VR claim against official sources",
    description: "Use before stating an API signature, capability, permission, version, store rule, or platform behavior as fact. Returns an evidence status (official-required, local-evidence-only, or needs-verification), the exact official MCP tools to call, local documentation evidence, and a no-guess answer policy.",
    inputSchema: {
      type: "object",
      properties: {
        claim: { type: "string", description: "The claim, API, feature, or version statement to verify." },
        platform: { type: "string", description: "Optional platform: meta-quest, pico, pcvr, webxr, visionos." },
        engine: { type: "string", description: "Optional engine/runtime." },
        version: { type: "string", description: "Optional exact SDK/runtime/spec version." },
      },
      required: ["claim"],
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_learn",
    title: "Official VR learning path",
    description: "Use when the user asks how to start, learn, or set up a VR project for Meta Quest, PICO, Unity, Unreal, OpenXR, or WebXR. Returns the official tutorial sequence, why each step matters, completion criteria, official tool handoffs, and local evidence.",
    inputSchema: {
      type: "object",
      properties: {
        platform: { type: "string", description: "Optional platform: meta-quest, pico, pcvr, webxr, visionos." },
        engine: { type: "string", description: "Optional engine/runtime." },
        goal: { type: "string", description: "Optional learning goal, e.g. first project, hand tracking, passthrough." },
      },
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_project_audit",
    title: "Audit a VR project's official tooling",
    description: "Use when the user asks whether a Unity, Unreal, PICO, Android, or WebXR project is set up for official VR tooling. Reads project markers (ProjectVersion.txt, Packages/manifest.json, *.uproject, Gradle, AndroidManifest.xml, .pico-env.json, iwsdk.config.json, .mcp.json) and reports gaps and official next actions. Read-only and does not modify the project.",
    inputSchema: {
      type: "object",
      properties: {
        projectRoot: { type: "string", description: "Absolute project directory, or a path resolvable from the server process cwd." },
        platform: { type: "string", description: "Optional expected platform." },
        engine: { type: "string", description: "Optional expected engine." },
      },
      required: ["projectRoot"],
    },
    annotations: ANNOTATIONS,
  },
];

function callTool(db, name, args) {
  const input = args || {};
  if (name === "vr_toolchain") return toolchainTool(db, input);
  if (name === "vr_guide") return guideTool(db, input);
  if (name === "vr_setup") return setupTool(db, input);
  if (name === "vr_verify") return verifyTool(db, input);
  if (name === "vr_learn") return learnTool(db, input);
  if (name === "vr_project_audit") return projectAuditTool(db, input);
  throw new Error("Unknown official tooling tool: " + name);
}

export function createOfficialTools(db) {
  return { tools: TOOLS, callTool: (name, args) => callTool(db, name, args) };
}
