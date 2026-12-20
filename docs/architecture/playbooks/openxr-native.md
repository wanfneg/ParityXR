# Playbook: OpenXR Native

## 适用

- 需要最大控制权：自定义渲染、合成层、媒体管线、引擎外集成。
- 团队有 C/C++ 与 Android NDK 能力。
- 目标 PICO + Quest 同包，且不希望被引擎的 XR 插件绑定。
- 需要直接使用厂商扩展（KHR / BD / FB / META）。

## 不适用

- 团队只熟 C#，且内容/交互复杂、需要快速迭代。
- 主要目标是做 UI 为主的空间应用，PICO Spatial 可能更直接。
- 需要大量现成资源/编辑器工作流。

## 最小架构

1. **Loader / Instance / Session**：加载器、实例创建、扩展枚举、会话状态机。
2. **Graphics binding**：GLES 或 Vulkan；与 Android Surface / 纹理互操作。
3. **Swapchain / Compositor layers**：投影层、quad 层、面板层、层排序与提交。
4. **Input**：action / binding、交互 profile、手柄/手势/眼动、失败降级。
5. **Lifecycle**：XR session 状态、Android 生命周期、前后台、错误重试。
6. **Manifest / 权限**：平台 feature、uses-permission、设备兼容声明。
7. **Build / Loader 打包**：ABI、预编译 loader、16 KB 页对齐等安装约束。

## 关键决策

- **API 版本 vs Loader 版本**：头文件版本、实例 apiVersion、预编译 loader 版本可以不同代；运行期能力靠扩展枚举 + xrGetInstanceProcAddr 动态解析。
- **扩展策略**：先枚举再启用；未启用的扩展函数不可调用；函数指针为空要降级。
- **合成层策略**：投影层 + quad 层 + 平台特有层的顺序、格式、翻转、alpha。
- **Android Surface Swapchain**：用于把 Android 窗口/面板作为合成层；创建字段、销毁路径、acquire 语义必须按扩展规范。
- **同包策略**：PICO/Quest 共存的 manifest、权限、runtime 判据、能力探测。

## 平台差异（案例，需官方复核）

以下来自一个外部项目的实测记录，作为“高风险差异”案例，不是通用结论：

- 合成层垂直翻转的判据可能取决于运行时长名，而不是扩展是否存在；Quest 与 PICO 可能相反。
- 交互 profile 的归属与返回码在不同 runtime 上不同；绑定成功返回 0 不代表真正绑定。
- manifest 的 feature / permission 在 Quest 与 PICO 上并不对称。
- 输出结构体的 next 指针、数组清零等细节可能触发平台特有崩溃。

每条差异在写入知识库前，必须用 Khronos 规范 + PICO/Meta 官方文档复核，并标注平台与运行时版本。

## 必查来源

- Khronos OpenXR Specification 与 Extension Registry（openxr 命名空间）。
- PICO 开发者平台：/document/native/（中文；语料包含多个版本，检索时以返回的 version 为准）。
- Meta Quest 原生 OpenXR 文档（meta 命名空间）。
- 项目实际使用的 SDK/loader 版本说明。

## 迁移成本

- Unity → OpenXR native：资源管线、UI、输入、媒体、构建与商店接入都要重做；越晚迁移成本越高。
- 一旦选了平台特有扩展作为核心路径，回退到标准路径可能要求重写合成层或输入层。
- 建议先做“最小可运行帧循环 + 一个合成层 + 一个输入 action”的纵向切片，再扩功能。

## 未决问题

- 目标平台/设备/系统版本？
- 是否需要同包？PICO/Quest 的 manifest 如何合并？
- loader 版本与 16 KB 页对齐要求？
- 哪些扩展是硬依赖，哪些可降级？
