# ParityXR

[![CI](https://github.com/wanfneg/ParityXR/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/wanfneg/ParityXR/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22.13-339933.svg)](package.json)

**本地优先的 VR/XR 文档 MCP 知识服务。** ParityXR 把 Meta Horizon OS、PICO、
Khronos OpenXR、Android 以及部分官方 GitHub 文档索引到 SQLite FTS5 数据库，
再通过 stdio 或 Streamable HTTP 暴露六个 MCP 工具。

> **发布状态：** `0.1.0` 源码预览。npm 包元数据和发布检查已准备好，但
> `parityxr` 尚未发布到 npm。目前请从源码安装。

## 为什么用 ParityXR

- **本地、可检查。** 搜索在本地 SQLite 索引上执行，不依赖托管服务。
- **命名空间清晰。** 结果按 `meta`、`pico`、`openxr`、`android` 分开，跨平台
  回答可以分别引用各平台依据。
- **先搜索、再取原文。** `docs_search` 返回排序片段，`docs_fetch` 返回完整本地
  正文，用于确认 API 行为细节。
- **传输方式灵活。** 可直接使用 stdio server，也可启动 Streamable HTTP server
  并通过可选的 `fold` 网关接入。
- **数据边界明确。** 仓库只分发工具和元数据目录，不分发上游文档正文。详见
  [ATTRIBUTION.md](ATTRIBUTION.md)。

## 功能

- 六个 MCP 工具：`docs_search`、`meta_docs_search`、`pico_docs_search`、
  `openxr_docs_search`、`docs_fetch`、`docs_stats`。
- SQLite FTS5 检索，trigram 分词与 BM25 排序。
- 四个数据命名空间：`meta`、`pico`、`openxr`、`android`。
- `engine` 和 `version` 精确匹配过滤。
- stdio 与 Streamable HTTP（仅 POST `/mcp`）两种传输。
- 可选的 `fold` 网关联邦；Meta/PICO shim 可选且不随仓库提供。
- OpenXR、PICO、GitHub、Android 语料导入与审计工具。
- 可在 CI 和本地直接运行的合成 fixture。

## 架构

```text
MCP 客户端（Claude Desktop、Cursor、VS Code 等）
        |
        +-- stdio ------------------------------------+
        |                                             |
        +-- Streamable HTTP :8093/mcp --> knowledge --+
                                                      |
                                              SQLite FTS5 索引
                                                      ^
                                                      |
                                      清单 + 本地语料
                                      （本地构建，不随仓库分发）

可选：
MCP 客户端 --> fold 网关 :8080/mcp --> knowledge :8093/mcp
                                   --> Meta shim  :8091/mcp
                                   --> PICO shim  :8092/mcp
```

仓库不包含 `fold`、`fold-stdio`、Meta/PICO shim、上游文档正文、上游清单或
预构建索引。

## 环境要求

- Node.js **22.13 或更高版本**（索引使用内置 `node:sqlite`）。
- 已有 ParityXR SQLite 索引，或本地语料与清单用于构建索引。
- 可选：`fold` 二进制，用于网关联邦。
- 可选：`fold-stdio`、`metavr`、`pico-cli`，用于 Meta/PICO 上游 shim。当前仓库
  在 Windows 上不提供这套 shim 路径。

## 安装

### 从源码安装（当前推荐）

```bash
git clone https://github.com/wanfneg/ParityXR.git
cd ParityXR
npm ci
```

### npm

包已准备好发布，但尚未上架。发布后可以：

```bash
npm install -g parityxr
# 或
npx -y parityxr --help
```

## 数据准备

ParityXR 只带**代码和元数据**，不带文档语料。新克隆没有索引。二选一：

### 1. 使用合成 fixture 试用（源码检出）

```bash
npm run build:fixture
node knowledge/search.mjs --index test/fixtures/index.sqlite "sample fixture"
```

这会用 `test/fixtures/` 构建一个四文档索引，应为每个命名空间返回一条结果。

### 2. 用自己的语料构建

把清单和语料放到清单引用的路径，然后：

```bash
node knowledge/build-index.mjs --manifest <manifest.jsonl> --out <index.sqlite>
```

清单格式和本地语料政策见 [docs/reference/corpus.md](docs/reference/corpus.md)。
仓库不再分发上游文档，详见 [ATTRIBUTION.md](ATTRIBUTION.md)。

## 快速开始

### stdio MCP server

```bash
node knowledge/mcp-server.mjs --index test/fixtures/index.sqlite
```

进程通过 stdin/stdout 交换按行分隔的 JSON-RPC，通常由 MCP 客户端启动。典型
客户端配置：

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"],
      "env": {
        "PARITYXR_INDEX": "/absolute/path/to/ParityXR/test/fixtures/index.sqlite"
      }
    }
  }
}
```

Claude Desktop、Cursor、VS Code 和 HTTP 示例见
[docs/mcp-clients.zh-CN.md](docs/mcp-clients.zh-CN.md)。

### 直接启动 HTTP server

PowerShell：

```powershell
$env:PARITYXR_INDEX = "test/fixtures/index.sqlite"
$env:PARITYXR_AUTH_TOKEN = "replace-with-a-secret"
node knowledge/http-server.mjs --port 8093
```

bash/zsh：

```bash
PARITYXR_INDEX=test/fixtures/index.sqlite \
PARITYXR_AUTH_TOKEN=replace-with-a-secret \
node knowledge/http-server.mjs --port 8093
```

端点：`http://127.0.0.1:8093/mcp`。健康检查：
`http://127.0.0.1:8093/health`。

HTTP server 默认只绑定回环地址。`PARITYXR_AUTH_TOKEN` 只保护 `POST /mcp`，
不保护 `/health`，也不由 `fold` 网关强制执行。

### CLI 检索

```bash
node knowledge/search.mjs --index test/fixtures/index.sqlite "sample fixture" --limit 4
```

## 使用示例

典型回答流程是搜索、取原文、再引用：

1. `docs_search("surface swapchain must be zero", namespace="openxr", limit=5)`
2. `docs_fetch("<id-from-search>")`
3. 使用返回的标题、URL 和版本作答。

MCP server 不会编造引用：`docs_search` 返回 `url`、`namespace`、`engine`、
`version`，`docs_fetch` 返回本地原文。

## 工具

| 工具 | 用途 | 主要参数 |
|---|---|---|
| `docs_search` | 搜索全部四个命名空间。 | `query`、`namespace`、`engine`、`version`、`limit` |
| `meta_docs_search` | 只搜索 `meta`。 | `query`、`engine`、`version`、`limit` |
| `pico_docs_search` | 只搜索 `pico`。 | `query`、`engine`、`version`、`limit` |
| `openxr_docs_search` | 只搜索 `openxr`。 | `query`、`engine`、`version`、`limit` |
| `docs_fetch` | 按 id、path 或 URL 取完整文档。 | `key` |
| `docs_stats` | 按命名空间和引擎统计。 | 无 |

`limit` 默认 8，最大 20。`engine` 和 `version` 是精确匹配，不是通配符。完整
schema、返回结构和错误行为见 [docs/reference/tools.md](docs/reference/tools.md)。

通过可选的 `fold` 网关时，同一组工具名会变成 `vr__docs_search`、
`vr__meta_docs_search`、`vr__pico_docs_search`、`vr__openxr_docs_search`、
`vr__docs_fetch`、`vr__docs_stats`。

## 配置

| 变量 | 默认值 | 作用域 |
|---|---|---|
| `PARITYXR_INDEX` | `knowledge/index.sqlite` | 两个 knowledge server。 |
| `PARITYXR_HOST` | `127.0.0.1` | HTTP server 绑定地址。 |
| `PARITYXR_PORT` | `8093` | HTTP server 端口。 |
| `PARITYXR_AUTH_TOKEN` | 空（关闭） | 直接 HTTP server 的 `POST /mcp` Bearer token。 |
| `PARITYXR_CORS_ORIGIN` | 空 | 可选 CORS 响应来源。 |
| `PARITYXR_MAX_BODY_BYTES` | `8388608` | HTTP 请求体上限。 |

完整列表（含网关和启动脚本变量）见
[docs/reference/configuration.md](docs/reference/configuration.md)。

## 语料状态

快照：**5,965 篇**（2026-12-20）。

| 来源 | 文档数 |
|---|---:|
| Meta Horizon OS 文档 | 2,209 |
| PICO 开发者文档 | 400 |
| Khronos OpenXR（章节、man pages、notes） | 2,499 |
| 官方 GitHub 仓库 | 851 |
| Android 平台文档 | 4 |
| 其他（Godot、WebSpatial） | 2 |
| **合计** | **5,965** |

索引命名空间与来源不同，因为 GitHub 条目会归入命名空间：`meta` 2,726 /
`pico` 735 / `openxr` 2,500 / `android` 4。语料状态、已知缺口和数据政策见
[docs/reference/corpus.md](docs/reference/corpus.md)。

## 项目结构

```text
knowledge/        MCP server、SQLite 索引、搜索、抓取脚本、目录与记录
scripts/          启动、验证、fixture 测试、发布检查
docs/             客户端指南、参考、架构、发布说明
test/fixtures/    CI 与示例使用的合成 fixture
skills/           可选的 agent skill 定义
dsh/              可选的 DSH 客户端片段
```

## 开发与测试

> 以下命令适用于源码检出。npm 包只包含运行时、文档和目录元数据，不包含测试
> 脚本或 fixture。

| 命令 | 作用 |
|---|---|
| `npm run check` | 语法检查与相对 Markdown 链接检查。 |
| `npm test` | 构建并测试合成 fixture，不需要语料。 |
| `npm run test:corpus` | 四个完整语料集成测试（需要 `knowledge/index.sqlite`）。 |
| `npm run build:fixture` | 重建 `test/fixtures/index.sqlite`。 |
| `npm run verify:distribution` | 断言 npm 包不含语料、清单或索引。 |
| `node knowledge/build-index.mjs` | 从本地清单构建完整索引。 |
| `node knowledge/audit-integrity.mjs` | 校验清单哈希与孤儿文件。 |
| `npm run start:mcp:http` | 启动 HTTP MCP server。 |
| `npm run start:knowledge` | 启动 knowledge 服务与 `fold` 网关（需要 `fold`）。 |

CI 在 Node 22.x 和 24.x 上运行。开发流程和语料规则见
[CONTRIBUTING.md](CONTRIBUTING.md)。

## 数据、许可与归属

- 项目代码使用 [Apache License 2.0](LICENSE)。
- 上游文档仍受各自条款约束。语料和索引是本地构建产物，不再分发。
- 可分发的链接目录只包含元数据。
- 各来源的归属和 store/link-only 政策见 [ATTRIBUTION.md](ATTRIBUTION.md)。

## 贡献

欢迎提交 issue 和 pull request。参与前请阅读
[CONTRIBUTING.md](CONTRIBUTING.md) 与 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。

## 许可证

Apache-2.0。见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。

## 致谢

ParityXR 索引由 Meta、PICO、The Khronos Group、Android、Godot、WebSpatial 以及
官方 GitHub 仓库发布的文档。其作者和维护者保留文档的全部权利。详见
[ATTRIBUTION.md](ATTRIBUTION.md)。
