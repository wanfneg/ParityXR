# 覆盖缺口记录

> **历史抓取日志（2026-12-04）。** 下列部分数字是阶段快照，可能已过期；当前规模
> 以 [README.md](README.md) 和 [coverage.json](coverage.json) 为准。
>
> 2026-12-04。记录枚举/抓取中明确跳过的页面，避免以后重复排查。

## PICO 门户：3 个跳过页（已确认原因）

| URL | 状态 | 实际原因 | 处理 |
|---|---|---|---|
| /document/native/general-faq4/ | 跳过（short） | 页面正常，正文只有两句 FAQ，<80 字符 | 低价值，不补 |
| /document/native/android-native-xr-api-overview/ | 跳过（short） | 页面正常但正文为空，只有“概览”标题 | 占位页，不补 |
| /document/unreal/large-space/ | 跳过（short） | 正文只有“详细使用说明参考此文档。”一句 | 低价值，不补 |

结论：这 3 页不是解析 bug，是页面本身很短/占位；保留 URL，不强行入库。

## PICO CLI：已解决

- 通用枚举用 [class*="sidebarTree"] 选择器时返回 0；pico-cli 页面没有该容器。
- 改用 .arco-menu-item span[title] 枚举，找到 10 个 URL，全部抓取成功。
- 当前 pico-cli 共 16 页；PICO 门户合计 289 页。

## Meta 文档站

- （已过期，保留备查）此节写于 Meta 接入前；截至 2026-12-04 已接入 2,209 页（见 README「当前规模」），Meta 不再是大缺口。

## GitHub

- 155 个仓库有元数据；68 个 link-only（含 PICO 专有 SDK），正文不存。
- 详见 license-report.md。

## Meta 抓取失败记录（2026-12-04）

- meta-unreal：376/547，剩 171；子代理在续抓中失败。
- meta-android：115/143，剩 28；子代理无收尾消息，疑似连接被断。
- meta-webxr spatial：124/129，剩 5：
  - /android-apps/spatial-sdk/spatial-sdk-panel-tutorial
  - /android-apps/spatial-sdk/spatial-sdk-passthrough
  - /android-apps/spatial-sdk/spatial-sdk-explainer
  - /android-apps/spatial-sdk/spatial-sdk-pca-kotlin-api
  - /android-apps/spatial-sdk/spatial-sdk-pca-overview
- 原因：ERR_CONNECTION_CLOSED / ERR_TIMED_OUT，发生在 5 个 headless Chrome 并发抓 Meta 时；更像站点限流/连接重置，不是授权或解析问题。
- 处理：等 unity/native 收尾后，用**单个**修复代理顺序补 204 页，2 秒间隔、失败退避；不再同时开 5 个浏览器。

## Meta Native 收尾（2026-12-04）

- 第二轮新增 250，当前 400/409，剩 9（4 个网络失败 + 5 个未触达）。
- 已让 meta-native 把 9 个 URL 写入 knowledge/meta-native-repair.json。
- 修复队列扩大为 213 页：Unreal 171 + Android 28 + Spatial 5 + Native 9。

## Meta Unity 收尾（2026-12-04）

- Unity 609/770，剩 161（11 个网络失败 + 约 150 个尾部 API/参考页）。
- 当前验收 1,747 条，0 错误、0 重复。
- 已启动单代理 meta-repair，顺序补 Unity 161 + Unreal 171 + Android 28 + Spatial 5 + Native 9，共约 374 页。

## 修复代理失败与回退（2026-12-04）

- meta-repair 子代理在分析阶段失败，未写入任何页面；已有 1,747 条不受影响。
- 回退为串行执行各切片已有脚本：unity crawl-pass2 → unreal resume → android crawl → native crawl2 → webxr spatial2。
- 只开一个浏览器，脚本内部仍有 300-500ms 间隔；失败页面由脚本重试。

## Meta 最终缺口（2026-12-04）

- Native 5 个未触达（在 meta-native-repair.json 中）：
  - /native/move-face-tracking
  - /native/move-eye-tracking
  - /native/android/openxr-lsa-upgrade-guide
  - /native/android/release-archive
  - /native/android/mobile-application-signing-quest
- sitemap-only 页面：unity 约 44、unreal 约 26、webxr 约 1、native 约 2；不在已枚举的 785/547/129 列表里，需要从 sitemap 补。
- Meta 当前 2,116/2,189（96.7%）；PICO 289；OpenXR 275/276；GitHub 155 仓库元数据。
- 下一步：补 Native 5 + sitemap-only 页面，或先转 Q1-Q18 评测。

## Meta 收尾（2026-12-04）

- sitemap 2,189 个 URL 已全部覆盖；本地 2,209 页（含 20 个额外 URL）。
- 最后补齐：Unity 52、Unreal 28、Native 12、Web 1。
- 全库 3,626 条；Meta 2,209；PICO 289；OpenXR 275/276；GitHub 155 仓库元数据。
- Meta 缺口关闭；下一步转 Q1-Q18 评测 / DSH 接入。

## 待办

- Meta 文档站已接入（2,209 页），历史任务关闭。
- 剩余：Android loader / 16 KB release notes、OpenXR `chapters/preamble.adoc`、
  PICO 全树枚举。
- 3 个短页保持记录，不阻塞。
