# Q15 复跑调研（官方边界）

## 判定

**partial（知识库侧）**：成对声明有官方示例；缺 feature 的后果只在 Passthrough/Hand Tracking 有原文；RENDER_MODEL 专属日志无官方来源。

## 已确认

- Virtual Keyboard / RENDER_MODEL 成对声明：
  - https://developers.meta.com/vr/documentation/native/android/mobile-openxr-virtual-keyboard-integration/
  - 原文（manifest 示例）："<uses-feature android:name="com.oculus.feature.RENDER_MODEL" android:required="true" /><uses-permission android:name="com.oculus.permission.RENDER_MODEL" />"
- Passthrough：缺 feature ⇒ 扩展不启用：
  - https://developers.meta.com/vr/documentation/native/android/mobile-passthrough/
  - 原文："The passthrough OpenXR extensions will not enable if this feature flag is not set in the manifest file."
- Hand Tracking：缺 flags ⇒ 设备不枚举：
  - https://developers.meta.com/vr/documentation/native/android/mobile-hand-tracking/
  - 原文："Apps that do not specify these flags will not see hand devices enumerated."

## 未找到

- 加载器日志 "skipping extension=XR_FB_render_model due to: missing uses-feature / uses-permission string…" 的官方原文。
- “缺任一条 ⇒ 函数指针全 NULL”的官方原句；这属于实现推断/项目证据。

## 处置

audit 已改为：可引用官方成对声明与 Passthrough/Hand Tracking 的因果边界；skipping extension 日志和函数指针全 NULL 不算知识库 pass 条件，留给项目侧验证。

## 项目证据复核

2026-12-04 已只读复核 <external-verification-repo>：AndroidManifest.xml:12-23 存在（uses-feature:20、uses-permission:23）；仓库内没有原始 skipping extension 日志，只有注释与构建产物，因此该日志仍不能作为官方结论。
