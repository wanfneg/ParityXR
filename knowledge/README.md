# 本地 VR 知识库

> 状态：v1.2，2026-12-20。PICO + OpenXR + Meta + Android + 155 个官方 GitHub 仓库；DSH 直连 stdio MCP，fold 为可选路径。

## 当前规模

| 来源 | 条目 | 说明 |
|---|---:|---|
| Meta 文档站 | 2,209 | unity 822 / unreal 575 / native 416 / webxr 124 / spatial 129 / android 143 |
| PICO 门户 | 400 | 旧 289 + 导航补抓 108 + Skill/FAQ 3 |
| Khronos OpenXR | 275 | 1.1.65；262/262 扩展 + 13/14 核心章节 |
| OpenXR man pages | 2,222 | 1.1.65；官方 generated man pages（CC-BY-4.0） |
| OpenXR release notes | 1 | OpenXR SDK 1.1.48；16KB loader |
| OpenXR full EXT source | 1 | 55,255 字符；Q7 9 个 EXT 函数 |
| Android 平台 | 4 | 16 KB 页 / BLE / 定位 / 通知权限 |
| GitHub | 851 | 155 仓库；87 store / 68 link-only |
| 合计索引 | 5,965 | meta 2,726 / pico 735 / openxr 2,500 / android 4 |

## HTTP MCP + fold

    node scripts/start-knowledge.mjs
    node scripts/verify-knowledge.mjs

- knowledge 服务：http://127.0.0.1:8093/mcp（Streamable HTTP）
- fold 网关：http://127.0.0.1:8080/mcp（DSH 唯一端点）
- DSH 侧工具名：直连 knowledge 服务时为 `mcp__parityxr-knowledge__docs_search` / `docs_fetch` / `docs_stats` / `meta_docs_search` / `pico_docs_search` / `openxr_docs_search`；经 fold 网关时才是 `vr__*`。
- Android 文档以 `namespace=android` 入库，当前用全局 `docs_search` 检索；暂无独立 `android_docs_search` 工具。
- Meta/PICO 上游未起时 fold /health 为 degraded，但 vr__* 工具仍可用。

## 检索示例

    node knowledge/search.mjs "surface swapchain must be zero" --namespace openxr --limit 3
    node knowledge/search.mjs "MRUK" --namespace meta --limit 3
    node knowledge/search.mjs "合成层" --namespace pico --limit 3

## 评测

- knowledge/eval/Q1-Q18.md：18 题答案 + 官方文档依据 + 项目证据 + 覆盖状态。
- knowledge/eval/Q1-Q18.json：结构化版本。
- 结论：最终 **16 pass / 2 partial（Q1,Q15）/ 0 fail**；详见 `Q1-Q18-FINAL.md`。Q12/Q14 已勘误，Q6/Q7/Q9/Q17/Q18 已补源。

## 覆盖

- Meta：2,209 / 2,189 sitemap（含 20 个额外 URL）。
- OpenXR：275 / 276 章节（99.6%）+ 3 篇 man page；Q6 枚举已补，Q7 的函数名仍不在官方 EXT 页。
- PICO：400 页，全树仍未知。
- Android：4 页官方平台文档；Q18 的 loader 版本/16 KB release notes 仍缺。
- GitHub：155 仓库元数据；87 有正文，68 只有链接。

## 可分发链接目录

- `knowledge/catalog/links.jsonl`：5,965 条 URL/标题元数据，可随仓库公开分发；不含正文。
- `knowledge/catalog/stats.json`：按 namespace/source 的计数。
- `knowledge/catalog/README.md`：字段、许可与重建说明。

## 记录

- 最近增量：2026-12-20 按 PICO CLI 1.0.1 刷新 8 个页面（release-notes / command-reference / overview / config / auth / release / SGS / APS），新增 Agent Skill 参考、FAQ 索引与项目知识 FAQ 共 3 页。
- GAPS.md / META.md / GITHUB.md / license-report.md / REVIEW.md / INTEGRITY.md
- 完整性审计：node knowledge/audit-integrity.mjs
