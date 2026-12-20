# 可分发链接目录

`links.jsonl` 是 ParityXR 语料的公开链接目录，共 **5,965** 条。

它只包含 URL、标题和索引元数据，**不包含正文，也不包含本地文件系统路径**。因此可以随 GitHub 仓库分发，同时不改变上游文档的许可边界。

## 统计

| 维度 | 计数 |
|---|---:|
| 总条目 | 5,965 |
| meta | 2,726 |
| pico | 735 |
| openxr | 2,500 |
| android | 4 |

来源侧：GitHub 851、Meta 2,209、PICO 400、Khronos 2,499、Android 4、Godot 1、WebSpatial 1。

## 字段

```text
id, source, namespace, engine, title, version, url, path, chars, hash, fetched_at
```

没有 `body`、`file`、`local_path`，也没有任何语料正文。

## 用途

- 在 GitHub 上浏览/检索官方文档入口；
- clone 后按 URL 重新抓取，重建本地 corpus；
- 用于审计“本地索引覆盖了哪些官方页面”。

注意：这个目录**不能代替正文回答 API 细节**。关键行为仍需 `docs_fetch` 原文或访问官方页面。

## 重建

本地存在 `knowledge/manifest*.jsonl` 时：

```bash
node knowledge/export-link-catalog.mjs
```

manifest 和 corpus 按项目约定只留在本地，不在仓库中；因此 clone 后需要先抓取，才能重建索引。

## 许可

本目录只分发元数据。正文版权归各上游所有：

- Meta / PICO / Khronos / Android 文档按各自许可；
- PICO 专有 SDK 仍为 link-only，不复制正文；
- 不要用链接目录绕过任何上游许可。

完整归属与数据边界见 [../../ATTRIBUTION.md](../../ATTRIBUTION.md)。
