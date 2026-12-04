# 架构知识层

> 状态：骨架（v0.1）。playbook 中的平台差异是待复核案例，不是最终结论。

这个目录解决“VR 软件重构代价巨大”的问题：在写代码前，把引擎/运行时、渲染与合成、输入、媒体、生命周期、权限、跨平台边界定清楚。

## 文件

- [intake.md](intake.md)：新会话的需求澄清清单。
- [ADR-template.md](ADR-template.md)：架构决策记录模板。
- [playbooks/openxr-native.md](playbooks/openxr-native.md)：OpenXR 原生路径。
- [playbooks/unity.md](playbooks/unity.md)：Unity + OpenXR 路径。
- [playbooks/unreal.md](playbooks/unreal.md)：Unreal + OpenXR 路径。
- [../../skills/vr-project-architect/SKILL.md](../../skills/vr-project-architect/SKILL.md)：会话工作流（intake → ADR → 实现）。

## 使用顺序

1. 读 intake，问清平台/设备/单包/功能。
2. 用 playbook 形成至少两个候选。
3. 填 ADR；关键结论必须带官方来源。
4. ADR 评审通过后，才进入 API/示例检索与编码。

## 待补

- WebSpatial、PICO Spatial、Godot 三条 playbook（按用户确认后补）。
- capabilities 矩阵（平台 × 引擎 × 能力），需要从官方文档逐项取证。
- 架构评测集（场景题 + 迁移题），与 API 评测集分开。
