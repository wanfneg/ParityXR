// knowledge/prompts.mjs - user-controlled MCP workflow prompts for VR development.
const PROMPTS = [
  {
    name: "vr-start",
    title: "Start a VR project",
    description: "Plan a new VR software or game project with official tools, architecture, and a first vertical slice.",
    arguments: [
      { name: "project", description: "What the user wants to build.", required: true },
      { name: "platform", description: "Target platform, e.g. meta-quest, pico, pcvr, webxr, visionos." },
      { name: "engine", description: "Preferred engine/runtime, if any." },
    ],
  },
  {
    name: "vr-implement",
    title: "Implement a VR feature",
    description: "Route a feature request to the official implementation and verification workflow.",
    arguments: [
      { name: "goal", description: "Feature or task to implement.", required: true },
      { name: "platform", description: "Target platform." },
      { name: "engine", description: "Engine/runtime." },
    ],
  },
  {
    name: "vr-debug",
    title: "Debug on a VR device",
    description: "Collect device evidence, troubleshoot, and verify the fix with the official vendor tools.",
    arguments: [
      { name: "symptom", description: "Observed symptom or failure.", required: true },
      { name: "platform", description: "Target platform." },
      { name: "engine", description: "Engine/runtime." },
    ],
  },
  {
    name: "vr-ship",
    title: "Prepare a VR release",
    description: "Run release checks, project audit, store validation, and evidence capture without guessing.",
    arguments: [
      { name: "project", description: "Project or build being prepared.", required: true },
      { name: "platform", description: "Target platform." },
    ],
  },
  {
    name: "vr-verify",
    title: "Verify a VR claim",
    description: "Turn an API, capability, permission, version, or Store claim into an official evidence task.",
    arguments: [
      { name: "claim", description: "Claim to verify.", required: true },
      { name: "platform", description: "Target platform." },
      { name: "version", description: "Exact SDK/runtime/spec version." },
    ],
  },
];

function arg(args, name, fallback) {
  const value = args && args[name];
  return value === undefined || value === null || value === "" ? (fallback || "not specified") : String(value);
}

function getPrompt(name, args) {
  const prompt = PROMPTS.find((item) => item.name === name);
  if (!prompt) throw new Error("Unknown prompt: " + name);
  let text;
  if (name === "vr-start") {
    text = [
      "Start a VR project using official-first routing.",
      "Project: " + arg(args, "project"),
      "Platform: " + arg(args, "platform"),
      "Preferred engine: " + arg(args, "engine"),
      "Steps: call vr_toolchain; if a tool is missing, call vr_setup; call vr_learn for the official first-project path; call vr_plan for candidate architectures; call vr_verify before asserting engine/platform capabilities. Do not proxy or execute vendor tools. Return an ADR outline, a first vertical slice, and the next official tool to call.",
    ].join("\n");
  } else if (name === "vr-implement") {
    text = [
      "Implement a VR feature using the official toolchain.",
      "Goal: " + arg(args, "goal"),
      "Platform: " + arg(args, "platform"),
      "Engine: " + arg(args, "engine"),
      "Steps: call vr_guide first; show the ordered stages and acceptance checks; call vr_toolchain to verify readiness; call vr_verify before API/capability/version claims; use the listed official MCP tools or docs; do not claim success without device/Editor evidence.",
    ].join("\n");
  } else if (name === "vr-debug") {
    text = [
      "Debug a VR app on device.",
      "Symptom: " + arg(args, "symptom"),
      "Platform: " + arg(args, "platform"),
      "Engine: " + arg(args, "engine"),
      "Steps: call vr_toolchain; call vr_troubleshoot; call vr_verify for the likely API/behavior; collect device logs, screenshot, and a minimal repro with the official vendor CLI. Do not change code before collecting evidence.",
    ].join("\n");
  } else if (name === "vr-ship") {
    text = [
      "Prepare a VR build for release.",
      "Project: " + arg(args, "project"),
      "Platform: " + arg(args, "platform"),
      "Steps: call vr_project_audit; call vr_checklist with stage store and release; call vr_verify for store/permission/version claims; run the official store validation tool; capture the validation report and remaining blockers. Do not submit without user approval.",
    ].join("\n");
  } else {
    text = [
      "Verify a VR claim against official sources.",
      "Claim: " + arg(args, "claim"),
      "Platform: " + arg(args, "platform"),
      "Version: " + arg(args, "version"),
      "Steps: call vr_verify; call every listed official tool; fetch the official page when needed; cite title, URL, and version; label the claim needs-verification if evidence is unavailable. Do not answer from model memory.",
    ].join("\n");
  }
  return { description: prompt.description, messages: [{ role: "user", content: { type: "text", text } }] };
}

export function promptRegistry() {
  return { prompts: PROMPTS, getPrompt };
}
