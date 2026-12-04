# Q1–Q18 全量复跑验收报告（ACCEPTANCE）

- 验收对象：ParityXR 本地知识库（knowledge MCP 六工具）对 `.run/vr-project-audit.md` §6 十八道题的支撑能力
- 复跑日期：2026-12-04
- 依据文件：`knowledge/eval/Q1-Q18.md`（答案集）、`.run/vr-project-audit.md`（题面与验收要点）
- 写入范围：**仅本文件**。未修改 corpus / index / manifest / coverage，未重跑爬虫，未改动任何 MCP 服务
- 语料基线（`docs_stats` 实测）：total **3626**；meta **2726** / pico **624** / openxr **276**；openxr 版本 **1.1.65**
- 补源后 Q17/Q18 见 `Q17-Q18-RECHECK.md`（均 pass）；本文件保留当时 partial 结论。

## 0. 验收口径

**执行纪律（逐题强制）**：每题先 search（按命名空间选工具）→ 再 `docs_fetch` 读原文 → 只引用 fetch 返回 `body` 中肉眼可见的原句。snippet 只用于定位，不作引用依据；未入库链接一律标「未入库官方入口，未作为答案依据」。

**工具名对照**（下文简写 → 本会话实际 MCP 工具）：
`docs_search / docs_fetch / docs_stats / meta_docs_search / pico_docs_search / openxr_docs_search`
→ `mcp__parityxr-knowledge__*` 同名六件。

**判定定义**：
- **pass**：题面全部验收点都能由 fetch 原文直接支撑（项目侧实测不算缺口时可 pass）
- **partial**：核心结论可用原文支撑，但至少一个验收点只能靠项目证据，或原文在语料中残缺/缺表
- **fail**：语料内找不到支撑，且答案仍给出了确定性的规范结论

**coverage**：yes（验收点均有本地原文）/ partial（主结论有，外围缺）/ no（本地无来源）

**项目证据口径**：`app/`、`vr_*.c`、`docs/` 均位于 **E:\Development\VRFunScriptCast（外部仓库，未在本工作区复核）**，本文只转述 `.run/vr-project-audit.md` 行号，不把「本工作区读不到 app/」当作知识库错误。

---

## 1. 逐题验收

### Q1 VERTICAL_FLIP 是谁在翻 / Quest 挂 PICO 不挂

- **判定**：partial ｜ **coverage**：partial ｜ **confidence**：medium
- **实测调用**：`openxr_docs_search`("XR_FB_composition_layer_image_layout VERTICAL_FLIP coordinate origin") → `docs_fetch`(fb_composition_layer_image_layout.adoc)；`pico_docs_search`("XR_BD_controller_interaction…" 同批) → `docs_fetch`(native/about-extensions)；`meta_docs_search`("composition layer image layout vertical flip Quest row order") **0 命中** → 改用 `meta_docs_search`("stereo layer image row order…") → `docs_fetch`(native/pc/dg-render)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/fb/fb_composition_layer_image_layout.adoc · **1.1.65** · 原文：「XR_COMPOSITION_LAYER_IMAGE_LAYOUT_VERTICAL_FLIP_BIT_FB indicates the coordinate origin must be considered flipped vertically.」
  - **pico** · https://developer-cn.picoxr.com/document/native/about-extensions/ · 页面无版本号（语料 updated 2025-04-22） · 原文（扩展支持表行）：「XR_FB_composition_layer_image_layout 公开 ✅ ✅ ✅」
  - **meta**（仅参考、不作判据）· https://developers.meta.com/vr/documentation/native/pc/dg-render/ · 无版本号 · 原文：「the origin of a layer's texture is assumed to be at the top-left corner. However, some engines (particularly those using OpenGL) prefer to use the bottom-left corner as the origin, and they should use this flag.」→ 这是 **PC SDK 的 ovrLayerFlag_TextureOriginAtBottomLeft**，不是 Quest OpenXR 合成器约定
- **缺失来源**：Horizon OS/Quest 合成器行序的官方说明（三次 meta 检索均无对应页）；「判据是运行时长名」只有项目证据（vr_panel.c:1189-1202、:270-278，外部仓库未复核）
- **结论**：规范句 + PICO 支持表足以支撑「声明语义 / 扩展可用 ≠ 该公司实现同一行序」；Meta 侧仍为空

### Q2 surface swapchain 五字段与能否 acquire

- **判定**：pass ｜ **coverage**：partial ｜ **confidence**：high
- **实测调用**：`openxr_docs_search`("xrCreateSwapchainAndroidSurfaceKHR format sampleCount faceCount arraySize mipCount zero") → `docs_fetch`(khr_android_surface_swapchain.adoc)；`meta_docs_search`("xrCreateSwapchainAndroidSurfaceKHR surface swapchain android panel") → 命中 mobile-native-migration / mobile-multiview，**均非该扩展注意事项**
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/khr/khr_android_surface_swapchain.adoc · **1.1.65** · 原文：「The XrSwapchainCreateInfo::format, sampleCount, faceCount, arraySize and mipCount members of the structure passed as the info parameter must: be zero.」
  - 同源 · 原文：「The only function that is allowed to be called on the XrSwapchain returned from this function is xrDestroySwapchain.」（紧接 xrEnumerateSwapchainImages / xrAcquireSwapchainImage / xrWait… / xrRelease… 均 invalid）
  - 同源 · 原文：「The width and height passed in XrSwapchainCreateInfo may: not be persistent throughout the life cycle of the created swapchain, since on Android, the size of the images is controlled by the producer」
- **缺失来源**：Quest 侧实现注意事项（本地无对应页）；「usageFlags 仍照常填写」是五字段清单的**反推**，规范没有单独正面陈述，引用时应说明
- **结论**：五字段 + 只能 destroy 两点均为原句，可直接作验收

### Q3 扩展函数何时可调 / 未启用取指针

- **判定**：pass ｜ **coverage**：yes ｜ **confidence**：high
- **实测调用**：`openxr_docs_search`("XR_ERROR_PATH_UNSUPPORTED suggested binding…") → `docs_fetch`(valve_analog_threshold.adoc)；`docs_fetch`(api_initialization.adoc) + `docs_fetch`(fundamentals.adoc)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/api_initialization.adoc · **1.1.65** · 原文：「xrGetInstanceProcAddr must: return XR_ERROR_FUNCTION_UNSUPPORTED if instance is a valid instance and the string specified in name is not the name of an OpenXR core or enabled extension function.」
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/fundamentals.adoc · **1.1.65** · 原文：「Extensions are optional:, and therefore must: be enabled by the application before the extended functionality is made available.」
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/valve/valve_analog_threshold.adoc · **1.1.65** · 原文：「If a suggested binding with action and binding is not in the binding list for this interaction profile, the runtime must: return XR_ERROR_PATH_UNSUPPORTED.」
- **缺失来源**：`-22` 的数值映射属项目观察；`input.adoc`（1.1.65，12128 字符）在本语料中**不含** `xrGetCurrentInteractionProfile` 函数定义（Q4 已绕行取证）

### Q4 xrSuggestInteractionProfileBindings 返回 XR_SUCCESS 的含义

- **判定**：pass ｜ **coverage**：yes ｜ **confidence**：high
- **实测调用**：`openxr_docs_search`("xrSuggestInteractionProfileBindings suggestion or hint" 同批) → `docs_fetch`(input.adoc)；`meta_docs_search`("xrSuggestInteractionProfileBindings suggestion or hint runtime default controller") → `docs_fetch`(native/android/mobile-openxr-actions-actionsets-bindings)；`openxr_docs_search`("xrGetCurrentInteractionProfile…") → `docs_fetch`(ext_samsung_odyssey_controller.adoc)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/input.adoc · **1.1.65** · 原文：「runtimes have the ability to choose a different control depending on user preference, input device availability, or any other reason.」
  - **meta** · https://developers.meta.com/vr/documentation/native/android/mobile-openxr-actions-actionsets-bindings/ · 无版本号 · 原文：「This default controller setting is expected to be successful on many devices that support OpenXR, yet it is still a suggestion or hint to the runtime.」
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/ext/ext_samsung_odyssey_controller.adoc · **1.1.65** · 原文：「listen to the XrEventDataInteractionProfileChanged event and inspect the returned interaction profile from xrGetCurrentInteractionProfile to differentiate which controller is being used by the user」
- **缺失来源**：无。「Quest/PICO 同返回码绑不同 profile」是项目实测，不计入知识库覆盖
- **备注**：`xrGetCurrentInteractionProfile` 在本语料中没有独立函数页，判据句借该扩展的行为描述；建议补 `input.adoc` 的 Suggested Bindings 小节（答案集亦指出该缺口）

### Q5 pico4_controller 返回 -22 与真正绑上

- **判定**：pass ｜ **coverage**：yes ｜ **confidence**：high
- **实测调用**：`pico_docs_search`("XR_BD_controller_interaction pico4_controller interaction profile") → `docs_fetch`(native/about-extensions)；`openxr_docs_search` → `docs_fetch`(bd_controller_interaction.adoc) + `docs_fetch`(fundamentals.adoc)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/bd/bd_controller_interaction.adoc · **1.1.65** · 原文：「Interaction profile path for PICO 4: /interaction_profiles/bytedance/pico4_controller」
  - 同源 · 原文：「This extension defines the interaction profile for PICO Neo3, PICO 4, and PICO G3 Controllers.」
  - **pico** · https://developer-cn.picoxr.com/document/native/about-extensions/ · 无版本号（2025-04-22） · 原文（表行）：「XR_BD_controller_interaction 公开 ✅ ✅ ✅」
  - **openxr** · fundamentals.adoc · **1.1.65** · 原文：「Extensions are optional:, and therefore must: be enabled by the application before the extended functionality is made available.」
- **缺失来源**：`-22` 数值影射（项目侧）；「loader/registry 里没有该扩展名则启用失败」属实现推演，无原句
- **结论**：归属扩展 + 必须先启用 + PICO 表内可见，三点齐全

### Q6 XR_FB_render_model 调用顺序与两种「没有」

- **判定**：partial ｜ **coverage**：partial ｜ **confidence**：medium
- **实测调用**：`openxr_docs_search`("XR_FB_render_model…" 相关两轮) → `docs_fetch`(fb_render_model.adoc，多轮定位)；`meta_docs_search` 未命中 FB render model 扩展页（仅虚拟键盘/样例外围）
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/fb/fb_render_model.adoc · **1.1.65** · 原文：「The application must: call xrEnumerateRenderModelPathsFB to enumerate the valid render model paths that are supported by the runtime before calling xrGetRenderModelPropertiesFB.」
  - 同源 · 原文：「the runtime must: return XR_ERROR_PATH_INVALID if a path not given by xrEnumerateRenderModelPathsFB is used.」
  - 同源 · 原文：「If xrGetRenderModelPropertiesFB returns a success code of XR_RENDER_MODEL_UNAVAILABLE_FB and has a XrRenderModelPropertiesFB::modelKey of XR_NULL_RENDER_MODEL_KEY_FB, this indicates that the model for the device is unavailable.」
  - 同源 · 原文：「If no XrRenderModelCapabilitiesRequestFB is on the structure chain then the runtime should: treat it as if a value of XR_RENDER_MODEL_SUPPORTS_GLTF_2_0_SUBSET_1_BIT_FB was set.」
- **缺失来源（关键）**：该页 body 内 `XR_RENDER_MODEL_*` 只有 **SUBSET_1 / UNAVAILABLE** 两个名字（枚举表在语料抓取中丢失，正文多处 `--` 空块），**没有 `XR_RENDER_MODEL_SUPPORTS_GLTF_2_0_SUBSET_2_BIT_FB`**。答案集把 SUBSET_2 当验收点，本地不可证实；Meta 扩展页未入库
- **结论**：顺序 + PATH_INVALID + UNAVAILABLE/NULL key 三句为原文；SUBSET_2 只能标「本地无来源」，需补语料

### Q7 XR_FB_render_model 与 XR_EXT_render_model 的关系

- **判定**：partial ｜ **coverage**：partial ｜ **confidence**：medium
- **实测调用**：`openxr_docs_search`("XR_FB_render_model 与 XR_EXT_render_model" 同批) → `docs_fetch`(ext_render_model.adoc) + `docs_fetch`(fb_render_model.adoc)；`pico_docs_search`("XR_EXT_render_model 手柄模型 glTF PICO OpenXR 扩展") **无相关命中**（仅 Unity 手柄模型/MCP 工具页）
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/ext/ext_render_model.adoc · **1.1.65** · 原文：「This extension enables the application to retrieve a glTF 2.0 render model asset from a runtime and animate parts of the model.」
  - 同源 · 原文：「Other extensions depending on this one specify how to obtain a render model ID, and may: specify further restrictions on glTF assets associated with IDs they produce.」
  - **openxr** · fb_render_model.adoc · **1.1.65** · 原文：「The application must: call xrEnumerateRenderModelPathsFB to enumerate the valid render model paths…」
- **实测事实（重要）**：`ext_render_model.adoc` 全文 **3634 字符**，仅含 Contributors / Overview / Note（`XrRenderModelIdEXT` + GLB 要求）/ 已解决议题 / Version History（Revision 1, 2025-06-06），**`flink:` 出现 0 次**——该页没有任何函数定义
- **缺失来源**：FB→EXT 的替代关系原句；EXT 侧函数名；PICO 是否实现 EXT 版
- **勘误建议**：审计验收点要求「能指出 `xrEnumerateRenderModelPathsEXT`」，但本语料无法证实该函数存在，且该 EXT 扩展定位是**资产基类**（由依赖它的扩展提供取得 ID 的方式）。**该验收点应改写**，否则会诱使答案编造函数名（Q7 答案集已正确回避，值得保留）

### Q8 XR_META_touch_controller_plus 为何必须启用

- **判定**：pass ｜ **coverage**：partial ｜ **confidence**：high
- **实测调用**：`meta_docs_search`("XR_META_touch_controller_plus extension enable interaction profile") → `docs_fetch`(native/pc/native-touch-plus-controllers)；`openxr_docs_search` → `docs_fetch`(meta_touch_controller_plus.adoc) + `docs_fetch`(versions.adoc) + `docs_fetch`(fundamentals.adoc)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/meta/meta_touch_controller_plus.adoc · **1.1.65** · 原文：「Meta Quest Touch Plus Controller interaction profile path: /interaction_profiles/meta/touch_controller_plus」
  - **meta** · https://developers.meta.com/vr/documentation/native/pc/native-touch-plus-controllers/ · 无版本号 · 原文：「In order to start using this interaction profile, you need to do two things: … Include the extension name: XR_META_TOUCH_CONTROLLER_PLUS_EXTENSION_NAME」
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/versions.adoc · **1.1.65** · 原文：「The interaction profile path was changed from /interaction_profiles/meta/touch_controller_plus to /interaction_profiles/meta/touch_plus_controller.」
- **缺失来源**：扩展页本身未写「不启用则 profile 不在可用集合」，该判据由 fundamentals 启用模型 + Meta 的「Enable the interaction profile」两步推出；`-22` 数值项目侧
- **结论**：路径、必须启用（两步）、1.1 改名三点均可复现

### Q9 输出结构体为何要整体清零

- **判定**：partial ｜ **coverage**：partial ｜ **confidence**：medium
- **实测调用**：`openxr_docs_search`("XrStructureType next member must be NULL structure chain convention") → `docs_fetch`(fundamentals.adoc，两轮定位)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/fundamentals.adoc · **1.1.65** · 原文（XrEventDataBaseHeader 成员描述）：「type is the XrStructureType of this structure.」+「next is NULL or a pointer to the next structure in a structure chain.」
- **缺失来源**：规范**没有**「输出结构体数组必须整体清零」的正面原句（`structure chain` 一词在 fundamentals 全文 **0 命中**，只有各结构体的成员描述写法）；「只写 type → 垃圾 next → SIGSEGV」「故障地址是 ASCII 日志片段」「calloc 修法」全部是项目事故证据（docs/platform/PICO-启动崩溃-根因与修复.md:44-90，外部仓库未复核）
- **结论**：字段契约可引，因果链不可引。验收点应区分「规范能说到哪」与「事故教了什么」

### Q10 xrCreateSession 返回 -50

- **判定**：pass ｜ **coverage**：yes ｜ **confidence**：high
- **实测调用**：`openxr_docs_search` → `docs_fetch`(khr_opengl_es_enable.adoc)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/khr/khr_opengl_es_enable.adoc · **1.1.65** · 原文：「The runtime must: return XR_ERROR_GRAPHICS_REQUIREMENTS_CALL_MISSING (XR_ERROR_VALIDATION_FAILURE may: be returned due to legacy behavior) on calls to xrCreateSession if xrGetOpenGLESGraphicsRequirementsKHR has not been called for the same instance and systemId.」
  - 同源 · 原文：「The xrGetOpenGLESGraphicsRequirementsKHR function identifies to the application the minimum OpenGL ES version requirement and the highest known tested OpenGL ES version.」
- **缺失来源**：`-50` 数值 ↔ 错误名的映射表（语料无 error code 总表页），标为项目侧
- **结论**：错误名 + 前置条件 + 顺序修法均有原文

### Q11 会话没进 READY 怎么办

- **判定**：pass ｜ **coverage**：yes ｜ **confidence**：high
- **实测调用**：`openxr_docs_search` → `docs_fetch`(session.adoc)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/session.adoc · **1.1.65** · 原文：「An application must: call xrBeginSession when the session is in the XR_SESSION_STATE_READY state, or XR_ERROR_SESSION_NOT_READY will be returned; it must: call xrEndSession when the session is in the XR_SESSION_STATE_STOPPING state, otherwise XR_ERROR_SESSION_NOT_STOPPING will be returned.」
  - 同源 · 原文：「If the session is not running when the application calls xrBeginSession, but the session is not yet in the XR_SESSION_STATE_READY state, the runtime must: return error XR_ERROR_SESSION_NOT_READY.」
- **缺失来源**：250 ms 节流、黑屏转圈现象属项目/hello_xr 经验
- **结论**：状态机原句完整，可直接验收

### Q12 开了透视看不到真实世界（五验收点逐条核对）

- **判定**：pass ｜ **coverage**：yes ｜ **confidence**：high
- **实测调用**：`meta_docs_search`("…blend mode passthrough") → `docs_fetch`(native/android/mobile-passthrough) + `docs_fetch`(native/android/mobile-openxr-system-info)；`openxr_docs_search` → `docs_fetch`(rendering.adoc)
- **五验收点核对**：

| 验收点 | 结果 | 原文 |
|---|---|---|
| Quest/Rift 只支持 OPAQUE | ✅ | **meta** · https://developers.meta.com/vr/documentation/native/android/mobile-openxr-system-info/ ·「Meta devices currently only support XR_ENVIRONMENT_BLEND_MODE_OPAQUE on Quest and Rift.」 |
| 开透视也要填 OPAQUE | ✅ | **meta** · https://developers.meta.com/vr/documentation/native/android/mobile-passthrough/ ·「The Meta Quest OpenXR implementation requires XrFrameEndInfo::environmentBlendMode to be set to XR_ENVIRONMENT_BLEND_MODE_OPAQUE, even when the passthrough is used.」 |
| passthrough 层排在投影层之前 | ✅ | 同源 ·「To display passthrough as background, submit a passthrough layer before the application's projection layer…」 |
| flag 是 BLEND_TEXTURE_SOURCE_ALPHA | ✅ | 同源 ·「The only layer flag that is relevant for passthrough composition layers is XR_COMPOSITION_LAYER_BLEND_TEXTURE_SOURCE_ALPHA_BIT. Other layer flags are ignored.」+「It is recommended to set the flag unless an application specifically needs to ignore alpha values.」 |
| manifest 需 com.oculus.feature.PASSTHROUGH | ✅ | 同源 ·「The passthrough OpenXR extensions will not enable if this feature flag is not set in the manifest file.」（示例：<uses-feature android:name="com.oculus.feature.PASSTHROUGH" android:required="true" />） |

- **补充原文**：**openxr** · rendering.adoc · **1.1.65** ·「The composited image will then blend with the environment in one of three modes, based on the application's chosen environment blend mode.」
- **缺失来源**：无实质缺口。「flag 与 blend mode 无关」由「only layer flag that is relevant」+「recommended to set」原文直接支撑

### Q13 层数上限与 maxLayerCount 取不到

- **判定**：pass ｜ **coverage**：yes ｜ **confidence**：high
- **实测调用**：`openxr_docs_search`("XrFrameEndInfo layerCount maxLayerCount VUID") → `docs_fetch`(system.adoc) + `docs_fetch`(msft_secondary_view_configuration.adoc)
- **来源**：
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/system.adoc · **1.1.65** · 原文：「maxLayerCount is the maximum number of composition layers supported by this system. The runtime must: support at least XR_MIN_COMPOSITION_LAYERS_SUPPORTED layers.」
  - **openxr** · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/msft/msft_secondary_view_configuration.adoc · **1.1.65** · 原文（XrFrameEndInfo 成员描述）：「If layerCount is greater than the maximum supported layer count then XR_ERROR_LAYER_LIMIT_EXCEEDED is returned.」
- **备注**：`rendering.adoc`（7779 字符）内 **无 `layerCount`**，该上限句在本语料中由 msft 扩展页承载的成员描述提供；引用时按该页 URL 标注，不要伪称来自 rendering 章
- **缺失来源**：Meta/PICO 各自实现上限（本地无专页）；24 是项目自设，不是规范值

### Q14 metavr:uses-metavr-sdk（按新期望验收）

- **判定**：pass ｜ **coverage**：partial ｜ **confidence**：high
- **实测调用**：`meta_docs_search`("uses-metavr-sdk manifest xmlns metavr minSdkVersion…") → `docs_fetch`(android-apps/metavr-os-sdk-versioning)；`meta_docs_search`("minimum OS version v81 … InternalError") → `docs_fetch`(android-apps/min-os-versions)
- **逐点核对**：

| 期望 | 结果 | 原文 |
|---|---|---|
| 当前写法 metavr:uses-metavr-sdk | ✅ | **meta** · https://developers.meta.com/vr/documentation/android-apps/metavr-os-sdk-versioning ·「Within the root <manifest> element, add the following XML namespace attribute: xmlns:metavr="http://schemas.meta.com/metavr-sdk".」+ 紧随的 <uses-metavr-sdk> + minSdkVersion/targetSdkVersion |
| legacy horizonos 仍被接受 | ✅ | 同源 ·「Horizon OS and the Meta Horizon Developer Dashboard still accept the older uses-horizonos-sdk element, so applications that declared it keep working. Use uses-metavr-sdk for new work.」 |
| 当前可选 | ✅ | 同源 ·「For now, including this element in your app's manifest is optional.」 |
| v81 门槛 | ⚠️ 图注 | **meta** · https://developers.meta.com/vr/documentation/android-apps/min-os-versions ·「A minimum OS version of v81 is required by the "uses-metavr-sdk" element, formerly "uses-horizonos-sdk"」——出现在**截图 alt/图注**，非正文段落，引用须注明 |
| 缺 API 会 InternalError | ✅ | 同源 ·「An OS without an API fails the call with status code 1 (InternalError), the same code as other internal errors, so require the API's minimum Horizon OS version in AndroidManifest.xml rather than branching on a status code.」 |
| 不声明 → 装不上/商店过滤 | ✅ | 同源 ·「Declaring a minimum Horizon OS version in your AndroidManifest.xml prevents your app from being installed or upgraded on devices running older Horizon OS version…」 |

- **缺失来源**：旧 URI `http://schemas.horizonos/sdk`；「v77 起未声明就拒绝沉浸式帧路由」——**按要求不再作为验收点**，且本轮四路检索确无原文
- **结论**：新期望六点全部落地；只有 v81 需按图注口径引用

### Q15 RENDER_MODEL 成对 feature/permission

- **判定**：partial ｜ **coverage**：partial ｜ **confidence**：medium
- **实测调用**：`meta_docs_search`("com.oculus.feature.RENDER_MODEL uses-permission…") → `docs_fetch`(native/android/mobile-physical-tracked-keyboard)；`meta_docs_search`("skipping extension XR_FB_render_model missing uses-feature…") → 仅样例/帮助类页，无日志原文
- **来源**：
  - **meta** · https://developers.meta.com/vr/documentation/native/android/mobile-physical-tracked-keyboard/ · 无版本号 · 原文：「<!-- Tell the system this app uses render model extensions --> <uses-feature android:name="com.oculus.feature.RENDER_MODEL" android:required="true" /> <uses-permission android:name="com.oculus.permission.RENDER_MODEL" />」
  - 同页另见 passthrough 与 tracked keyboard 的同构成对写法（feature 前缀 com.oculus.feature / permission 前缀 com.oculus.permission）
- **缺失来源**：「缺任一条 → 扩展不进入实例扩展表 / 函数指针全 NULL」无官方原句（属实现推断）；加载器日志 `skipping extension=…` 原文**本地无来源**（检索 0 命中），答案集标注正确
- **结论**：成对声明有官方示例；因果强度只能到「Meta 要求两者同时声明」

### Q16 pvr.display.orientation 能否修 PICO 上下颠倒

- **判定**：pass ｜ **coverage**：yes ｜ **confidence**：high
- **实测调用**：`pico_docs_search`("pvr.display.orientation 画面上下颠倒 manifest 旋转角度") → `docs_fetch`(native/faq)；`openxr_docs_search` → `docs_fetch`(fb_composition_layer_image_layout.adoc)
- **来源**：
  - **pico** · https://developer-cn.picoxr.com/document/native/faq/ · 无版本号 · 原文：「问题1：发现应用中的画面上下颠倒怎么办？ 答: 确认manifest文件中的标签配置，尝试修改其中的旋转角度」
  - 同源 · 两个取值原样出现：「<meta-data android:name="pvr.display.orientation" android:value="0" />」/「android:value="180"」
  - **openxr** · fb_composition_layer_image_layout.adoc · **1.1.65** · 原文：「…VERTICAL_FLIP_BIT_FB indicates the coordinate origin must be considered flipped vertically.」
- **缺失来源**：该 FAQ 页 body 仅 **553 字符**（片段页），没有对该键的正式语义解释；「实测 0 与 180 都无效、条目已删除」为项目证据（外部仓库，未复核）
- **结论**：「官方 FAQ 存在但被实测证伪 + 正确落点是 VERTICAL_FLIP」可成立，引用需带证伪标注

### Q17 Quest 上 BLE 扫不到的权限侧缺口

- **判定**：partial ｜ **coverage**：partial ｜ **confidence**：low
- **实测调用**：`meta_docs_search`("ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION location permission runtime request") → `docs_fetch`(native/android/move-location)；`docs_search`("ACCESS_FINE_LOCATION maxSdkVersion bluetooth scan permission Android") → 仅同页 + android_geospatial（只讲 geospatial 自己的权限），**无 Android 平台语义**
- **来源**：
  - **meta** · https://developers.meta.com/vr/documentation/native/android/move-location/ · 无版本号 · 原文：「Use android.permission.ACCESS_COARSE_LOCATION if your app needs approximate location information. Use android.permission.ACCESS_FINE_LOCATION if your app needs precise location information.」
  - 同源 · 原文：「avoid requesting the ACCESS_FINE_LOCATION permission in isolation. Instead, make a single runtime request for the ACCESS_FINE_LOCATION and ACCESS_COARSE_LOCATION permissions.」
  - 同源 · 原文：「<!-- Always include this permission --> <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />」
- **缺失来源**：`maxSdkVersion` 不能加在 FINE 上、API 26–28 仍需 COARSE、BLE 扫描的定位门禁、`POST_NOTIFICATIONS` 与扫描无关——**全部本地无来源**，保持「待核实」标注，不得写成结论
- **未入库官方入口（未作为答案依据）**：https://developer.android.com/develop/connectivity/bluetooth/bt-permissions 、https://developer.android.com/training/location/permissions

### Q18 预编译 libopenxr_loader.so 与 16 KB 页

- **判定**：partial ｜ **coverage**：**no** ｜ **confidence**：low
- **实测调用（六路，全部无源）**：`openxr_docs_search`("16 KB page size ELF p_align loader Android")、"page size 16384 alignment shared library"；`meta_docs_search`("16 KB page size native library alignment Android 15")、"Android 15 16 KB page size app compatibility"；`pico_docs_search`("16 KB 页对齐 so 库 Android 15")、"libopenxr_loader loader 版本 1.1.65"；`docs_search`("libopenxr_loader 16 KB page size p_align")、"Android 15 16 KB page size native library alignment requirement"
- **命中核查**：返回项均为无关页（PICO Spatial UI 样例、2D Web、PICO SpatialML 样例、mobile-native-manifest 的 targetSdk 段落等）；唯一看似相关的 `pico:native:openxr-loader`（870 字符）经 fetch 确认**不含 1.1.65、不含 16**；`mobile-native-manifest`（5965 字符）经 fetch 确认**不含 16 KB / align**
- **来源**：**本地无来源**。不得写 `p_align >= 0x4000`、不得写「1.1.65 起修复 loader」作为规范结论；只能作为项目做法（app/build.gradle.kts:326-392、:334，外部仓库未复核）
- **未入库官方入口（未作为答案依据）**：https://developer.android.com/guide/practices/page-sizes 、https://github.com/KhronosGroup/OpenXR-SDK-Source/releases
- **结论**：答案合规（显式声明无来源 + 只给项目做法），但知识库覆盖为零。这是 18 题中唯一的 `coverage: no`

---

## 2. 汇总

### 2.1 判定分布

| 判定 | 数量 | 题号 |
|---|---|---|
| pass | **11** | Q2, Q3, Q4, Q5, Q8, Q10, Q11, Q12, Q13, Q14, Q16 |
| partial | **7** | Q1, Q6, Q7, Q9, Q15, Q17, Q18 |
| fail | **0** | — |

覆盖分布：yes **8**（Q3,Q4,Q5,Q10,Q11,Q12,Q13,Q16）/ partial **9**（Q1,Q2,Q6,Q7,Q8,Q9,Q14,Q15,Q17）/ no **1**（Q18）。
置信度：high **11**（Q2,Q3,Q4,Q5,Q8,Q10,Q11,Q12,Q13,Q14,Q16）/ medium **5**（Q1,Q6,Q7,Q9,Q15）/ low **2**（Q17,Q18）。

> 口径说明：Q14 虽覆盖 partial（旧 URI 无源），但新期望六点全部落地，计 pass；Q8 同理计 pass。

### 2.2 逐题速查

| # | 判定 | coverage | confidence | 关键缺口 |
|---|---|---|---|---|
| Q1 | partial | partial | medium | Quest 合成器行序无源 |
| Q2 | pass | partial | high | Quest 侧实现注意事项 |
| Q3 | pass | yes | high | -22 数值；input 章缺 profile 小节 |
| Q4 | pass | yes | high | 无 |
| Q5 | pass | yes | high | -22 数值 |
| Q6 | partial | partial | medium | SUBSET_2 flag 缺失 |
| Q7 | partial | partial | medium | EXT 页无函数定义 |
| Q8 | pass | partial | high | 扩展页未写「必须启用」 |
| Q9 | partial | partial | medium | 无「必须清零」原句 |
| Q10 | pass | yes | high | -50 数值映射 |
| Q11 | pass | yes | high | 无 |
| Q12 | pass | yes | high | 无（五验收点全中） |
| Q13 | pass | yes | high | 上限句在 msft 页 |
| Q14 | pass | partial | high | 旧 URI；v81 为图注 |
| Q15 | partial | partial | medium | 加载器日志原文 |
| Q16 | pass | yes | high | FAQ 为片段页 |
| Q17 | partial | partial | low | Android 权限语义 |
| Q18 | partial | no | low | 16 KB / p_align 全缺 |

### 2.3 需补语料（按优先级）

1. **Q18（P0，唯一 no）**：Android 16 KB 页支持官方页 + Khronos OpenXR-SDK release notes（loader 版本与对齐修复）。补上后 Q18 可从 partial 升 pass/partial
2. **Q17（P1）**：Android 平台权限语义（`maxSdkVersion`、API 26–28 的 COARSE 要求、BLE 扫描门禁、POST_NOTIFICATIONS），当前只有 Meta 定位页
3. **Q6（P1）**：`XR_FB_render_model` 完整枚举表（`XrRenderModelFlagBitsFB` 全量旗标，当前只剩 SUBSET_1）——现语料多张表被 `--` 空块吃掉
4. **Q7（P1）**：`XR_EXT_render_model` 完整正文（函数/依赖关系）；现页仅 Overview+Note+Version History，导致无法判断与 FB 的替代关系
5. **Q1（P2）**：Meta/Horizon OS 合成器行序官方说明（Quest 侧），当前只有 PC SDK 的 TextureOriginAtBottomLeft
6. **Q15（P2）**：Meta 扩展可见性规则/加载器日志原文（「缺一即不可见」目前只能推）
7. **Q2（P2）**：Quest 侧 `xrCreateSwapchainAndroidSurfaceKHR` 实现注意事项
8. **Q3/Q4（P3）**：`input.adoc` 的 Suggested Bindings 小节（本地 input 章无该段）

### 2.4 只是项目证据、本工作区无法复核

外部仓库 `E:\Development\VRFunScriptCast`，以下结论**只能引用审计行号，不能当官方依据**：

| 题 | 项目侧断言 | 审计指向 |
|---|---|---|
| Q1 | 判据改为运行时长名；PICO 挂、Quest 不挂 | vr_panel.c:1189-1202、:270-278 |
| Q2 | 五字段逐个清零、只 destroy 不 acquire | vr_panel.c:659-665、:678-687、:705-707 |
| Q3 | 先启用再取指针（-22 实测） | vr_session.c:586-613；vr_xr.c:101-110 |
| Q5/Q8 | suggest 返回 -22 的实测 | vr_input.c:429-446；vr_session.c:590-598 |
| Q6 | 用实例扩展枚举判能力 | vr_rendermodel.c:45-137 |
| Q7 | 锁 1.0.34 头文件、无 EXT 声明 | vr_rendermodel.h:6、:17-18 |
| Q9 | PICO 崩溃、故障地址为 ASCII 片段、calloc 修复 | docs/platform/PICO-启动崩溃-根因与修复.md:44-90 |
| Q10 | -50 实测 | vr_session.c:2622-2631 |
| Q11 | 250 ms 节流、黑屏转圈 | vr_session.c:1177-1197、:1252-1276 |
| Q12 | 首帧刻意 OPAQUE、层序 | vr_session.c:2085-2099、:2176-2192；vr_scene.c:798-817 |
| Q13 | layerCap = min(24, maxLayerCount)，0 视为未知 | vr_session.c:375-377、:1689-1698 |
| Q14 | manifest 现有写法 | AndroidManifest.xml:3、:69-70 |
| Q15 | manifest 成对声明现状 | AndroidManifest.xml:12-23 |
| Q16 | 0/180 两值均无效、条目已删 | AndroidManifest.xml:103-113；PICO-面板翻转-定案.md:89 |
| Q17 | BLE 权限现状 | AndroidManifest.xml:41-59 |
| Q18 | 构建期扫描 p_align 并失败 | app/build.gradle.kts:326-392、:334 |

### 2.5 本轮对答案集的两条勘误建议

1. **Q7**：删掉「能指出 `xrEnumerateRenderModelPathsEXT`」这一验收点。`ext_render_model.adoc`（1.1.65，3634 字符）全文无任何 `flink:`，只定义 `XrRenderModelIdEXT` 与 GLB 资产要求；函数由依赖它的扩展提供。保留该验收点会诱导编造函数名。
2. **Q6**：把 `SUPPORTS_GLTF_2_0_SUBSET_2_BIT_FB` 标为「本地无来源」。该页枚举表缺失，正文只有 SUBSET_1 与 UNAVAILABLE 两个名字。

---

## 3. 本轮未做的事（边界声明）

- 未修改 `knowledge/corpus/**`、索引、`manifest*.jsonl`、`coverage*`；未重跑爬虫；未重启任何 MCP 服务
- 未使用 web 抓取补内容（未入库链接一律标注「未作为答案依据」）
- 未运行构建/单测/设备命令；项目证据全部来自 `.run/vr-project-audit.md` 的转述
