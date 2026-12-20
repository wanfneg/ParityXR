# Playbook: Unity + OpenXR

## 适用

- 团队以 C# 为主，需要快速迭代与丰富的内容/交互。
- 需要编辑器工作流、资源商店、跨平台构建。
- 目标 PICO/Quest 同包，或先做一个平台再扩展。
- 内容型应用、工具、社交、轻中度 3D。

## 不适用

- 需要极致控制合成层/媒体管线，且团队愿意承担原生成本。
- 包体/启动时间/热更新有极强约束。
- 团队完全不做 C#。

## 最小架构

1. **XR Plug-in Management**：启用 OpenXR 或厂商 XR 插件。
2. **OpenXR / 厂商 SDK**：PICO Unity SDK、Meta XR SDK；明确哪些能力走标准、哪些走厂商。
3. **Input System**：action / binding、手柄/手势、跨平台 profile。
4. **渲染管线**：URP 或自定义；移动端性能、着色器变体、分辨率策略。
5. **媒体/视频**：解码、Surface/Texture、立体/投影、字幕/音频（播放器类）。
6. **生命周期**：Android 生命周期、XR session、前后台、权限。
7. **构建/分发**：Android 构建、签名、商店/侧载、单包/分包。

## 关键决策

- **OpenXR 插件 vs 厂商 SDK**：标准路径可移植性更好；厂商 SDK 功能更全但绑定更深。
- **单包 vs 分包**：PICO/Quest 同包的插件、manifest、权限、ABI 是否兼容。
- **功能取舍**：透视、手势、空间锚点、眼动、渲染模型等在各平台的支持差异。
- **渲染管线**：URP/内置/自定义；移动端发热与帧率。
- **版本对齐**：Unity 版本、PICO SDK、Meta SDK、OpenXR 插件版本的兼容矩阵。

## 风险

- 厂商 SDK 锁定：核心逻辑直接依赖厂商 API，迁移成本高。
- 版本错配：Unity / SDK / 插件 / 设备系统版本组合未验证。
- 平台特有代码散落：缺少抽象层，单包维护困难。
- 包体与启动时间：资源、着色器、插件膨胀。

## 必查来源

- PICO 开发者平台：/document/pico-unity-quickstart/ 及其下的 OpenXR / PICO XR / Spatial 指南（中文；语料包含多个版本，检索时以返回的 version 为准）。
- Meta Quest Unity/OpenXR 文档（meta 命名空间）。
- Unity XR/OpenXR 官方文档。
- 各 SDK 的 release notes 与兼容矩阵。

## 迁移成本

- Unity → OpenXR native：最高；渲染、输入、UI、媒体、构建全部重做。
- Unity 厂商 SDK → Unity OpenXR：中等；输入/渲染路径需要重写，资源可保留。
- 单包 → 分包：中等；manifest/权限/构建变体要拆分。

## 未决问题

- 是否必须同包？两个平台的功能差异如何降级？
- 团队是否有原生能力，未来是否需要迁出 Unity？
- 目标 Unity 版本与 SDK 版本矩阵是否已确认？
