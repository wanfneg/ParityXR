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

- 优先调用 `vr__docs_search` / `vr__docs_fetch`（经 fold）或直连的 `docs_search` / `docs_fetch`。
- `vr__capabilities` / `vr__architect` / `vr__migration` 目前是规划中的工具，尚未实现；不要假装调用。
- 工具不可用时，明确说“知识服务未接入”，退回 meta__ / pico__ / openxr__ 或官方网页；不要假装调用。
- 候选至少覆盖：OpenXR native、Unity、Unreal；按需加 PICO Spatial、WebSpatial、Godot。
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

## 工具契约（计划）

- vr__capabilities(profile)：平台 × 引擎 × 能力矩阵（规划中）
- vr__architect(profile)：候选架构与决策建议（规划中）
- vr__docs_search(query, namespace, engine, version, limit)
- vr__docs_fetch(key)
- vr__migration(from, to)（规划中）
- vr__checklist(phase)（规划中）

这些工具尚未实现时，不要编造返回结果；用现有文档工具或官方网页，并标注“待知识服务接入”。

## 版本规则

- PICO 文档语料包含多个版本；项目已锁 SDK 版本时，以项目版本为准，检索时以返回的 version 为准。
- OpenXR 标准文档归 openxr 命名空间；PICO/Meta 特有行为归各自命名空间。
- PCVR 仍后置；intake 可以问，但当前不假装支持 PCVR 运行时。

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
