# 本地 VR 知识库

> 状态：v1.0，2026-12-04。PICO + OpenXR + Meta + 155 个官方 GitHub 仓库；已接入 fold HTTP MCP。

## 当前规模

| 来源 | 条目 | 说明 |
|---|---:|---|
| Meta 文档站 | 2,209 | unity 822 / unreal 575 / native 416 / webxr 124 / spatial 129 / android 143 |
| PICO 门户 | 289 | native 44 / unity 39 / unreal 57 / spatial 133 / pico-cli 16 |
| Khronos OpenXR | 275 | 1.1.65；262/262 扩展 + 13/14 核心章节 |
| GitHub | 851 | 155 仓库；87 store / 68 link-only |
| 合计索引 | 3,626 | meta 2,726 / pico 624 / openxr 276 |

## HTTP MCP + fold

    node scripts/start-knowledge.mjs
    node scripts/verify-knowledge.mjs

- knowledge 服务：http://127.0.0.1:8093/mcp（Streamable HTTP）
- fold 网关：http://127.0.0.1:8080/mcp（DSH 唯一端点）
- DSH 侧工具名：直连 knowledge 服务时为 `mcp__parityxr-knowledge__docs_search` / `docs_fetch` / `docs_stats` / `meta_docs_search` / `pico_docs_search` / `openxr_docs_search`；经 fold 网关时才是 `vr__*`。
- Meta/PICO 上游未起时 fold /health 为 degraded，但 vr__* 工具仍可用。

## 检索示例

    node knowledge/search.mjs "surface swapchain must be zero" --namespace openxr --limit 3
    node knowledge/search.mjs "MRUK" --namespace meta --limit 3
    node knowledge/search.mjs "合成层" --namespace pico --limit 3

## 评测

- knowledge/eval/Q1-Q18.md：18 题答案 + 官方文档依据 + 项目证据 + 覆盖状态。
- knowledge/eval/Q1-Q18.json：结构化版本。
- 结论：high 11 / medium 5 / low 2；Q12/Q14 已按最新 Meta 文档勘误（2026-12-04，audit 同步）；Q17/Q18 缺 Android 官方来源，保持「本地无来源」并附未入库官方入口。

## 覆盖

- Meta：2,209 / 2,189 sitemap（含 20 个额外 URL）。
- OpenXR：275 / 276（99.6%）。
- PICO：289 页，全树仍未知。
- GitHub：155 仓库元数据；87 有正文，68 只有链接。

## 记录

- GAPS.md / META.md / GITHUB.md / license-report.md / REVIEW.md / INTEGRITY.md
- 完整性审计：node knowledge/audit-integrity.mjs
