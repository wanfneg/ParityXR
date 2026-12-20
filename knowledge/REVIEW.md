# 人工复核清单

> AI 不能保证“官方文档全量且最新”。本仓库提供机器证据，但以下事项必须由人确认。
> 当前规模与覆盖以 `coverage.json` / `catalog/stats.json` 为准。

## 必须人工确认

1. **范围**
   - 目标平台、引擎、版本是什么？
   - PICO：Spatial / Unity / Unreal / Native / pico-cli / Web / Godot，哪些是当前必需？
   - Meta：Quest 2 / 3 / 3S / Pro，哪些系统版本？
   - PC VR 是否仍然后置？
2. **授权**
   - 公开可读不等于可批量镜像、长期保存或再分发。
   - 需要确认公司政策与各站点/仓库 LICENSE；内部索引与对外产品要分开。
   - 当前仓库不随附上游正文；详见 `../ATTRIBUTION.md`。
3. **版本**
   - PICO 语料包含多个版本（6.3.x、3.4.0、latest、未标版本），检索结果以返回的
     `version` 为准；不要假设全部是 6.3.x。
   - OpenXR 规范主要为 1.1.65；loader release notes 是独立快照，不能当作规范版本。
   - Meta 文档的系统版本需要与项目目标对齐。
4. **覆盖缺口**
   - 当前：Meta 2,209；PICO 400（全树未知）；OpenXR 275/276 章节
     （缺 `chapters/preamble.adoc`）+ 2,219 man pages；Android 4；
     GitHub 155 仓库（87 store / 68 link-only）。
   - 决定哪些缺口必须补，哪些可后置。
5. **关键结论**
   - 平台差异、ADR 的引擎选择、迁移成本，必须由人签字。
   - AI 只能给“有来源的候选”，不能替你做最终架构决策。

## 机器可验证的部分

- 每个文档都有 URL、版本、抓取时间、hash。
- 搜索结果带来源与片段；`docs_fetch` 返回全文。
- 完整性审计：`node knowledge/audit-integrity.mjs`。
- 覆盖报告：`node knowledge/coverage.mjs`。
- 分发边界：`npm run verify:distribution`。

## 不需要人工做的事

- 不需要逐页读全库；抽查高风险页面即可。
- 不需要手工核对 hash/URL；脚本可重跑。
- 不需要凭记忆判断 API；以本地原文和引用为准。
