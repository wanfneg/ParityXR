# PICO / Meta GitHub 源计划

> 2026-12-04 盘点：PICO 67 个仓库 + oculus-samples 62 + meta-quest 26 = **155** 个官方仓库。

## 授权分级（保守）

| 模式 | 数量 | 含义 |
|---|---:|---|
| store | 87 | MIT / Apache-2.0 / BSD / ISC / 0BSD / CC0 / CC-BY / Unlicense，可本地保存 |
| link-only | 68 | 专有、GPL/LGPL/AGPL/MPL、无 LICENSE 或无法识别，只存元数据 + 链接 |

### 关键发现：PICO 主 SDK 不能入库

以下仓库的 LICENSE 明确写着“All rights reserved / 未经书面许可禁止传播或复制”：

- PICO-Unity-Integration-SDK
- PICO-Unity-SDK
- Unity-MCP-Extensions

因此它们只能提供链接，不能把源码/头文件正文写入本地知识库。PICO-Unreal-Integration-SDK 在 main 上没有 LICENSE，也按 link-only 处理。

> 如果你们已有 PICO 的书面许可或内部使用授权，请提供；否则保持 link-only。

## 抓取策略

- store：用 git partial clone 读取 README / docs / CHANGELOG / 公开头文件 / Samples README；不抓整仓资源。
- link-only：只生成元数据条目（repo、URL、license、pushed_at），正文留空，指向官方仓库。
- 所有条目记录 repo、commit、LICENSE、URL，便于复核。
- 覆盖报告单独列 GitHub：indexed / 155。

## link-only 许可复核（2026-12-04）

对 68 条 link-only 逐条核对后的结论：

| 类别 | 数量 | 处置 |
|---|---:|---|
| 专有 / All rights reserved | 46 | 只链接，不存正文 |
| 无 LICENSE | 16 | 只链接，不存正文 |
| GPL / LGPL | 5 | 法律上可再分发，但按现行保守政策仍只链接 |
| 待人工复核 | 1 | 只链接 |

**可安全存正文：0 条。**

高价值但仍 link-only 的元数据入口：

- Pico-Developer/PICO-Unity-SDK
- meta-quest/Meta-OpenXR-SDK
- oculus-samples/Unreal-MRUtilityKitSample
- oculus-samples/Unity-PassthroughCameraApiSamples
- Pico-Developer/PICO-Unity-OpenXR-SDK

这 5 个只补 topics/版本/许可 URL，不抓正文；需要厂商书面许可后才考虑存全文。

## 优先仓库（store 中的高价值项）

- Meta: Unity-MRUtilityKitSample、Unity-PassthroughCameraApiSamples、Unity-SharedSpaces、Unreal-Phanto 等
- PICO: MIT/Apache 的 samples、emulator、profiling 工具
- 注意：PICO 主 SDK 是 link-only，不在可抓正文范围
