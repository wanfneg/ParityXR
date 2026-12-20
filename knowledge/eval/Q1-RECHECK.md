# Q1 复跑调研（官方来源边界）

## 结论

**Q1 无法升 pass；按“官方证据不足”处理，不再要求 Quest 行序断言。**

## 已确认

- OpenXR 规范（1.1.65）：
  - https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/fb/fb_composition_layer_image_layout.adoc
  - "This extension does not define a new composition layer type, but rather it defines parameters that change the interpretation of the image layout, where the default image layout is dictated by the Graphics API."
  - "XR_COMPOSITION_LAYER_IMAGE_LAYOUT_VERTICAL_FLIP_BIT_FB indicates the coordinate origin must be considered flipped vertically."
- PICO 扩展支持表把 XR_FB_composition_layer_image_layout 列为公开支持；这只能证明扩展可实现，不能证明 Meta Quest 的默认行序。
  - https://developer-cn.picoxr.com/document/native/about-extensions/

## 未找到

- Meta / Horizon OS 关于 Quest OpenXR 合成层默认行序的官方说明。
- 本地 Meta + OpenXR 全库检索无 origin / flip / ImageLayout 的 Quest 行序页；Meta 只有 PC SDK 的 ovrLayerFlag_TextureOriginAtBottomLeft，不能外推到 Quest OpenXR。
  - https://developers.meta.com/vr/documentation/native/pc/dg-render/

## 对 Q1 的处置

- 保留规范语义：VERTICAL_FLIP 是选择性覆盖，不是“必须挂”。
- 删除“Quest 默认 bottom-left、必须 VERTICAL_FLIP”这类断言；Meta 未公开该行为。
- 项目侧只能用 GPU capture / 棋盘格实测判断，属于外部仓库证据，不计入知识库 pass。

Q1 保持 partial；这是“官方无来源”，不是抓取遗漏。

## 项目证据复核

2026-12-04 已只读复核 <external-verification-repo>：vr_panel.c:1189-1202、:270-278 与 docs/platform/PICO-面板翻转-定案.md:60-81 均存在，行号一致；但项目实践不能替代 Meta 官方行序说明。
