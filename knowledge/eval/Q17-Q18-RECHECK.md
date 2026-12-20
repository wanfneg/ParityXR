# Q17/Q18 复跑验收（2026-12-04，补源后）

## 环境

- 当前会话直连工具：`mcp__parityxr-knowledge__*`
- `docs_stats`：total 5,962（meta 2,726 / pico 732 / openxr 2,500 / android 4）
- 方法：`docs_search` 定位 → `docs_fetch` 读原文；未用 shell、未改 corpus/index 之外的正文。
- 本次新增：Khronos OpenXR SDK 1.1.48 release notes（`openxr:releases/OpenXR-SDK-1.1.48`）。

## Q17：Quest BLE 扫描不到设备，权限侧最可能缺什么？

**判定：pass（知识库侧）**

### 官方依据

- Android 12+ 扫描 BLE 外设需要 `BLUETOOTH_SCAN` 运行时权限。
  - android · https://developer.android.com/develop/connectivity/bluetooth/bt-permissions?hl=en
  - 原文："If your app looks for Bluetooth devices, such as BLE peripherals, declare the BLUETOOTH_SCAN permission."
- 目标 Android 11 或更低时，需要 `BLUETOOTH` + `ACCESS_FINE_LOCATION`；Android 8.0+ 也可用 CompanionDeviceManager 免定位权限扫描。
  - 同页原文："If your app targets Android 11 (API level 30) or lower, declare the following permissions... BLUETOOTH is necessary... ACCESS_FINE_LOCATION is necessary because, on Android 11 and lower, a Bluetooth scan could potentially be used to gather information about the location of the user."
  - 原文："On devices that run Android 8.0 or higher, you can use the CompanionDeviceManager to perform a scan of nearby companion devices on behalf of your app without requiring the location permission."
- 旧版 Bluetooth 权限声明设置 `android:maxSdkVersion="30"`。
  - 原文："For your legacy Bluetooth-related permission declarations, set android:maxSdkVersion to 30."
- 扫描结果用于推导物理位置时必须声明 `ACCESS_FINE_LOCATION`；否则可用 `neverForLocation` 强断言。
  - 原文："If your app uses Bluetooth scan results to derive physical location, declare the ACCESS_FINE_LOCATION permission."
- Meta 定位页要求 COARSE 常驻声明，FINE 按需声明，并把两者放在同一次运行时请求中。
  - meta · https://developers.meta.com/vr/documentation/native/android/move-location/
  - 原文："Use android.permission.ACCESS_COARSE_LOCATION if your app needs approximate location information. Use android.permission.ACCESS_FINE_LOCATION if your app needs precise location information."
  - 原文："avoid requesting the ACCESS_FINE_LOCATION permission in isolation. Instead, make a single runtime request for the ACCESS_FINE_LOCATION and ACCESS_COARSE_LOCATION permissions."
- `POST_NOTIFICATIONS` 是 Android 13+ 的通知运行时权限，不是 BLE 扫描权限；BLE 权限页没有把它列为扫描门禁。
  - android · https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en
  - 原文："Android 13 (API level 33) and higher supports a runtime permission for sending non-exempt... notifications from an app: POST_NOTIFICATIONS."

### 结论

Quest 上 BLE 扫不到设备，权限侧优先检查：

1. Android 12+：`BLUETOOTH_SCAN` 是否声明并在运行时授权；
2. Android 11 及以下：`BLUETOOTH` + `ACCESS_FINE_LOCATION` 是否声明并授权；
3. 扫描结果是否被用于定位；若是，保留 `ACCESS_FINE_LOCATION`，否则用 `neverForLocation` 并给旧权限加 `maxSdkVersion="30"`；
4. `POST_NOTIFICATIONS` 与扫描无关，不应作为 BLE 门禁。

## Q18：预编译 libopenxr_loader.so 怎么装到 Android 15+？

**判定：pass（知识库侧）**

### 官方依据

- Android 15 起 AOSP 支持 16 KB 页设备；使用 NDK 库需要为 16 KB 重建。
  - android · https://developer.android.com/guide/practices/page-sizes?hl=en
  - 原文："Beginning with Android 15, AOSP supports devices that are configured to use a page size of 16 KB (16 KB devices). If your app uses any NDK libraries, either directly or indirectly through an SDK, then you will need to rebuild your app for it to work on these 16 KB devices."
- ELF LOAD 段 `p_align` 不能小于 `2**14`（0x4000）。
  - 原文："Check the output lines to ensure that the load segments don't have values less than 2**14. If any load segments are 2**13, 2**12, or lower values, you'll need to update the packaging for those libraries, then recompile your app and retest."
- APK 需要 16 KB zip 对齐：
  - 原文："zipalign -v -c -P 16 4 APK_NAME.apk"
  - 原文："16 KB devices require apps that ship with uncompressed shared libraries to align them on a 16 KB zip-aligned boundary."
- Khronos OpenXR SDK 1.1.48（2025-06-03）开始为 Android 构建启用 16KB 页：
  - openxr · https://github.com/KhronosGroup/OpenXR-SDK/releases/tag/release-1.1.48
  - 原文："This release makes a switch to 16KB page sizes for Android, to improve compatibility of the loader binaries..."
  - 原文："Enable 16KB page sizes when building for Android, required for targeting Android 15+."

### 结论

预编译 `libopenxr_loader.so` 要满足：

1. 由支持 16 KB 的构建产出（OpenXR SDK 1.1.48+ 已启用 16KB 页）；
2. ELF LOAD 段 `p_align >= 0x4000`；
3. APK 中未压缩 .so 做 16 KB zipalign；
4. 构建期扫描段对齐并失败，是有效的防回退措施。

项目证据仍来自 `<external-verification-repo>`，本工作区未读取该仓库；知识库侧结论已闭环。

## 验收表

| 题 | 原判定 | 复跑判定 | 说明 |
|---|---|---|---|
| Q17 | partial/low | **pass** | Android 12+/11- 权限链、maxSdkVersion、Meta COARSE/FINE、POST_NOTIFICATIONS 边界均有原文 |
| Q18 | no/low | **pass** | Android 16 KB / p_align / zipalign + Khronos 1.1.48 release notes 均有原文 |

知识库侧 Q17/Q18 关闭；项目侧实现仍建议在 <external-verification-repo> 中复核。
