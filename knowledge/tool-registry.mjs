// knowledge/tool-registry.mjs - shared MCP tool registry for stdio and HTTP transports.
import { readFileSync } from "node:fs";
import { searchDocs, fetchDoc, stats } from "./lib.mjs";
import { createVrTools } from "./vr-playbook.mjs";
import { createOfficialTools } from "./official-tooling.mjs";
import { promptRegistry } from "./prompts.mjs";

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const searchProps = {
  query: { type: "string", description: "Natural-language or API query." },
  engine: { type: "string", description: "Optional engine filter: native, unity, unreal, spatial, pico-cli, spec." },
  version: { type: "string", description: "Optional exact documentation version filter." },
  limit: { type: "integer", minimum: 1, maximum: 20, description: "Max results (default 8)." },
};
const searchSchema = { type: "object", properties: searchProps, required: ["query"] };

const DOCTOR_TOOL = {
  name: "vr_doctor",
  title: "ParityXR installation and environment doctor",
  description: "Use when ParityXR itself seems broken, on first install, or when the index, tool list, prompts, project markers, MCP config, or official CLI readiness needs a single read-only diagnosis. Returns runtime, index, registry, project, official-tool status, prioritized checks, and next actions. Defaults to probe:false so it is cheap; set probe:true to run CLI checks.",
  inputSchema: {
    type: "object",
    properties: {
      projectRoot: { type: "string", description: "Optional absolute project directory to inspect for markers and MCP config." },
      probe: { type: "boolean", description: "Run installed-CLI probes (default false; can take several seconds)." },
    },
  },
  annotations: READ_ONLY,
};

const DOCS_TOOLS = [
  {
    name: "docs_search",
    title: "Search VR documentation",
    description: "Use for local/offline VR documentation search, or when the official vendor MCP tool is unavailable. For Meta/PICO/Unity/Unreal/WebXR/visionOS API claims, prefer the official tool first; use this corpus as supporting or fallback evidence. Use namespace=visionos only after importing a local visionOS reference. Returns title, namespace, version, URL, and a snippet. Follow with docs_fetch; cite the returned URL/version.",
    inputSchema: { type: "object", properties: Object.assign({ namespace: { type: "string", enum: ["meta", "pico", "openxr", "android", "visionos"] } }, searchProps), required: ["query"] },
    annotations: READ_ONLY,
  },
  {
    name: "meta_docs_search",
    title: "Search Meta documentation",
    description: "Use when the user needs Meta Horizon OS / Quest API details that are not yet narrowed to an exact page. Searches only Meta documentation; cite the returned URL/version.",
    inputSchema: searchSchema,
    annotations: READ_ONLY,
  },
  {
    name: "pico_docs_search",
    title: "Search PICO documentation",
    description: "Use when the user needs PICO Spatial, Unity, Unreal, Native, or pico-cli details that are not yet narrowed to an exact page. Searches only PICO developer docs; cite the returned URL/version.",
    inputSchema: searchSchema,
    annotations: READ_ONLY,
  },
  {
    name: "openxr_docs_search",
    title: "Search OpenXR documentation",
    description: "Use when the user needs OpenXR specification or API details that are not yet narrowed to an exact page. Searches only Khronos OpenXR sources; cite the returned source URL and spec version.",
    inputSchema: searchSchema,
    annotations: READ_ONLY,
  },
  {
    name: "docs_fetch",
    title: "Fetch a documentation page",
    description: "Use after docs_search when exact API behavior, function signatures, flags, permissions, or version-specific wording matters. Returns a bounded local text window by document id, path, or URL. Large pages are truncated with a nextOffset; cite the document in the answer.",
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string", description: "Document id, source path, or URL returned by search." },
        maxChars: { type: "integer", minimum: 1000, maximum: 200000, description: "Maximum body characters to return (default 20000)." },
        offset: { type: "integer", minimum: 0, description: "Body character offset for large pages (default 0)." },
      },
      required: ["key"],
    },
    annotations: READ_ONLY,
  },
  {
    name: "docs_stats",
    title: "Show corpus statistics",
    description: "Use when the user asks what is indexed or which namespaces/versions are available. Returns corpus counts by namespace and engine.",
    inputSchema: { type: "object", properties: {} },
    annotations: READ_ONLY,
  },
];

export const INSTRUCTIONS = [
  "ParityXR is a local-first VR/XR development knowledge gateway. For any VR/XR development request, route to the right tool before answering:",
  "- Architecture, engine/runtime choice, project kickoff: vr_plan.",
  "- Whether a platform/engine supports a capability: vr_capabilities.",
  "- Comparing engines, runtimes, or platforms: vr_compare.",
  "- Stage-based engineering checks (input, rendering, performance, comfort, store, QA): vr_checklist.",
  "- Black screen, crash, tracking loss, stutter, build failure, store rejection: vr_troubleshoot.",
  "- OpenXR/SDK/plugin/Android version compatibility: vr_compatibility.",
  "- Porting between engines, platforms, or PC VR and standalone: vr_migration.",
  "Official tools come first: call vr_toolchain before a task when you need to know whether Meta metavr, PICO pico-cli/pico-dev-knowledge, Unity MCP, Unreal MCP, IWSDK, adb, or fold are installed and ready.",
  "If a tool is missing or setup-required, call vr_setup to return the full install/connect/verify/usage guide. Do not install or reconfigure the user's machine without approval.",
  "When the user asks how to implement a feature or stage, call vr_guide to map the goal to official tools, ordered steps, docs, and acceptance checks.",
  "For official tutorials and first-project paths, call vr_learn. For project markers and missing official setup, call vr_project_audit.",
  "- Meta docs, Quest devices, logcat, screenshots, Perfetto, store checks: use metavr.",
  "- PICO knowledge, emulator, device, app, logs, perf: use pico-cli / pico-dev-knowledge.",
  "- Unity Editor automation: use Unity MCP; Unreal Editor automation: use Unreal MCP (experimental); WebXR runtime: use IWSDK.",
  "Before stating an API, capability, permission, version, or store rule as fact, call vr_verify and then the listed official tool. If the official tool is unavailable, fetch the official documentation page and cite it, or label the claim needs-verification.",
  "For exact API behavior, permissions, flags, or version-specific details, call docs_search and then docs_fetch; never give a definitive API answer from snippets alone. Cite namespace, URL, and version.",
  "The bundled starter index contains only an OpenXR API reference page; if local evidence is thin, say so and label conclusions as needs-verification rather than inventing platform support.",
  "MCP prompts vr-start, vr-implement, vr-debug, vr-ship, and vr-verify encode these workflows when the client supports prompts.",
  "If ParityXR itself seems misconfigured, or the index/tool list/project MCP config is unclear, call vr_doctor; it is read-only and defaults to probe:false.",
].join("\n");

function packageVersion() {
  try {
    return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version || "0.0.0";
  } catch (error) {
    return "0.0.0";
  }
}

function doctorTool(db, input, context) {
  const probe = input.probe === true;
  const docs = stats(db);
  const toolchain = context.official.callTool("vr_toolchain", {
    projectRoot: input.projectRoot,
    probe,
  });
  const checks = [];
  const add = (id, status, detail, action) => checks.push({ id, status, detail, action: action || null });
  const [major, minor] = String(process.versions.node).split(".").map(Number);
  const nodeOk = major > 22 || (major === 22 && minor >= 13);
  add("runtime.node", nodeOk ? "pass" : "error", "Node " + process.versions.node + " on " + process.platform + "/" + process.arch, nodeOk ? null : "Upgrade to Node >=22.13.");
  add("index.docs", docs.total > 0 ? (docs.total === 1 ? "warn" : "pass") : "error", docs.total + " documents in " + (db.__parityxrPath || "the active index"), docs.total > 1 ? null : "Set PARITYXR_INDEX to a full local index; the starter contains one OpenXR page.");
  const required = ["docs_search", "docs_fetch", "vr_plan", "vr_guide", "vr_setup", "vr_verify", "vr_toolchain", "vr_learn", "vr_project_audit", "vr_doctor"];
  const missing = required.filter((name) => !context.tools.some((tool) => tool.name === name));
  add("registry.tools", missing.length ? "error" : "pass", context.tools.length + " tools" + (missing.length ? "; missing " + missing.join(", ") : ""), missing.length ? "Reinstall or rebuild the package." : null);
  add("registry.prompts", context.prompts.length === 5 ? "pass" : "warn", context.prompts.length + " prompts", context.prompts.length === 5 ? null : "Check knowledge/prompts.mjs.");
  const pico = toolchain.tools.find((tool) => tool.id === "pico-cli");
  if (pico?.status === "setup-required") add("tool.pico-knowledge", "warn", "pico-cli is installed but its knowledge is not ready.", "Call vr_setup(tool=\"pico-cli\") and run the documented setup with the user's chosen region/host.");
  const fold = toolchain.tools.find((tool) => tool.id === "fold");
  if (fold?.status === "degraded") add("tool.fold-stdio", "info", "fold is present without fold-stdio; stdio vendor servers cannot be federated.", "Use direct stdio client config or install fold-stdio.");
  const xcode = toolchain.tools.find((tool) => tool.id === "xcode");
  if (xcode?.status === "unsupported-host") add("tool.xcode-host", "info", "visionOS/Xcode cannot run on this host.", "Use a Mac with Apple silicon and Xcode for visionOS builds.");
  if (!probe) add("probe.skipped", "info", "CLI probes were skipped (probe:false).", "Call vr_doctor with probe:true when you need readiness.");
  if (input.projectRoot && toolchain.project?.exists === false) {
    add("project.root", "warn", "Project path not found: " + toolchain.project.root, "Pass an existing absolute project directory.");
  }
  const detected = Object.values(toolchain.project?.detected || {}).some(Boolean);
  add("project.markers", detected ? "pass" : "info", detected ? "Project markers detected." : "No Unity/Unreal/PICO/WebXR/Android project markers found.", detected ? null : "Pass projectRoot if you expected a project.");
  if (toolchain.project?.mcpServers?.length) {
    add("project.mcp", "pass", "MCP config found: " + toolchain.project.mcpServers.map((item) => item.file).join(", "), null);
  } else {
    add("project.mcp", "info", "No project-level MCP config found.", "Configure the client directly or run vr_setup with a client name.");
  }
  const status = checks.some((check) => check.status === "error") ? "error" : checks.some((check) => check.status === "warn") ? "warnings" : "ok";
  const nextActions = [...new Set(checks.map((check) => check.action).filter(Boolean))];
  return {
    summary: "ParityXR doctor: " + status,
    status,
    runtime: { node: process.versions.node, platform: process.platform, arch: process.arch, cwd: process.cwd() },
    package: { version: packageVersion(), tools: context.tools.length, prompts: context.prompts.length },
    index: {
      path: db.__parityxrPath || null,
      docs: docs.total,
      byNamespace: docs.byNamespace,
      byEngine: docs.byEngine,
    },
    project: {
      root: toolchain.project?.root || null,
      exists: toolchain.project?.exists ?? null,
      detected: toolchain.project?.detected || null,
      markers: toolchain.project?.markers || null,
      mcpServers: toolchain.project?.mcpServers || [],
    },
    officialTools: toolchain.tools.map((tool) => ({
      id: tool.id,
      status: tool.status,
      installed: tool.installed,
      version: tool.version || null,
      skipped: Boolean(tool.skipped),
    })),
    checks,
    nextActions,
    nextTools: status === "ok" ? ["vr_toolchain", "vr_guide"] : ["vr_setup", "vr_toolchain", "vr_guide"],
    caveat: "This is a read-only self-test. It does not install tools, start Editors, sign in, or change device state.",
  };
}

export function createToolRegistry(db) {
  const vr = createVrTools(db);
  const official = createOfficialTools(db);
  const prompts = promptRegistry();
  const tools = [...DOCS_TOOLS, ...vr.tools, ...official.tools, DOCTOR_TOOL];
  const officialNames = new Set(official.tools.map((tool) => tool.name));
  function callTool(name, args) {
    const input = args || {};
    if (name === "vr_doctor") return doctorTool(db, input, { tools, prompts: prompts.prompts, official });
    if (name === "docs_search") return searchDocs(db, input.query, { namespace: input.namespace, engine: input.engine, version: input.version, limit: input.limit });
    if (name === "meta_docs_search") return searchDocs(db, input.query, { namespace: "meta", engine: input.engine, version: input.version, limit: input.limit });
    if (name === "pico_docs_search") return searchDocs(db, input.query, { namespace: "pico", engine: input.engine, version: input.version, limit: input.limit });
    if (name === "openxr_docs_search") return searchDocs(db, input.query, { namespace: "openxr", engine: input.engine, version: input.version, limit: input.limit });
    if (name === "docs_fetch") {
      const key = String(input.key || "").trim();
      if (!key) throw new Error("docs_fetch requires key: pass a document id, path, or URL returned by docs_search.");
      const row = fetchDoc(db, key);
      if (!row) throw new Error("Document not found: " + key + ". Use docs_search with a shorter query to find a valid id.");
      const totalChars = String(row.body || "").length;
      const offset = Math.max(0, Number(input.offset) || 0);
      if (offset >= totalChars && totalChars > 0) {
        throw new Error("Offset " + offset + " is past the end of the document (" + totalChars + " chars). Use offset 0 or a smaller value.");
      }
      const maxChars = Math.min(Math.max(Number(input.maxChars) || 20000, 1000), 200000);
      const body = String(row.body || "").slice(offset, offset + maxChars);
      return Object.assign({}, row, {
        body,
        totalChars,
        offset,
        maxChars,
        truncated: offset + body.length < totalChars,
        nextOffset: offset + body.length < totalChars ? offset + body.length : null,
      });
    }
    if (name === "docs_stats") return stats(db);
    if (officialNames.has(name)) return official.callTool(name, input);
    if (name.startsWith("vr_")) return vr.callTool(name, input);
    throw new Error("Unknown tool: " + name);
  }
  return { tools, callTool, instructions: INSTRUCTIONS, prompts: prompts.prompts, getPrompt: prompts.getPrompt };
}
