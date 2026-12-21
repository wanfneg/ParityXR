# 本地 VR 知识库

> 状态：v1.6，2026-12-21。PICO + OpenXR + Meta + Android + 155 个官方 GitHub
> 仓库；支持标准 stdio MCP 与 Streamable HTTP，fold 为可选路径。除 6 个文档工具
> 外，还提供 7 个 VR 开发决策工具（`vr_plan`、`vr_capabilities`、`vr_compare`、
> `vr_checklist`、`vr_troubleshoot`、`vr_compatibility`、`vr_migration`）和 6 个
> 官方工具层工具（`vr_toolchain`、`vr_guide`、`vr_setup`、`vr_verify`、`vr_learn`、`vr_project_audit`）。
>
> **数据边界：** 本目录的 `corpus/`、`manifest*.jsonl`、`index.sqlite` 是本地
> 构建产物，已被 `.gitignore` 排除，不随仓库、npm 包或 Docker 镜像分发。可分发
> 的只有 `catalog/` 中的链接元数据。详见
> [../ATTRIBUTION.md](../ATTRIBUTION.md) 和
> [../docs/reference/corpus.md](../docs/reference/corpus.md)。

## 当前规模

快照：2026-12-20，共 **5,965** 篇。

| 来源 | 条目 | 说明 |
|---|---:|---|
| Meta 文档站 | 2,209 | unity 822 / unreal 575 / native 416 / webxr 124 / spatial 129 / android 143 |
| PICO 门户 | 400 | 旧 289 + 导航补抓 108 + Skill/FAQ 3；pico-cli 23 |
| Khronos OpenXR 章节与扩展 | 275 | 1.1.65；13/14 核心章节 + 262/262 扩展 |
| OpenXR man pages | 2,219 | 1.1.65；官方 generated man pages（CC-BY-4.0） |
| OpenXR 补充源 | 5 | loader release notes、full EXT、gapfill；其中 3 条复用 `man/` 路径 |
| Android 平台 | 4 | 16 KB 页 / BLE / 定位 / 通知权限 |
| GitHub | 851 | 155 仓库；87 store / 68 link-only |
| Godot / WebSpatial | 2 | 各 1 篇 |
| **合计** | **5,965** | |

索引命名空间与来源不同，因为 GitHub 条目会归入命名空间：

| 命名空间 | 条目 |
|---|---:|
| meta | 2,726 |
| openxr | 2,500 |
| pico | 735 |
| android | 4 |
| **合计** | **5,965** |

## HTTP MCP + fold

```bash
node scripts/start-knowledge.mjs
node scripts/verify-knowledge.mjs
```

- knowledge 服务：http://127.0.0.1:8093/mcp（Streamable HTTP）
- fold 网关：http://127.0.0.1:8080/mcp
- 共 20 个工具：6 个文档工具 + 7 个 VR 开发决策工具 + 7 个官方工具层工具。
- 直连 knowledge 服务时工具不带前缀；经 fold 网关时为 `vr__*`。
- `serverInfo.name` 为 `parityxr`。
- Android 文档以 `namespace=android` 入库，当前用全局 `docs_search` 检索；暂无独立
  `android_docs_search` 工具。
- Meta/PICO 上游未起时 fold `/health` 为 degraded，但 20 个 `vr__*` knowledge 工具仍可用。
- 可选 visionOS 语料：`node scripts/import-visionos.mjs --source <visionOS-Reference>`，然后构建 `knowledge/visionos-index.sqlite`；全文不随包分发。
- `scripts/start-knowledge.mjs` 需要 `fold` 二进制（`bin/fold.exe` 或
  `--fold-bin`）；该二进制不入库。

直连 stdio 不需要 fold：

```bash
node knowledge/mcp-server.mjs --index knowledge/index.sqlite
```

## 检索示例

```bash
node knowledge/search.mjs "surface swapchain must be zero" --namespace openxr --limit 3
node knowledge/search.mjs "MRUK" --namespace meta --limit 3
node knowledge/search.mjs "合成层" --namespace pico --limit 3
```

## 索引与审计

```bash
node knowledge/build-index.mjs
node knowledge/audit-integrity.mjs
node knowledge/coverage.mjs
```

`build-index.mjs` 支持 `--manifest`、`--out`、`--summary`，可用于合成 fixture
或自定义语料。

## 评测

- `knowledge/eval/Q1-Q18.md`：18 题答案 + 官方文档依据 + 项目证据 + 覆盖状态。
- `knowledge/eval/Q1-Q18.json`：结构化版本。
- 结论：最终 **16 pass / 2 partial（Q1,Q15）/ 0 fail**；详见
  `Q1-Q18-FINAL.md`。评测是不同语料规模下的历史快照，引用前请核对
  `docs_stats`。
- `knowledge/eval/README.md` 说明快照口径和隐私处理。

## 覆盖

- Meta：2,209 / 2,189 sitemap（含 20 个额外 URL）。
- OpenXR：275 / 276 章节（99.6%）+ 2,219 篇 man page；缺少
  `chapters/preamble.adoc`。
- PICO：400 页，全树仍未知。
- Android：4 页官方平台文档；Q18 的 loader 版本 / 16 KB release notes 仍缺。
- GitHub：155 仓库元数据；87 有正文，68 只有链接。

## 可分发链接目录

- `knowledge/catalog/links.jsonl`：5,965 条 URL/标题元数据，可随仓库公开分发；
  不含正文。
- `knowledge/catalog/stats.json`：按 namespace/source 的计数。
- `knowledge/catalog/README.md`：字段、许可与重建说明。

## 记录

- 最近增量：2026-12-20 按 PICO CLI 1.0.1 刷新 8 个页面（release-notes /
  command-reference / overview / config / auth / release / SGS / APS），新增
  Agent Skill 参考、FAQ 索引与项目知识 FAQ 共 3 页。
- 历史抓取与缺口记录：GAPS.md / META.md / GITHUB.md / license-report.md /
  REVIEW.md / INTEGRITY.md。
- 完整性审计：`node knowledge/audit-integrity.mjs`。
