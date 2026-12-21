<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="ParityXR：本地优先的 VR 开发知识网关，通过 MCP 提供" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/wanfneg/ParityXR/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wanfneg/ParityXR/ci.yml?branch=main&style=flat-square&label=CI" alt="CI 状态"></a>
  <a href="https://www.npmjs.com/package/parityxr"><img src="https://img.shields.io/npm/v/parityxr?style=flat-square&labelColor=101820&color=1F5EFF" alt="npm 版本"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-1F5EFF?style=flat-square" alt="Apache-2.0 许可证"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/node-%3E%3D22.13-101820?style=flat-square" alt="Node.js 22.13 或更高"></a>
  <a href="https://modelcontextprotocol.io"><img src="https://img.shields.io/badge/MCP-2026--07--28-D9902F?style=flat-square" alt="MCP 协议 2026-07-28"></a>
</p>

<p align="center">
  <strong>本地优先的 VR 开发知识网关。通过 MCP 检索、规划与排障。</strong><br>
  SQLite FTS5 · 20 个工具 · 本地语料 + 官方工具路由
</p>

ParityXR 是面向 VR/XR 软件与游戏开发的本地优先知识网关。它在本机索引 Meta、
PICO、Khronos OpenXR、Android 文档，并把各平台放在独立命名空间，跨平台回答可以
逐项引用依据，而不是混在一起。

它还暴露 14 个 **VR 开发工具**：7 个决策框架（架构与引擎选择、能力调研、方案对比、
阶段检查、故障排查、版本兼容与迁移），以及 7 个官方工具控制面工具（工具链状态、
任务级实现指引、安装/使用指南、结论验证、官方学习路径、项目审计、安装自检）。能力与兼容性
结果会明确标记为 `check-docs` 或 `verify`，返回检查项、待确认问题、本地证据、
官方工具路由和 `nextTools`，而不是假装知道你的目标设备。

npm 包内含一份 **单文档 OpenXR 起始索引**（CC-BY-4.0），安装后即可搜索 OpenXR。
完整 5,965 篇是本地构建产物，不再分发；npm 用户在没有完整索引时实际使用的是
起始索引。用户自备的 `visionOS-Reference` 目录可作为可选 `visionos` 命名空间导入；
见 [docs/reference/visionos.md](docs/reference/visionos.md)。

> **发布状态：** [`parityxr`](https://www.npmjs.com/package/parityxr) 已在 npm 发布
> **0.3.0**。该版本新增官方工具链路由与验证、游戏工作流、MCP prompts、
> `vr_doctor` 和可选 visionOS 参考导入；变更见 [CHANGELOG](CHANGELOG.md)。
> 包内含 OpenXR 起始索引；完整本地语料用 `PARITYXR_INDEX` 指定。

## 官方工具优先

ParityXR 是控制面，不替代厂商工具。它把任务路由到官方工具，并记录还缺什么验证：

| 任务 | 官方来源 |
|---|---|
| Meta 文档、Quest 设备、logcat、截图、Perfetto、商店检查 | [`metavr`](https://developers.meta.com/vr/essentials/metavr-install/) |
| PICO 知识图谱、模拟器、设备、应用、性能 | [`pico-cli` / `pico-dev-knowledge`](https://developer.picoxr.com/document/pico-cli/) |
| Unity 场景、资源、脚本、Editor 自动化 | [Unity MCP](https://docs.unity3d.com/Packages/com.unity.ai.assistant@2.6/manual/integration/unity-mcp-get-started.html) |
| Unreal Editor 工具集、Blueprint、PCG、Niagara | [Unreal MCP](https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor) |
| WebXR 运行时、浏览器证据、IWSDK ECS | [IWSDK MCP](https://developers.meta.com/vr/documentation/iwsdk/ai/mcp-tools/) |
| visionOS 构建、SwiftUI/RealityKit、Simulator | [Xcode](https://developer.apple.com/documentation/visionos) |

先调用 `vr_toolchain` 和 `vr_verify`。官方工具未安装或未就绪时，工具会返回准确的
安装/重连命令，而不是静默编造答案。`docs/reference/official-tooling.md` 记录了
工具矩阵和 `fold`/stdio 限制。

## 快速开始

### 从 npm 安装

```bash
npx -y parityxr-search "xrCreateInstance" --limit 3
npx -y parityxr
```

搜索命令使用随包起始索引。`npx -y parityxr` 启动 stdio MCP server。如需 Meta、
PICO、Android 或完整快照，用 `PARITYXR_INDEX` 指向本地完整索引。

### 从源码安装

```bash
git clone https://github.com/wanfneg/ParityXR.git
cd ParityXR
npm ci
node knowledge/search.mjs --index data/openxr-starter.sqlite "xrCreateInstance" --limit 3
```

随包起始索引可以直接回答这个查询，不需要额外配置：

```text
query: xrCreateInstance

[1] OpenXR API Reference Pages  (openxr/spec 1.1)
    https://registry.khronos.org/OpenXR/specs/1.1/man/html/openxr.html
    ...xrCreateInstance(3) xrCreateKeyboardSpaceFB(3)...
```

### 作为 MCP server

```bash
node knowledge/mcp-server.mjs
```

当 `knowledge/index.sqlite` 不存在时，stdio server 使用随包起始索引。典型客户端
配置：

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
    }
  }
}
```

Claude Desktop、Cursor、VS Code、直接 HTTP 和可选 `fold` 网关见
[docs/mcp-clients.zh-CN.md](docs/mcp-clients.zh-CN.md)。

## 架构

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.svg">
    <img src="assets/architecture-light.svg" alt="ParityXR 架构：MCP 客户端经 stdio 或 HTTP 进入 knowledge 服务与 SQLite FTS5 索引，可选 fold 网关" width="100%">
  </picture>
</p>

knowledge 服务是无运行时依赖的 Node 进程，读取 SQLite FTS5 数据库。可选 `fold`
网关是外部 Go 二进制，不随仓库提供。Meta/PICO 上游 shim 也是可选项，默认
Windows 环境不提供。

## 索引内容

完整快照共 **5,965 篇**（2026-12-20）：

| 来源 | 文档数 |
|---|---:|
| Meta Horizon OS 文档 | 2,209 |
| PICO 开发者文档 | 400 |
| Khronos OpenXR 章节、man pages、notes | 2,499 |
| 官方 GitHub 仓库 | 851 |
| Android 平台文档 | 4 |
| Godot 与 WebSpatial | 2 |
| **合计** | **5,965** |

索引命名空间与来源不同，因为 GitHub 条目会归入命名空间：`meta` 2,726 /
`pico` 735 / `openxr` 2,500 / `android` 4。

**随包 OpenXR 起始索引**是独立的一份数据：1 篇文档，官方 OpenXR API Reference
Pages，CC-BY-4.0。它是 npm 包中唯一分发的文档正文。详见
[docs/reference/corpus.md](docs/reference/corpus.md) 与
[data/README.md](data/README.md)。

## 工具

### 文档工具

| 工具 | 用途 | 参数 |
|---|---|---|
| `docs_search` | 搜索全部命名空间。 | `query`、`namespace`、`engine`、`version`、`limit` |
| `meta_docs_search` | 只搜 `meta`。 | `query`、`engine`、`version`、`limit` |
| `pico_docs_search` | 只搜 `pico`。 | `query`、`engine`、`version`、`limit` |
| `openxr_docs_search` | 只搜 `openxr`。 | `query`、`engine`、`version`、`limit` |
| `docs_fetch` | 按 id、path 或 URL 取有上限的文档窗口。 | `key`、`maxChars`、`offset` |
| `docs_stats` | 按命名空间和引擎统计。 | 无 |

`limit` 默认 8，最大 20。`engine` 和 `version` 是精确匹配。完整 schema、返回结构
和错误行为见 [docs/reference/tools.md](docs/reference/tools.md)。

### VR 开发工具

| 工具 | 用途 | 参数 |
|---|---|---|
| `vr_plan` | 选择引擎/运行时，形成架构方案。 | `project`、`targetPlatforms`、`teamSkills`、`features`、`distribution`、`constraints` |
| `vr_capabilities` | 调研手部追踪、透视、锚点等能力。 | `feature`、`platform`、`engine` |
| `vr_compare` | 对比 Unity、Unreal、OpenXR native、PICO Spatial、WebXR、visionOS native、Godot。 | `options`、`dimensions` |
| `vr_checklist` | 获取输入、渲染、性能、舒适度、玩法、商店、QA、发布、visionOS 阶段检查。 | `stage`、`platform`、`engine` |
| `vr_troubleshoot` | 排查黑屏、崩溃、追踪丢失、卡顿、商店拒绝。 | `symptom`、`platform`、`engine`、`runtimeVersion` |
| `vr_compatibility` | 检查 OpenXR、PICO、Meta、Unity、Unreal、Android、visionOS/Xcode 版本关系。 | `component`、`version` |
| `vr_migration` | 规划引擎、平台、PC VR 与一体机之间的迁移。 | `from`、`to`、`scope` |

### 官方工具与验证工具

| 工具 | 用途 | 参数 |
|---|---|---|
| `vr_toolchain` | 检测 `metavr`、`pico-cli`、Unity/Unreal/IWSDK、adb、fold，并把任务路由到官方工具。 | `task`、`platform`、`engine`、`projectRoot`、`probe` |
| `vr_guide` | 把具体功能需求转成官方工具顺序、步骤、文档和验收点。 | `goal`、`platform`、`engine`、`stage`、`projectRoot`、`probe` |
| `vr_setup` | 返回官方工具的详细安装、连接、验证和使用步骤。 | `tool`、`platform`、`engine`、`client`、`projectRoot`、`probe` |
| `vr_verify` | 判断结论是否需要官方证据，返回应调用的官方工具和本地证据。 | `claim`、`platform`、`engine`、`version` |
| `vr_learn` | 返回平台/引擎的官方教程与安装顺序。 | `platform`、`engine`、`goal` |
| `vr_project_audit` | 读取 Unity、Unreal、PICO、Android、WebXR 项目标记，报告官方工具链缺口。 | `projectRoot`、`platform`、`engine` |
| `vr_doctor` | 诊断运行时、索引、工具/prompts、项目 MCP 配置和官方 CLI 就绪状态。 | `projectRoot`、`probe` |

这 14 个 VR 工具在 ParityXR 层全部只读，返回结构化的 `summary`、检查项或问题、
本地 `evidence`、官方工具路由和 `nextTools`。能力与兼容性结果会明确标记为
`check-docs` / `verify`，没有证据时不会断言平台支持。完整 schema 与示例见
[docs/reference/vr-tools.md](docs/reference/vr-tools.md)，官方工具安装/使用步骤和
`fold` 限制见 [docs/guides/official-tools.md](docs/guides/official-tools.md) 与
[docs/reference/official-tooling.md](docs/reference/official-tooling.md)。

典型文档回答流程是搜索、取原文、引用：

1. `docs_search("surface swapchain must be zero", namespace="openxr", limit=5)`
2. `docs_fetch("<id-from-search>")`
3. 使用返回的标题、URL、命名空间和版本作答。

典型 VR 开发流程先走官方工具链和验证：

1. `vr_toolchain(task="PICO 手部追踪项目", platform="pico")`
2. 工具缺失时调用 `vr_setup(tool="pico-cli")` 获取完整安装、连接、验证和使用步骤。
3. `vr_guide(goal="给 PICO Unity 项目加手部追踪", platform="pico", engine="unity")`
   获取实现顺序和验收点。
4. `vr_plan(project="手部追踪 VR 培训", targetPlatforms=["pico"])`
5. `vr_verify(claim="PICO 支持手部追踪", platform="pico")`
6. 调用返回的官方工具（`pico-dev-knowledge.query_graph`、`metavr.vr_docs_search`、
   Unity MCP、Unreal MCP 或 IWSDK）。
7. 官方工具不可用时才退回 `docs_search` + `docs_fetch`，并标记为待核实。

server 的 `initialize.instructions` 和每个工具描述都包含同样的路由规则，客户端
可以在开发类问题出现时主动调用，而不是等用户给出精确文档查询。支持 MCP prompts
的客户端还可以从 `vr-start`、`vr-implement`、`vr-debug`、`vr-ship` 或
`vr-verify` 开始；见 [docs/reference/prompts.md](docs/reference/prompts.md)。

## 配置

| 变量 | 默认值 | 作用 |
|---|---|---|
| `PARITYXR_INDEX` | 有完整索引则用之，否则用 OpenXR 起始索引 | 指定完整本地索引。 |
| `PARITYXR_HOST` | `127.0.0.1` | HTTP 绑定地址。 |
| `PARITYXR_PORT` | `8093` | HTTP 端口。 |
| `PARITYXR_AUTH_TOKEN` | 空 | `POST /mcp` 的可选 Bearer token。 |
| `PARITYXR_CORS_ORIGIN` | 空 | 可选 CORS 响应来源。 |
| `PARITYXR_MAX_BODY_BYTES` | `8388608` | HTTP 请求体上限。 |

完整列表、优先级、Docker 说明和 Windows 注意事项见
[docs/reference/configuration.md](docs/reference/configuration.md)。

## 数据与许可

- 项目代码使用 Apache-2.0，见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。
- 随包 OpenXR 起始索引使用 CC-BY-4.0，见 [data/README.md](data/README.md)。
- Meta、PICO、Android 等上游文档仍受各自条款约束。完整语料和索引是本地构建
  产物。
- 可分发的链接目录只包含元数据。
- 各来源归属和 store/link-only 政策见 [ATTRIBUTION.md](ATTRIBUTION.md)。

## 开发

| 命令 | 作用 |
|---|---|
| `npm run check` | 语法检查与相对 Markdown 链接检查。 |
| `npm test` | fixture stdio/HTTP 测试与起始索引完整性。 |
| `npm run test:corpus` | 四个完整语料集成测试；需要 `knowledge/index.sqlite`。 |
| `npm run build:starter` | 重建可分发的 OpenXR 起始索引。 |
| `npm run verify:distribution` | 断言 npm 包不含完整语料或清单。 |
| `node knowledge/build-index.mjs` | 从本地清单构建完整索引。 |
| `node knowledge/audit-integrity.mjs` | 校验清单哈希与孤儿文件。 |

CI 在 Node 22.x 与 24.x 上运行。测试不需要私有语料。开发流程和语料规则见
[CONTRIBUTING.md](CONTRIBUTING.md)。

## 项目结构

```text
knowledge/        MCP server、索引构建、搜索、抓取脚本、目录
data/             随包 OpenXR 起始索引、VR playbook、官方工具目录与来源记录
scripts/          启动、验证、fixture 与发布检查
docs/             客户端指南、参考、架构、发布说明
test/fixtures/    CI 使用的合成语料
skills/           可选的 agent skill 定义
```

## 贡献与安全

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [SECURITY.md](SECURITY.md)
- [CHANGELOG.md](CHANGELOG.md)

## 致谢

ParityXR 索引由 Meta、PICO、The Khronos Group、Android、Godot、WebSpatial 以及
官方 GitHub 仓库发布的文档。其作者和维护者保留文档的全部权利。详见
[ATTRIBUTION.md](ATTRIBUTION.md)。
