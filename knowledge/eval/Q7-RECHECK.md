# Q7 复跑验收（完整 EXT 源补入后）

## 判定

**pass（知识库侧）**

## 证据

- Khronos 官方 ext_render_model.adoc 全文 **55,255 字符**，flink: **72 次**，含 **9 个** EXT 函数：
  - xrCreateRenderModelEXT
  - xrDestroyRenderModelEXT
  - xrGetRenderModelPropertiesEXT
  - xrCreateRenderModelAssetEXT
  - xrDestroyRenderModelAssetEXT
  - xrGetRenderModelAssetDataEXT
  - xrGetRenderModelAssetPropertiesEXT
  - xrCreateRenderModelSpaceEXT
  - xrGetRenderModelStateEXT
- 官方源：https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/ext/ext_render_model.adoc
- xrEnumerateRenderModelPathsEXT 在官方源中 **0 次**；该函数不存在。FB 侧才有 xrEnumerateRenderModelPathsFB。
  - https://registry.khronos.org/OpenXR/specs/1.1/man/html/xrEnumerateRenderModelPathsFB.html
- 关系原文（Overview）："This extension enables the application to retrieve a glTF 2.0 render model asset from a runtime and animate parts of the model. Other extensions depending on this one specify how to obtain a render model ID..."
- FB 是 Meta 厂商扩展（Reg. 120，Not ratified），EXT 是 Khronos 标准化扩展（Reg. 301，Ratified）；官方没有 supersedes / replaces 表述，FB 也未标 deprecated。正确说法是“同一能力域的两套 API”，不是 EXT 取代 FB。
- PICO 语料检索 XR_EXT_render_model / XR_FB_render_model / render_model 零命中；无证据表明 PICO 实现 EXT。

## 审计处置

已删除“能指出 xrEnumerateRenderModelPathsEXT”的错误验收点；改为区分 FB 的路径枚举与 EXT 的 9 个函数，并说明 EXT 不提供路径枚举、ID 由依赖扩展给出。
