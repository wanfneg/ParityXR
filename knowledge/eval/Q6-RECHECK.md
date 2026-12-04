# Q6 复跑验收（枚举补源后）

## 判定

**pass（知识库侧）**

## 依据

- OpenXR · https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/extensions/fb/fb_render_model.adoc · 1.1.65
  - "The application must: call xrEnumerateRenderModelPathsFB to enumerate the valid render model paths that are supported by the runtime before calling xrGetRenderModelPropertiesFB."
  - "the runtime must: return XR_ERROR_PATH_INVALID if a path not given by xrEnumerateRenderModelPathsFB is used."
  - "If xrGetRenderModelPropertiesFB returns a success code of XR_RENDER_MODEL_UNAVAILABLE_FB and has a XrRenderModelPropertiesFB::modelKey of XR_NULL_RENDER_MODEL_KEY_FB, this indicates that the model for the device is unavailable."
  - "If no XrRenderModelCapabilitiesRequestFB is on the structure chain then the runtime should: treat it as if a value of XR_RENDER_MODEL_SUPPORTS_GLTF_2_0_SUBSET_1_BIT_FB was set."
- OpenXR · https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrRenderModelFlagBitsFB.html · 1.1.65
  - "static const XrRenderModelFlagsFB XR_RENDER_MODEL_SUPPORTS_GLTF_2_0_SUBSET_1_BIT_FB = 0x00000001;"
  - "static const XrRenderModelFlagsFB XR_RENDER_MODEL_SUPPORTS_GLTF_2_0_SUBSET_2_BIT_FB = 0x00000002;"

## 结论

调用顺序、PATH_INVALID、UNAVAILABLE/NULL key、SUBSET_1 默认、SUBSET_2 枚举值均已可引用；Q6 从 partial 升为 pass。唯一仍属项目侧的是实际调用代码，外部仓库未复核。
