<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="ParityXR：本地优先的 XR 文档检索，通过 MCP 提供" width="100%">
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
  <strong>本地优先的 XR 文档检索，通过 MCP 提供。</strong><br>
  SQLite FTS5 · 四个命名空间 · 六个工具 · stdio 与 Streamable HTTP
</p>

ParityXR 在本机索引 XR 开发文档，并通过 Model Context Protocol 提供检索。Meta、
PICO、Khronos OpenXR、Android 的结果分别放在独立命名空间，跨平台回答可以逐项
引用依据，而不是混在一起。

npm 包内含一份 **单文档 OpenXR 起始索引**（CC-BY-4.0），安装后即可搜索 OpenXR。
完整 5,965 篇快照只在本地构建，不再分发。

> **发布状态：** 已发布到 npm：[`parityxr`](https://www.npmjs.com/package/parityxr)。
> 包内含 OpenXR 起始索引；完整本地语料用 `PARITYXR_INDEX` 指定。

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

| 工具 | 用途 | 参数 |
|---|---|---|
| `docs_search` | 搜索全部命名空间。 | `query`、`namespace`、`engine`、`version`、`limit` |
| `meta_docs_search` | 只搜 `meta`。 | `query`、`engine`、`version`、`limit` |
| `pico_docs_search` | 只搜 `pico`。 | `query`、`engine`、`version`、`limit` |
| `openxr_docs_search` | 只搜 `openxr`。 | `query`、`engine`、`version`、`limit` |
| `docs_fetch` | 按 id、path 或 URL 取完整文档。 | `key` |
| `docs_stats` | 按命名空间和引擎统计。 | 无 |

`limit` 默认 8，最大 20。`engine` 和 `version` 是精确匹配。完整 schema、返回结构
和错误行为见 [docs/reference/tools.md](docs/reference/tools.md)。

典型回答流程是搜索、取原文、引用：

1. `docs_search("surface swapchain must be zero", namespace="openxr", limit=5)`
2. `docs_fetch("<id-from-search>")`
3. 使用返回的标题、URL、命名空间和版本作答。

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
data/             随包 OpenXR 起始索引与来源记录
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
