---
name: vr-project-architect
description: "Guide a new VR project from idea to a cited architecture decision before coding. Use when the user wants to build a VR app/game/player/tool, asks which engine or runtime to choose, or needs to decide target platforms, devices, packaging, and foundational architecture."
---

# VR 项目架构师

## 何时使用

- 用户说“我想做一个 VR 播放器 / 游戏 / 工具 / 社交应用”。
- 用户问引擎、运行时、平台或同包策略。
- 用户准备从 Unity 迁到 OpenXR，或反向迁移。
- 用户要做 PICO/Quest 同包、PCVR 或多平台。

## 铁律

1. 没完成 intake 和 ADR，不写业务代码。
2. 至少比较两个可行选项，不只给一个推荐。
3. 每个关键结论带官方来源：平台、文档版本、URL、读取日期。
4. 区分 OpenXR 标准行为、Meta 特有行为、PICO 特有行为。
5. 没有来源就标“未验证”，不要凭记忆补。
6. 不可逆决策单独列出，并说明选错的代价。

## 流程

### 1. Intake

读 docs/architecture/intake.md，一次问 3–5 个问题，不要一次抛 18 个。必答项：

- 产品类型与内容形态
- 目标平台与设备
- 单包还是分包
- 交互与性能/舒适要求
- 团队技能与现有代码
- 分发方式与时间

必答项未答完，不进入引擎选择。

### 2. 能力与候选

- 先调用 `vr_toolchain` 检查官方工具链；再调用 `vr_plan` 形成候选架构；需要横向对比时调用 `vr_compare`；需要能力调研时调用 `vr_capabilities`。进入具体功能实现时调用 `vr_guide` 获取官方步骤和验收点。
- 精确 API、权限、版本措辞再调用 `docs_search`，然后 `docs_fetch`；不要只看搜索片段。
- 经 fold 时工具名会加 `vr__` 前缀，例如 `vr__vr_plan`、`vr__vr_capabilities`、`vr__docs_search`。
- 工具返回的 `evidence` 为空时，说明本地语料未覆盖，不要把它当成“不支持”；明确标注待核实并退回官方网页。
- 候选至少覆盖：OpenXR native、Unity、Unreal；按需加 PICO Spatial、WebXR/WebSpatial、Godot。
- 每个候选写：适用理由、主要风险、迁移成本、需要的官方来源。

### 3. ADR

复制 docs/architecture/ADR-template.md，填完第 1–9 节。重点：

- 渲染/合成、输入、媒体、生命周期、权限、跨平台边界必须逐项回答。
- 单包/分包要写清 manifest、权限、ABI、插件兼容。
- 迁移成本要写“哪些决定选错会强制重写”。

### 4. 评审

检查：

- 目标平台/设备是否明确？
- 是否至少两个选项？
- 每个关键结论是否有官方来源？
- 是否区分标准/厂商行为？
- 未决问题是否有 owner 和截止时间？

### 5. 实现

ADR 接受后，才进入 API 签名、示例、构建步骤的检索。实现阶段继续遵守“先搜索、再 fetch、后回答”。

## 工具契约

直连 stdio/HTTP 时使用不带前缀的名字；经 fold 时加 `vr__` 前缀。

- `vr_plan(project, targetPlatforms, teamSkills, features, distribution, constraints)`：候选架构、取舍、open questions、ADR 提纲。
- `vr_capabilities(feature, platform, engine)`：能力调研；状态为 `check-docs`，不直接断言支持。
- `vr_compare(options, dimensions)`：引擎/平台横向对比。
- `vr_checklist(stage, platform, engine)`：intake/architecture/input/rendering/performance/comfort/gameplay/store/qa/release 检查。
- `vr_troubleshoot(symptom, platform, engine, runtimeVersion)`：症状匹配、排查顺序、日志建议。
- `vr_compatibility(component, version)`：OpenXR/SDK/插件/Android 版本关系；状态为 `verify`。
- `vr_migration(from, to, scope)`：迁移阶段、风险、parity 检查。
- `vr_toolchain(task, platform, engine, projectRoot, probe)`：检测 metavr / pico-cli / Unity MCP / Unreal MCP / IWSDK / adb / fold，并路由到官方工具。
- `vr_guide(goal, platform, engine, stage, projectRoot, probe)`：把具体功能需求转成官方工具调用顺序、实现步骤和验收点。
- `vr_verify(claim, platform, engine, version)`：在把 API/能力/版本/商店规则当作事实前，返回必须调用的官方工具和本地证据。
- `vr_learn(platform, engine, goal)`：官方教程与首个项目路径。
- `vr_project_audit(projectRoot, platform, engine)`：只读检查项目标记和官方工具链缺口。
- `vr_doctor(projectRoot, probe)`：只读诊断运行时、索引、工具/prompts、MCP 配置和官方 CLI 就绪。
- `docs_search` / `docs_fetch`：精确文档证据；官方工具不可用时的 fallback。

这些工具是只读决策/验证框架。`evidence` 是本地检索结果，不是平台支持证明；没有证据时不要编造。官方工具（metavr、pico-dev-knowledge、Unity MCP、Unreal MCP、IWSDK）是权威来源；ParityXR 只负责路由、就绪检查和验收，不替代它们。

游戏项目额外走这些 `vr_guide` 流程：multiplayer/networking、locomotion/comfort、grab/throw/haptics、SDK upgrade、playtest/QA、world-space UI。`vr_checklist` 的 `gameplay` / `release` 阶段和 `performanceBudget` 用于帧预算与上架门禁。

visionOS/Apple Vision Pro 使用 `platform=visionos`、`engine=visionos-native`；先检查 Xcode，再按窗口/volume/immersive space 的路径实现。用户自备的 `visionOS-Reference` 通过 `scripts/import-visionos.mjs` 导入为本地 `visionos` 语料，不提交全文。

支持 MCP prompts 的客户端可直接从 `vr-start`、`vr-implement`、`vr-debug`、`vr-ship`、`vr-verify` 启动；这些只是工作流入口，不改变只读边界。

## 版本规则

- PICO 文档语料包含多个版本；项目已锁 SDK 版本时，以项目版本为准，检索时以返回的 version 为准。
- OpenXR 标准文档归 openxr 命名空间；PICO/Meta 特有行为归各自命名空间。
- PCVR 可作为规划目标；知识底座不引入 PCVR 运行时上游，涉及具体运行时行为时标注待核实。

## 输出格式

- 先给 intake 小结（哪些已确认、哪些未知）。
- 再给候选对比表。
- 再给 ADR（或 ADR 链接）。
- 最后给“下一步需要的官方资料/待确认问题”。

## 禁止

- 没问平台/设备就给引擎结论。
- 只给一个选项。
- 用记忆回答 API 行为。
- 把 PICO/Meta 的行为外推成 OpenXR 标准。
- 在 ADR 未接受前写业务代码。
