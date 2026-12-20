# MCP 客户端接入

ParityXR 是标准 MCP server，不依赖特定客户端。

有三种接入路径：

| 路径 | 端点 | 说明 |
|---|---|---|
| 直接 stdio | `knowledge/mcp-server.mjs` | 推荐。无端口、无网关。 |
| 直接 Streamable HTTP | `http://127.0.0.1:8093/mcp` | 仅 POST；可选 Bearer token。 |
| 可选 fold 网关 | `http://127.0.0.1:8080/mcp` | 需要外部 `fold` 二进制；暴露 `vr__*` 工具。 |

## 前置条件

- Node.js 22.13 或更高版本。
- 一个 ParityXR SQLite 索引。仓库不随附索引。

快速试用可先构建合成 fixture（仅限源码检出）：

```bash
npm run build:fixture
```

真实语料请用自己的清单和语料构建索引：

```bash
node knowledge/build-index.mjs --manifest <manifest.jsonl> --out <index.sqlite>
```

索引路径可用 `--index` 或 `PARITYXR_INDEX` 指定。默认是 server 入口旁边的
`knowledge/index.sqlite`。

## 工具名

server 暴露六个不带前缀的工具：

```text
docs_search
meta_docs_search
pico_docs_search
openxr_docs_search
docs_fetch
docs_stats
```

客户端可能自行加前缀。例如使用 `serverInfo.name`（`parityxr`）的客户端可能显示
`mcp__parityxr__docs_search`。经可选 `fold` 网关时，工具名为
`vr__docs_search`、`vr__meta_docs_search`、`vr__pico_docs_search`、
`vr__openxr_docs_search`、`vr__docs_fetch`、`vr__docs_stats`。

## Claude Desktop

配置文件：

- Windows：`%APPDATA%\Claude\claude_desktop_config.json`
- macOS：`~/Library/Application Support/Claude/claude_desktop_config.json`
- Linux：`~/.config/Claude/claude_desktop_config.json`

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

保存后完全退出并重启客户端。

## Cursor

项目级 `.cursor/mcp.json`：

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

## VS Code

项目级 `.vscode/mcp.json` 使用 `servers` 对象：

```json
{
  "servers": {
    "parityxr": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"],
      "env": {
        "PARITYXR_INDEX": "/absolute/path/to/ParityXR/test/fixtures/index.sqlite"
      }
    }
  }
}
```

## 任意 stdio 客户端

```text
command: node
args:    ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
env:     PARITYXR_INDEX=/absolute/path/to/ParityXR/test/fixtures/index.sqlite
```

server 从 stdin 读取按行分隔的 JSON-RPC，把响应写到 stdout，诊断信息写到
stderr。

## 直接 Streamable HTTP

本地测试可不设 token，仅绑定回环：

```bash
node knowledge/http-server.mjs --index test/fixtures/index.sqlite --port 8093
```

带 Bearer token：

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

客户端配置：

```json
{
  "mcpServers": {
    "parityxr": {
      "url": "http://127.0.0.1:8093/mcp",
      "headers": {
        "Authorization": "Bearer replace-with-a-secret"
      }
    }
  }
}
```

健康检查：

```bash
curl http://127.0.0.1:8093/health
```

`GET /health` 不鉴权，会返回文档数量。`PARITYXR_AUTH_TOKEN` 只保护
`POST /mcp`，不保护 `/health`，也不由 `fold` 强制执行。

HTTP 传输通过 `POST /mcp` 接收 JSON-RPC。`GET /mcp` 的 Server-Sent Events
未启用（返回 `405`）。

## 可选 fold 网关

`fold` 是外部 Go 二进制，本项目不包含。先启动 knowledge HTTP server，再把
`fold` 指向它。

仓库提供了仅 knowledge 上游的 `fold.knowledge.json`：

```json
{
  "upstreams": [
    {
      "id": "knowledge",
      "url": "http://127.0.0.1:8093/mcp",
      "namespace": "vr"
    }
  ]
}
```

使用自己的 `fold` 二进制启动：

```bash
fold --config fold.knowledge.json --port 8080
```

客户端配置：

```json
{
  "mcpServers": {
    "parityxr-gateway": {
      "url": "http://127.0.0.1:8080/mcp"
    }
  }
}
```

网关鉴权由它自己的配置决定。`PARITYXR_AUTH_TOKEN` 不会被 `fold` 转发或执行。

仓库的 `fold.config.json` 还包含 8091/8092 上可选的 Meta、PICO 上游。这些 shim
需要 `fold-stdio`、`metavr`、`pico-cli`，属于可选路径，当前 Windows 上不可用。
上游不可用时，网关仍暴露六个 `vr__*` knowledge 工具。

## npm 包

npm 包已准备好发布，但尚未上架。首次发布后，stdio 配置可以写成：

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "npx",
      "args": ["-y", "parityxr"],
      "env": {
        "PARITYXR_INDEX": "/absolute/path/to/index.sqlite"
      }
    }
  }
}
```

包不包含索引。请把 `PARITYXR_INDEX`（或 `--index`）指向你自己构建或另行获取的
索引。

## 安全提示

- 除非前面有带鉴权的反向代理，否则 HTTP server 应只绑定 `127.0.0.1`。
- 不要使用示例 token `change-me`。
- `PARITYXR_CORS_ORIGIN` 不是鉴权边界。
- 完整部署模型见 [SECURITY.md](../SECURITY.md)。
