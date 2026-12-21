// knowledge/vr-playbook.mjs - VR development decision, capability, checklist, troubleshooting, compatibility, and migration tools.
import { readFileSync } from "node:fs";
import { searchDocs } from "./lib.mjs";
import { verificationFor } from "./official-tooling.mjs";

const PLAYBOOK = JSON.parse(readFileSync(new URL("../data/vr-playbook.json", import.meta.url), "utf8"));
const ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function normalize(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function textOf(input) {
  return [input.project, input.distribution, input.constraints, ...(input.targetPlatforms || []), ...(input.teamSkills || []), ...(input.features || [])].filter(Boolean).join(" ").toLowerCase();
}

function findEntry(map, value) {
  if (!value) return null;
  const wanted = normalize(value);
  if (!wanted) return null;
  if (map[wanted]) return { key: wanted, profile: map[wanted], score: 100 };
  const wantedWords = wanted.split("-").filter((word) => word.length >= 3);
  let best = null;
  let bestScore = 0;
  for (const [key, profile] of Object.entries(map)) {
    const labels = [key, profile.title, ...(profile.aliases || [])].map(normalize).filter(Boolean);
    let score = 0;
    for (const label of labels) {
      if (label === wanted) {
        score = Math.max(score, 100);
        continue;
      }
      if (label.length >= 3 && wanted.length >= 3 && (label.startsWith(wanted + "-") || label.endsWith("-" + wanted) || label.includes("-" + wanted + "-"))) {
        score = Math.max(score, 60);
      }
      const labelWords = label.split("-").filter((word) => word.length >= 3);
      const overlap = labelWords.filter((word) => wantedWords.includes(word)).length;
      if (overlap) score = Math.max(score, 40 + overlap * 10);
    }
    if (score > bestScore) { best = { key, profile, score }; bestScore = score; }
  }
  return best;
}

function resolveOption(value) {
  const engine = findEntry(PLAYBOOK.engines, value);
  const platform = findEntry(PLAYBOOK.platforms, value);
  const exactEngine = PLAYBOOK.engines[normalize(value)];
  const exactPlatform = PLAYBOOK.platforms[normalize(value)];
  if (exactEngine) return { key: normalize(value), profile: exactEngine, kind: "engine" };
  if (exactPlatform) return { key: normalize(value), profile: exactPlatform, kind: "platform" };
  if (engine && platform) {
    return engine.score > platform.score
      ? { key: engine.key, profile: engine.profile, kind: "engine" }
      : { key: platform.key, profile: platform.profile, kind: "platform" };
  }
  if (platform) return { key: platform.key, profile: platform.profile, kind: "platform" };
  if (engine) return { key: engine.key, profile: engine.profile, kind: "engine" };
  return null;
}

function canonicalOption(value) {
  const resolved = resolveOption(value);
  return resolved ? resolved.key : normalize(value);
}

function platformNamespace(platform) {
  const key = normalize(platform && platform.key);
  return { "meta-quest": "meta", pico: "pico", pcvr: "openxr", visionos: "visionos" }[key] || null;
}

function evidence(db, queries, options) {
  const opts = options || {};
  const found = new Map();
  for (const query of queries.filter(Boolean)) {
    let rows = [];
    try {
      rows = searchDocs(db, query, {
        namespace: opts.namespace,
        engine: opts.engine,
        limit: opts.limit || 3,
      });
    } catch (error) { /* keep collecting other queries */ }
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

function officialFor(platform, engine, task) {
  return verificationFor({ platform, engine, task });
}

function sourceList(profile) {
  if (!profile || !Array.isArray(profile.sources)) return [];
  return profile.sources.map((source) => (typeof source === "string" ? { title: source, url: source } : source));
}

function performanceBudget(platform, engine) {
  const key = normalize(platform);
  const budget = PLAYBOOK.performanceBudgets[key];
  if (budget) return Object.assign({ platform: key, status: "curated" }, budget);
  return {
    platform: key || null,
    engine: normalize(engine) || null,
    status: "not-curated",
    notes: ["Set a frame-time budget from the target refresh rate and profile on the exact device.", "Do not reuse another platform's thermal or GPU conclusions."],
  };
}

function candidateScore(key, profile, input) {
  const text = textOf(input);
  const targets = (input.targetPlatforms || []).map(normalize);
  const skills = (input.teamSkills || []).map(normalize);
  let score = key === "unity" || key === "unreal" || key === "openxr-native" ? 1 : 0;
  const reasons = [];
  for (const signal of profile.signals || []) {
    const normalizedSignal = normalize(signal);
    if (normalizedSignal && text.includes(normalizedSignal)) {
      score += 2;
      reasons.push("matches requirement: " + signal);
    }
  }
  if (skills.some((skill) => (profile.aliases || []).map(normalize).includes(skill) || normalize(profile.title) === skill)) {
    score += 4;
    reasons.push("matches team skill");
  }
  if (targets.includes("webxr") || targets.includes("web")) {
    if (key === "webxr") { score += 6; reasons.push("targets WebXR"); }
  }
  if (targets.includes("pico")) {
    if (key === "pico-spatial") { score += 4; reasons.push("targets PICO spatial workflows"); }
    else if (["unity", "unreal", "openxr-native"].includes(key)) { score += 1; reasons.push("targets PICO via OpenXR"); }
  }
  if (targets.includes("meta-quest") && ["unity", "unreal", "openxr-native"].includes(key)) {
    score += 2;
    reasons.push("targets Meta Quest");
  }
  if (targets.includes("pcvr") && ["unity", "unreal", "openxr-native"].includes(key)) {
    score += 2;
    reasons.push("targets PC VR");
  }
  if (targets.includes("visionos") && key === "visionos-native") {
    score += 6;
    reasons.push("targets visionOS/Apple Vision Pro");
  }
  if ((text.includes("visionos") || text.includes("vision pro")) && key === "visionos-native") {
    score += 5;
    reasons.push("matches visionOS requirement");
  }
  if (text.includes("godot") && key === "godot") { score += 5; reasons.push("matches Godot requirement"); }
  return { score, reasons };
}

function planTool(db, input) {
  const project = String(input.project || "").trim();
  if (!project) throw new Error("vr_plan requires a project description");
  const platforms = (input.targetPlatforms || []).map((value) => findEntry(PLAYBOOK.platforms, value)).filter(Boolean);
  const candidates = new Map(Object.entries(PLAYBOOK.engines).map(([key, profile]) => [key, profile]));
  const text = textOf(input);
  if (platforms.some((item) => item.key === "pico") || text.includes("pico") || text.includes("spatial")) candidates.set("pico-spatial", PLAYBOOK.engines["pico-spatial"]);
  if (platforms.some((item) => item.key === "webxr") || text.includes("webxr") || text.includes("webspatial")) candidates.set("webxr", PLAYBOOK.engines.webxr);
  if (text.includes("godot")) candidates.set("godot", PLAYBOOK.engines.godot);

  const normalizedInput = Object.assign({}, input, { targetPlatforms: platforms.map((item) => item.key) });
  const ranked = [...candidates.entries()].map(([key, profile]) => {
    const scored = candidateScore(key, profile, normalizedInput);
    return {
      engine: key,
      title: profile.title,
      score: scored.score,
      reasons: scored.reasons,
      bestFor: profile.bestFor,
      strengths: profile.strengths,
      tradeoffs: profile.tradeoffs,
      sources: sourceList(profile),
    };
  }).sort((a, b) => b.score - a.score).slice(0, 3);

  const best = ranked[0];
  const verification = officialFor(platforms[0] ? platforms[0].key : null, best ? best.engine : null, project);
  const queries = [
    best ? best.title + " OpenXR" : "",
    best ? best.title + " XR performance" : "",
    "OpenXR architecture",
    ...platforms.map((item) => item.profile.queries[0]),
  ];
  return {
    summary: "Architecture starting point for: " + project,
    recommendation: best ? {
      engine: best.engine,
      title: best.title,
      rationale: best.reasons.length ? best.reasons : ["baseline candidate for a VR project"],
      bestFor: best.bestFor,
      tradeoffs: best.tradeoffs,
    } : null,
    candidates: ranked,
    openQuestions: [
      "Which devices, runtimes, and minimum OS versions must be supported?",
      "Is distribution through a store, enterprise sideload, web, or prototype only?",
      "Which team skills are available: C#, C++, Kotlin/Android, web/TypeScript, or technical art?",
      "Which capabilities are hard requirements rather than nice-to-have?",
      "What are the frame-rate, session-length, comfort, privacy, and accessibility targets?",
    ],
    adrOutline: [
      "Context and product goal",
      "Requirements and constraints",
      "Candidate architectures",
      "Decision and rationale",
      "Consequences and tradeoffs",
      "Risks and mitigations",
      "Official sources and local evidence",
    ],
    evidence: evidence(db, queries, { max: 6 }),
    performanceBudget: platforms[0] ? performanceBudget(platforms[0].key, best ? best.engine : null) : null,
    officialTools: verification.officialTools,
    verification,
    nextTools: ["vr_toolchain", "vr_verify", "vr_capabilities", "vr_checklist", "docs_search"],
    caveat: "This is a decision framework, not a substitute for a team-specific ADR; verify engine/platform support against current official docs.",
  };
}

function capabilitiesTool(db, input) {
  const feature = String(input.feature || "").trim();
  if (!feature) throw new Error("vr_capabilities requires a feature");
  const capability = findEntry(PLAYBOOK.capabilities, feature);
  const platform = findEntry(PLAYBOOK.platforms, input.platform);
  const engine = findEntry(PLAYBOOK.engines, input.engine);
  const title = capability ? capability.profile.title : feature;
  const details = capability ? capability.profile : {
    title: feature,
    considerations: ["Check the current runtime/platform documentation before treating this capability as supported.", "Define a fallback path and test it on the target device."],
    queries: [feature, feature + " OpenXR"],
    sources: [],
  };
  const queries = [
    ...(details.queries || []),
    platform ? feature + " " + platform.profile.title : "",
    engine ? feature + " " + engine.profile.title : "",
    feature + " OpenXR",
  ];
  const namespace = platformNamespace(platform);
  let found = evidence(db, queries, { namespace, max: 6 });
  if (!found.length && namespace) found = evidence(db, queries, { max: 6 });
  const verification = officialFor(platform ? platform.key : null, engine ? engine.key : null, feature);
  return {
    summary: "Capability check: " + title + (platform ? " on " + platform.profile.title : "") + (engine ? " with " + engine.profile.title : ""),
    capability: { id: capability ? capability.key : normalize(feature), title, considerations: details.considerations },
    platform: platform ? { id: platform.key, title: platform.profile.title, runtime: platform.profile.runtime, constraints: platform.profile.constraints } : null,
    engine: engine ? { id: engine.key, title: engine.profile.title, tradeoffs: engine.profile.tradeoffs } : null,
    status: "check-docs",
    questions: [
      "Is this a hard requirement or an optional enhancement?",
      "Which exact device, OS, runtime, and SDK versions are in scope?",
      "What is the fallback when the capability or permission is unavailable?",
      "Does the platform require a permission, consent flow, or store disclosure?",
    ],
    evidence: found,
    sources: [...sourceList(platform && platform.profile), ...sourceList(engine && engine.profile), ...(details.sources || []).map((url) => ({ title: title + " source", url }))],
    officialTools: verification.officialTools,
    verification,
    nextTools: ["vr_verify", "vr_toolchain", "docs_fetch", "vr_checklist", "vr_troubleshoot"],
    caveat: "Capability support is version- and device-specific. Treat this as a research checklist and verify with the cited docs or device.",
  };
}

function compareTool(db, input) {
  const options = (input.options || []).map((value) => {
    const resolved = resolveOption(value);
    if (resolved) return resolved;
    return { key: normalize(value), profile: { title: value, known: false, strengths: [], tradeoffs: [] }, kind: "unknown" };
  });
  if (options.length < 2) throw new Error("vr_compare requires at least two options");
  const dimensions = (input.dimensions && input.dimensions.length ? input.dimensions : ["performance", "ecosystem", "iteration", "portability", "buildSize", "teamFit", "platformAccess"]);
  const rows = options.map((option) => {
    const values = {};
    for (const dimension of dimensions) {
      values[dimension] = option.profile.dimensions && option.profile.dimensions[dimension]
        ? option.profile.dimensions[dimension]
        : option.profile.known === false
          ? "unknown"
          : dimension === "constraints" || dimension === "tradeoffs"
            ? (option.profile.tradeoffs || option.profile.constraints || []).join("; ")
            : dimension === "strengths"
              ? (option.profile.strengths || []).join("; ")
              : "not-curated";
    }
    return { id: option.key, title: option.profile.title, kind: option.kind, known: option.profile.known !== false, values, sources: sourceList(option.profile) };
  });
  const queries = options.flatMap((option) => [option.profile.title + " XR", option.profile.title + " OpenXR"]);
  const platformOption = options.find((option) => option.kind === "platform");
  const engineOption = options.find((option) => option.kind === "engine");
  const verification = officialFor(platformOption ? platformOption.key : null, engineOption ? engineOption.key : null, "compare engines");
  return {
    summary: "Comparison of " + options.map((option) => option.profile.title).join(" vs "),
    options: rows,
    tradeoffs: options.map((option) => ({ title: option.profile.title, tradeoffs: option.profile.tradeoffs || option.profile.constraints || [] })),
    axisNote: options.some((option) => option.kind === "platform") && options.some((option) => option.kind === "engine")
      ? "Mixed platform and engine options: performance values describe different layers and are not directly interchangeable."
      : null,
    recommendation: "Choose against the target platform, team skills, and performance ceiling; verify capability support before committing.",
    evidence: evidence(db, queries, { max: 6 }),
    officialTools: verification.officialTools,
    verification,
    nextTools: ["vr_plan", "vr_verify", "vr_capabilities", "docs_search"],
    caveat: "Comparison is a starting point. Engine/platform capability and pricing change; verify against current official docs.",
  };
}

function checklistTool(db, input) {
  const requested = normalize(input.stage || "all");
  const stages = requested === "all" ? Object.keys(PLAYBOOK.checklists) : [requested];
  const unknown = stages.filter((stage) => !PLAYBOOK.checklists[stage]);
  if (unknown.length) throw new Error("Unknown checklist stage: " + unknown.join(", "));
  const platform = findEntry(PLAYBOOK.platforms, input.platform);
  const engine = findEntry(PLAYBOOK.engines, input.engine);
  const stageQueries = {
    intake: ["VR project requirements", "target devices"],
    architecture: ["OpenXR architecture", "engine selection"],
    input: ["OpenXR action bindings", "hand tracking input"],
    rendering: ["OpenXR swapchain", "composition layers", "multiview"],
    performance: ["VR performance", "frame timing", "thermal"],
    comfort: ["VR comfort", "locomotion"],
    store: ["store submission", "manifest permissions"],
    qa: ["VR testing", "device matrix"],
    gameplay: ["VR game design", "interaction", "comfort", "multiplayer"],
    release: ["VR release", "store validation", "device matrix"],
    visionos: ["visionOS spatial UI", "visionOS immersive space", "visionOS performance", "visionOS privacy"],
  };
  const sections = stages.map((stage) => ({
    stage,
    items: PLAYBOOK.checklists[stage],
    queries: [...(stageQueries[stage] || []), platform ? (stageQueries[stage] || [])[0] + " " + platform.profile.title : "", engine ? (stageQueries[stage] || [])[0] + " " + engine.profile.title : ""].filter(Boolean),
  }));
  const queries = sections.flatMap((section) => section.queries);
  const verification = officialFor(platform ? platform.key : null, engine ? engine.key : null, stages.join(" "));
  return {
    summary: "VR engineering checklist: " + stages.join(", "),
    platform: platform ? platform.profile.title : null,
    engine: engine ? engine.profile.title : null,
    performanceBudget: stages.some((stage) => stage === "performance" || stage === "gameplay" || stage === "all")
      ? performanceBudget(platform ? platform.key : null, engine ? engine.key : null)
      : null,
    sections,
    evidence: evidence(db, queries, { max: 6 }),
    officialTools: verification.officialTools,
    verification,
    nextTools: ["vr_toolchain", "vr_verify", "docs_search", "vr_plan", "vr_troubleshoot"],
    caveat: "Checklist items are engineering prompts; adapt them to the target platform, engine, and store requirements.",
  };
}

function troubleshootTool(db, input) {
  const symptom = String(input.symptom || "").trim();
  if (!symptom) throw new Error("vr_troubleshoot requires a symptom");
  const wanted = normalize(symptom);
  const words = wanted.split("-").filter((word) => word.length >= 3);
  let best = null;
  let bestScore = 0;
  for (const entry of PLAYBOOK.troubleshooting) {
    const labels = [entry.id, entry.title, ...(entry.symptoms || [])].map(normalize);
    let score = 0;
    for (const label of labels) {
      if (label === wanted) score += 10;
      else if (label.includes(wanted) || wanted.includes(label)) score += 5;
      else score += words.filter((word) => label.includes(word)).length;
    }
    if (score > bestScore) { best = entry; bestScore = score; }
  }
  const platform = findEntry(PLAYBOOK.platforms, input.platform);
  const engine = findEntry(PLAYBOOK.engines, input.engine);
  const issue = best || {
    id: "unclassified",
    title: symptom,
    causes: ["Not enough information to narrow the cause yet."],
    checks: ["Record the exact device, OS, runtime, engine, SDK, and reproduction steps.", "Collect logs and a minimal repro before changing code."],
    queries: [symptom, symptom + " OpenXR"],
    nextTools: ["docs_search", "docs_fetch"],
  };
  const queries = [
    ...(issue.queries || []),
    platform ? symptom + " " + platform.profile.title : "",
    engine ? symptom + " " + engine.profile.title : "",
    input.runtimeVersion ? symptom + " " + input.runtimeVersion : "",
  ];
  const namespace = platformNamespace(platform);
  let found = evidence(db, queries, { namespace, max: 6 });
  if (!found.length && namespace) found = evidence(db, queries, { max: 6 });
  const verification = officialFor(platform ? platform.key : null, engine ? engine.key : null, symptom);
  return {
    summary: "Troubleshooting: " + issue.title,
    matchedIssue: { id: issue.id, title: issue.title, confidence: best ? "candidate-match" : "unclassified" },
    likelyCauses: issue.causes,
    checks: issue.checks,
    evidence: found,
    officialTools: verification.officialTools,
    verification,
    nextTools: ["vr_toolchain", "vr_verify", ...(issue.nextTools || ["docs_search", "docs_fetch", "vr_compatibility"])],
    caveat: "This is a diagnostic checklist, not a confirmed diagnosis. Confirm with logs, a minimal repro, and the exact runtime/device versions.",
  };
}

function compatibilityTool(db, input) {
  const component = String(input.component || "").trim();
  if (!component) throw new Error("vr_compatibility requires a component");
  const entry = findEntry(PLAYBOOK.compatibility, component);
  const profile = entry ? entry.profile : {
    title: component,
    notes: ["No curated compatibility entry; verify against the official release notes."],
    checks: ["Record the exact component, version, runtime, OS, and device.", "Check the official release notes and migration guide."],
    queries: [component + " version compatibility"],
    sources: [],
  };
  const queries = [...(profile.queries || []), input.version ? component + " " + input.version : "", component + " compatibility"];
  const namespace = /visionos|vision pro|xcode|realitykit/i.test(component) ? "visionos" : /openxr/i.test(component) ? "openxr" : /pico/i.test(component) ? "pico" : /meta|quest/i.test(component) ? "meta" : undefined;
  let found = evidence(db, queries, { namespace, max: 6 });
  if (!found.length && namespace) found = evidence(db, queries, { max: 6 });
  const platform = /visionos|vision pro|xcode|realitykit/i.test(component) ? "visionos" : /pico/i.test(component) ? "pico" : /meta|quest/i.test(component) ? "meta-quest" : /openxr/i.test(component) ? "pcvr" : null;
  const verification = officialFor(platform, null, component + " compatibility");
  return {
    summary: "Compatibility check: " + profile.title + (input.version ? " " + input.version : ""),
    component: { id: entry ? entry.key : normalize(component), title: profile.title, requestedVersion: input.version || null },
    status: "verify",
    notes: profile.notes,
    checks: profile.checks,
    evidence: found,
    sources: (profile.sources || []).map((url) => ({ title: profile.title + " source", url })),
    officialTools: verification.officialTools,
    verification,
    nextTools: ["vr_toolchain", "vr_verify", "vr_troubleshoot", "vr_checklist", "docs_search"],
    caveat: "Compatibility is version-specific. Use the exact component/runtime versions and current official release notes.",
  };
}

function migrationTool(db, input) {
  const from = String(input.from || "").trim();
  const to = String(input.to || "").trim();
  if (!from || !to) throw new Error("vr_migration requires from and to");
  const fromKey = canonicalOption(from);
  const toKey = canonicalOption(to);
  const direct = PLAYBOOK.migrations.find((item) => normalize(item.from) === fromKey && normalize(item.to) === toKey);
  const reverse = direct ? null : PLAYBOOK.migrations.find((item) => normalize(item.from) === toKey && normalize(item.to) === fromKey);
  const entry = direct || reverse;
  const direction = direct ? "direct" : reverse ? "reverse" : "generic";
  const profile = entry || {
    id: "generic",
    from,
    to,
    phases: ["Inventory engine/platform-specific code, assets, input, rendering, and store integration", "Define a feature parity matrix", "Port a vertical slice first", "Re-profile and re-test on target devices", "Rebuild packaging and store validation"],
    risks: ["unknown platform/API gaps", "performance differences", "input and rendering behavior changes", "store and permission differences"],
    checks: ["Keep a parity matrix and a rollback path", "Measure performance and comfort before full port", "Test every supported input and device", "Run the destination store's validation"],
    queries: [from + " to " + to + " VR", to + " OpenXR"],
  };
  const reversePhases = [
    "Inventory the destination platform/runtime APIs, input, rendering, and store services",
    "Build a destination-side feature parity matrix and identify unsupported features",
    "Port a vertical slice and establish build/install on target hardware",
    "Profile and re-test performance, comfort, and input on device",
    "Rebuild packaging, permissions, signing, and store validation",
    "Keep a rollback path and document intentional feature removals",
  ];
  const queries = [
    from + " to " + to + " XR",
    ...(direction === "reverse" ? [to + " to " + from + " migration"] : (profile.queries || [])),
  ];
  const verification = officialFor(null, null, from + " to " + to + " migration");
  return {
    summary: "Migration plan: " + from + " to " + to + (input.scope ? " (" + input.scope + ")" : ""),
    route: { from, to, matched: direction },
    phases: direction === "reverse" ? reversePhases : profile.phases,
    directionNote: direction === "reverse"
      ? "The curated detail is defined in the opposite direction; these destination-first phases avoid presenting a reversed dependency order as authoritative."
      : null,
    risks: profile.risks,
    checks: profile.checks,
    evidence: evidence(db, queries, { max: 6 }),
    officialTools: verification.officialTools,
    verification,
    nextTools: ["vr_toolchain", "vr_verify", "vr_plan", "vr_compatibility", "vr_checklist", "docs_search"],
    caveat: direction === "reverse"
      ? "The curated migration is defined in the opposite direction. The phases are reversed as a starting point; verify destination-specific requirements with the official tools before committing."
      : "Migration effort depends on content, platform services, and team experience; validate with a vertical slice before committing.",
  };
}

const TOOLS = [
  {
    name: "vr_plan",
    title: "VR project plan",
    description: "Use when the user asks which engine or runtime to choose, how to architect a VR/XR app, what to build first, or how to evaluate architecture tradeoffs. Produces candidate architectures, rationale, open questions, an ADR outline, and local documentation evidence.",
    inputSchema: {
      type: "object",
      properties: {
        project: { type: "string", description: "What the user wants to build, including the experience and content." },
        targetPlatforms: { type: "array", items: { type: "string" }, description: "Target platforms/runtimes, e.g. meta-quest, pico, pcvr, webxr, visionos." },
        teamSkills: { type: "array", items: { type: "string" }, description: "Available skills, e.g. csharp, unity, cpp, unreal, kotlin, web." },
        features: { type: "array", items: { type: "string" }, description: "Required features, e.g. hand tracking, passthrough, spatial anchors." },
        distribution: { type: "string", description: "store, enterprise, sideload, web, or prototype." },
        constraints: { type: "string", description: "Performance, comfort, timeline, team, or platform constraints." },
      },
      required: ["project"],
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_capabilities",
    title: "VR capability research",
    description: "Use when the user asks whether Meta/PICO/PC VR/WebXR or Unity/Unreal/OpenXR native supports hand tracking, eye/face/body tracking, passthrough, scene mesh, anchors, plane/marker tracking, foveation, composition layers, haptics, or spatial audio. Returns engineering considerations, research questions, local documentation evidence, and a verify-against-docs status.",
    inputSchema: {
      type: "object",
      properties: {
        feature: { type: "string", description: "Capability to research, e.g. hand tracking, passthrough, spatial anchors." },
        platform: { type: "string", description: "Optional platform, e.g. meta-quest, pico, pcvr, webxr, visionos." },
        engine: { type: "string", description: "Optional engine/runtime, e.g. unity, unreal, openxr-native, pico-spatial." },
      },
      required: ["feature"],
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_compare",
    title: "VR option comparison",
    description: "Use when the user compares Unity vs Unreal vs OpenXR native vs PICO Spatial vs WebXR vs Godot, or compares VR platforms/runtimes. Compares performance, ecosystem, iteration speed, portability, build size, team fit, and platform access.",
    inputSchema: {
      type: "object",
      properties: {
        options: { type: "array", items: { type: "string" }, minItems: 2, description: "Options to compare, e.g. unity, unreal, openxr-native, pico-spatial, webxr, godot." },
        dimensions: { type: "array", items: { type: "string" }, description: "Optional comparison dimensions." },
      },
      required: ["options"],
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_checklist",
    title: "VR engineering checklist",
    description: "Use when the user needs a stage-based VR engineering checklist: intake, architecture, input, rendering, performance, comfort, store submission, or QA. Returns concrete checks, acceptance prompts, documentation queries, and local evidence.",
    inputSchema: {
      type: "object",
      properties: {
        stage: { type: "string", enum: ["intake", "architecture", "input", "rendering", "performance", "comfort", "store", "qa", "gameplay", "release", "visionos", "all"], description: "Checklist stage; default all." },
        platform: { type: "string", description: "Optional target platform." },
        engine: { type: "string", description: "Optional engine/runtime." },
      },
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_troubleshoot",
    title: "VR troubleshooting guide",
    description: "Use when the user reports a black screen, crash on launch, controller or hand tracking failure, passthrough issue, stutter, build/install failure, store rejection, WebXR session problem, PC VR link issue, or input focus loss. Returns likely causes, ordered checks, logs to collect, and documentation evidence; it does not claim a confirmed diagnosis.",
    inputSchema: {
      type: "object",
      properties: {
        symptom: { type: "string", description: "Observed symptom and context." },
        platform: { type: "string", description: "Optional platform." },
        engine: { type: "string", description: "Optional engine/runtime." },
        runtimeVersion: { type: "string", description: "Optional runtime/SDK version." },
      },
      required: ["symptom"],
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_compatibility",
    title: "VR compatibility check",
    description: "Use when the user asks about OpenXR specification/loader/API versions, PICO or Meta SDK compatibility, Unity/Unreal XR plugin versions, or Android packaging requirements such as ARM64, target SDK, and 16 KB page size. Returns version-separation notes, checks, sources, and local evidence.",
    inputSchema: {
      type: "object",
      properties: {
        component: { type: "string", description: "Component to check: openxr, pico, meta, unity, unreal, android." },
        version: { type: "string", description: "Optional exact version." },
      },
      required: ["component"],
    },
    annotations: ANNOTATIONS,
  },
  {
    name: "vr_migration",
    title: "VR migration plan",
    description: "Use when the user wants to port or migrate between Unity, Unreal, OpenXR native, PICO Spatial, WebXR, Meta Quest, PICO, or PC VR. Returns phases, risks, parity checks, documentation queries, and local evidence.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", description: "Current engine, runtime, or platform." },
        to: { type: "string", description: "Destination engine, runtime, or platform." },
        scope: { type: "string", description: "Optional migration scope or constraints." },
      },
      required: ["from", "to"],
    },
    annotations: ANNOTATIONS,
  },
];

function callTool(db, name, args) {
  const input = args || {};
  if (name === "vr_plan") return planTool(db, input);
  if (name === "vr_capabilities") return capabilitiesTool(db, input);
  if (name === "vr_compare") return compareTool(db, input);
  if (name === "vr_checklist") return checklistTool(db, input);
  if (name === "vr_troubleshoot") return troubleshootTool(db, input);
  if (name === "vr_compatibility") return compatibilityTool(db, input);
  if (name === "vr_migration") return migrationTool(db, input);
  throw new Error("Unknown VR tool: " + name);
}

export function createVrTools(db) {
  return { tools: TOOLS, callTool: (name, args) => callTool(db, name, args) };
}
