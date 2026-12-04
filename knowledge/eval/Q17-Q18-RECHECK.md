# Q17/Q18 复跑验收（2026-12-04）

## 环境

- 当前会话直连工具：`mcp__parityxr-knowledge__*`
- `docs_stats`：total 3,633（meta 2,726 / pico 624 / openxr 279 / android 4）
- 方法：`docs_search` 定位 → `docs_fetch` 读原文；未用 shell、未改 corpus/index。

## Q17：Quest BLE 扫描不到设备，权限侧最可能缺什么？

**判定：partial（比原 low 提升，但仍未全闭环）**

### 已由官方文档确认

- Android 12+ 扫描 BLE 外设需要 `BLUETOOTH_SCAN` 运行时权限。
  - 来源：android · https://developer.android.com/develop/connectivity/bluetooth/bt-permissions?hl=en
  - 原文："If your app looks for Bluetooth devices, such as BLE peripherals, declare the BLUETOOTH_SCAN permission."
- 旧版 Bluetooth 权限声明设置 `android:maxSdkVersion="30"`，避免 Android 12+ 继续请求旧权限。
  - 原文："For your legacy Bluetooth-related permission declarations, set android:maxSdkVersion to 30."
- 如果扫描结果用于推导物理位置，必须声明 `ACCESS_FINE_LOCATION`；否则可用 `neverForLocation` 强断言。
  - 原文："If your app uses Bluetooth scan results to derive physical location, declare the ACCESS_FINE_LOCATION permission."
  - 原文："Add the android:usesPermissionFlags attribute to your BLUETOOTH_SCAN permission declaration, and set this attribute's value to neverForLocation."
- Meta 的定位页要求 COARSE 常驻声明，FINE 仅在需要精确位置时声明，并把 FINE 与 COARSE 放在同一次运行时请求中。
  - 来源：meta · https://developers.meta.com/vr/documentation/native/android/move-location/
  - 原文："Use android.permission.ACCESS_COARSE_LOCATION if your app needs approximate location information. Use android.permission.ACCESS_FINE_LOCATION if your app needs precise location information."
  - 原文："avoid requesting the ACCESS_FINE_LOCATION permission in isolation. Instead, make a single runtime request for the ACCESS_FINE_LOCATION and ACCESS_COARSE_LOCATION permissions."

### 仍未命中

- Android 8.0/API 26–28 对 BLE 扫描的具体 location 权限差异，当前 Android 页只说明 API 26+ CDM 可用，未给旧版本完整矩阵；
- `POST_NOTIFICATIONS` 与 BLE 扫描门禁的关系，未找到直接原文。

**结论**：权限侧最可能缺的是 `BLUETOOTH_SCAN` 运行时授权；若目标版本较早或扫描用于定位，还要检查 `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION` 与 `maxSdkVersion` 组合。API 26–28 的精确语义和通知权限仍需补源。

## Q18：预编译 libopenxr_loader.so 怎么装到 Android 15+？

**判定：partial（16 KB 对齐部分已可答；loader release notes 仍缺）**

### 已由官方文档确认

- Android 15 起 AOSP 支持 16 KB 页设备；使用 NDK 库的应用需要为 16 KB 重建。
  - 来源：android · https://developer.android.com/guide/practices/page-sizes?hl=en
  - 原文："Beginning with Android 15, AOSP supports devices that are configured to use a page size of 16 KB (16 KB devices). If your app uses any NDK libraries, either directly or indirectly through an SDK, then you will need to rebuild your app for it to work on these 16 KB devices."
- 检查 ELF LOAD 段的 `p_align`，不能小于 `2**14`（0x4000）。
  - 原文："Check the output lines to ensure that the load segments don't have values less than 2**14. If any load segments are 2**13, 2**12, or lower values, you'll need to update the packaging for those libraries, then recompile your app and retest."
- APK 还要做 16 KB zip 对齐：
  - 原文："zipalign -v -c -P 16 4 APK_NAME.apk"
  - 原文："16 KB devices require apps that ship with uncompressed shared libraries to align them on a 16 KB zip-aligned boundary."

### 仍缺

- Khronos OpenXR-SDK loader release notes：哪个 loader 版本修复了 16 KB 对齐，本地没有入库；
- 因此不能把“某版本起修复”写成规范结论。

**结论**：预编译 `libopenxr_loader.so` 至少要满足 ELF LOAD 段 `p_align >= 0x4000`，APK 再做 16 KB zipalign；项目的“构建期扫描段对齐并失败”是正确防线。loader 版本修复点仍需补 Khronos release notes。

## 验收表

| 题 | 原判定 | 复跑判定 | 说明 |
|---|---|---|---|
| Q17 | partial/low | **partial** | BLE/位置/maxSdkVersion 已补；API 26–28 与 POST_NOTIFICATIONS 未命中 |
| Q18 | no/low | **partial** | 16 KB/p_align/zipalign 已补；loader release notes 未入库 |

没有 fail；但两题都还不能标 pass。
