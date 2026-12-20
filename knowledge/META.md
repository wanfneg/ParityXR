# Meta 文档源计划

> **历史抓取日志（2026-12-04）。** 阶段数字可能已过期；当前 Meta 入库量以
> [README.md](README.md) 和 [coverage.json](coverage.json) 为准。
>
> 2026-12-04。Meta 文档站入口探测记录。

## 入口

- https://developers.meta.com/horizon/documentation/ 会跳转 auth.meta.com 登录页，不能直接抓。
- 公开文档基址是 https://developers.meta.com/vr/documentation/。
- Unity 入口：https://developers.meta.com/vr/documentation/unity/unity-development-overview/

## 已探明

- Unity 入口页统一导航含 785 个 /vr/documentation/ 链接（含跨库链接，不等于 Unity 页数）。
- 需要按路径过滤：
  - /documentation/unity/ -> Unity
  - /documentation/unreal/ -> Unreal
  - /documentation/native/ 或 OpenXR -> Native/OpenXR
  - /documentation/webxr/ 或 immersive-web -> WebXR
  - /documentation/spatial-sdk/ -> Spatial
- 页面是公开 HTML，正文可用 headless Chrome 的 main/article 提取。

## 下一步

1. 按引擎枚举并去重 URL。
2. 抓取正文，保存 Markdown + manifest（source=meta，namespace=meta）。
3. 检查 Meta 文档条款；若限制保存/再分发，则只存链接。
4. 更新 coverage，补上 Meta 文档站 0 的缺口。


## 并行抓取分工（2026-12-04）

| 子代理 | 范围 | 输出 |
|---|---|---|
| meta-unity | Unity，最多 220 页 | corpus/meta-unity/ + manifest-meta-unity.jsonl |
| meta-unreal | Unreal，最多 150 页 | corpus/meta-unreal/ + manifest-meta-unreal.jsonl |
| meta-native | Native/OpenXR，最多 150 页 | corpus/meta-native/ + manifest-meta-native.jsonl |
| meta-webxr | WebXR/Spatial，最多 150 页 | corpus/meta-webxr/ + corpus/meta-spatial/ + manifest-meta-webxr.jsonl |

验证脚本：node knowledge/verify-meta.mjs（主 agent 汇总前运行，不重建索引）。

边界：子代理只写自己的 corpus 与 manifest；主 agent 负责验收、合并索引、coverage。

## 验收进度（2026-12-04）

- meta-unity：214 条，hash/路径/重复校验通过。
- meta-unreal：150 条，校验通过。
- meta-native：首轮 150 条，校验通过；已让子代理继续剩余 229 条。
- meta-webxr：尚未回流。
- 当前合计 514 条，0 错误、0 重复 URL。
- 抽样 3 篇（Unity/Unreal/Native）：frontmatter 正常，无导航泄漏。

## Meta sitemap 盘点（2026-12-04）

- sitemap 共 2,189 个 /vr/documentation/ URL：unity 814、unreal 573、native 406、android-apps 264、iwsdk 65、web 59、spatial-sdk 8（顶层）。
- 当前已保存约 670：unity 220、unreal 150、native 150、web 123、spatial 27。
- 剩余：unity 550、unreal 397、native 229、spatial 102、android-apps 约 135（不含 spatial-sdk）。
- WebXR 已 100%；spatial 已让 meta-webxr 续抓；android-apps 已交给 meta-android。

## 失败与修复计划（2026-12-04）

- 当前验证据 verify-meta：1,272 条，0 错误，0 重复。
- 失败：unreal 376/547（剩 171）、android 115/143（剩 28）、spatial 124/129（剩 5）。
- 原因：并发 5 个 headless Chrome 抓 Meta 时出现连接重置/超时，疑似限流。
- 计划：等 meta-unity / meta-native 收尾后，单代理顺序修复 204 页，2 秒间隔；不再并发轰炸。

## 阶段结果（2026-12-04，2,116 页）

- Meta 文档站：2,116 页；sitemap 2,189；覆盖 96.7%。
  - unity 770 / unreal 547 / native 404 / webxr 123 / spatial 129 / android 143。
- 串行修复成功：Unity +161、Unreal +171、Android +28、Native +4、Spatial +5；全程 0 失败（Native 仍有 5 个未触达）。
- 单代理 meta-repair 在分析阶段失败，未写入页面；回退到现有脚本串行执行后完成。
- 剩余：Native 5 个已知 URL；sitemap-only unity 44 / unreal 26 / webxr 1 / native 2。
- 全库索引 3,533 条；Meta namespace 2,633（含 GitHub meta 517）。

## 最终结果（2026-12-04，2,209 页）

- Meta 文档站：2,209 页；sitemap 2,189 全覆盖，另有 20 个额外 URL。
- 分布：unity 822 / unreal 575 / native 416 / webxr 124 / spatial 129 / android 143。
- 最后 90 个缺口已由串行脚本补齐：Unity +52、Unreal +28、Native +12、Web +1。
- 全库索引 3,626 条；Meta namespace 2,726（含 GitHub meta 517）。
- 剩余：Meta sitemap 0；仍保留 PICO 全树未知、OpenXR preamble 1 篇。

## 注意

- 单代理 meta-repair 在分析阶段失败，未写入页面；已改为串行跑五个切片自己的脚本。
- 串行顺序：Unity 161 → Unreal 171 → Android 28 → Native 9 → Spatial 5。
- 当前基线 1,747 条，0 错误、0 重复。

- Unity 收尾：609/770，剩 161；当前验收 1,747 条。
- 已启动单代理 meta-repair：约 374 页，2 秒间隔，失败退避；只追加，不覆盖。
- 修复顺序：Unity failures → Native failures → Spatial → Unreal → Android → Native queued → Unity tail。

- 当前验证据 verify-meta：1,628 条（Unity 490 / Unreal 376 / Native 400 / WebXR 123 / Spatial 124 / Android 115），0 错误、0 重复。
- Native 收尾：400/409，剩 9；修复队列 213 页（Unreal 171 + Android 28 + Spatial 5 + Native 9）。
- Unity 仍在跑；收尾后启动单代理顺序修复。

- 当前验证据 verify-meta：1,330 条（Unity 442 / Unreal 376 / Native 150 / WebXR 123 / Spatial 124 / Android 115），0 错误、0 重复。
- 已通知 meta-unity / meta-native 只收尾、不再扩片；收尾后启动单代理顺序修复 204 页。

- 当前验证据 verify-meta：706 条；{"unity":220,"unreal":186,"native":150,"webxr":123,"spatial":27}；错误 0，重复 0。

- meta-unity 首轮 220/770，已让子代理续抓剩余 550（本轮上限 400）。
- meta-unreal 续抓剩余 397；meta-native 续抓剩余 229。
- 当前已验收 520 条（Unity 220 / Unreal 150 / Native 150）。

- meta-unreal 首轮 150/547，已让子代理续抓剩余 397。
- meta-native 已续抓剩余 229。
- 当前已验收 514 条（Unity 214 / Unreal 150 / Native 150）。

- 不要用 /horizon/documentation/ 作为抓取入口，会触发登录。
- 785 个链接里有很多跨库/导航链接，必须先过滤再计数，避免虚高。
