# Q9 复跑验收（规范 + 项目证据）

## 判定

**pass（combined：官方契约 + 已复核项目事故证据）**

## 官方规范能支持的

- OpenXR fundamentals 只规定结构体字段契约：
  - type 是 XrStructureType；
  - next 是 NULL 或指向结构链。
- 规范没有“输出结构体数组必须整体清零”的正面原句；不能把事故因果说成规范原文。

## 项目证据（已复核）

- <external-verification-repo> · docs/platform/PICO-启动崩溃-根因与修复.md:44-90：
  - malloc 后只写 type → next 为垃圾；
  - 故障地址呈 ASCII 日志片段；
  - 改用 calloc 修复。
- 当前 vr_session.c 的 createEyeSwapchain 已使用 calloc。
- “PICO 沿 next 遍历”属于 tombstone 推断，不是规范原文。

## 结论

Q9 的知识库部分只能给字段契约；项目事故链已在外部仓库复核，因此整体可判 pass；audit 已把“规范”和“项目证据”拆开，避免把项目经验写成规范要求。
