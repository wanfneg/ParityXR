# Playbook: Unreal + OpenXR

## 适用

- 高保真 3D、复杂场景、光照/材质要求高。
- 团队有 C++/Blueprint 能力。
- 目标 PCVR 或高性能一体机；可接受较大的包体与构建时间。
- 游戏/重度体验，而非轻量工具。

## 不适用

- 轻量 UI/视频播放器，且团队不熟 Unreal。
- 包体/启动时间/发热有极强约束。
- 需要极快的原型迭代。

## 最小架构

1. **OpenXR 插件 / 厂商插件**：启用标准 OpenXR 或 PICO/Meta 的 Unreal 集成。
2. **XR 渲染**：移动端渲染器、前向/延迟、着色器变体、分辨率策略。
3. **输入**：Enhanced Input / OpenXR actions、手柄/手势。
4. **媒体/视频**：Media Framework、纹理路径、立体/投影（播放器类）。
5. **生命周期**：Android 生命周期、XR session、前后台、权限。
6. **构建/分发**：Android ASTC/ETC2、包体拆分、签名、商店。

## 关键决策

- **标准 OpenXR vs 厂商 Unreal 插件**：功能/可移植性/版本兼容的取舍。
- **移动端渲染器与性能预算**：帧率、发热、着色器编译、内存。
- **单包 vs 分包**：PICO/Quest 插件与 manifest 的兼容性。
- **包体策略**：资源分包、下载、纹理压缩。

## 风险

- 包体与构建时间显著高于 Unity/原生。
- 移动端性能调优成本高；着色器/发热问题。
- 厂商插件版本与 Unreal 版本强绑定。
- 团队 C++/Blueprint 能力不足时，迭代会变慢。

## 必查来源

- PICO 开发者平台：/document/unreal/ 及其子页（中文；语料包含多个版本，检索时以返回的 version 为准）。
- Meta Quest Unreal/OpenXR 文档（meta 命名空间）。
- Unreal Engine XR/OpenXR 官方文档。
- 各插件的 release notes 与兼容矩阵。

## 迁移成本

- Unreal → OpenXR native：高；渲染/资源/输入/构建全部重做。
- Unreal 厂商插件 → 标准 OpenXR：中等偏高；渲染与输入路径需重写。
- 单包 → 分包：中等；资源与 manifest 要拆分。

## 未决问题

- 目标设备是否能承受 Unreal 的包体/发热？
- 团队是否具备 C++/渲染调优能力？
- 是否真的需要 Unreal，而不是 Unity/原生？
