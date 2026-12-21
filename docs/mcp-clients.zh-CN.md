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
- 不需要自备索引：源码检出和 npm 包都包含 `data/openxr-starter.sqlite`
  （1 篇文档，官方 OpenXR API Reference Pages，CC-BY-4.0）。
- 如需 Meta、PICO、Android 或完整语料，用 `--index` 或 `PARITYXR_INDEX` 指向
  完整索引。

用随包起始索引快速验证：

```bash
node knowledge/search.mjs --index data/openxr-starter.sqlite "xrCreateInstance" --limit 3
```

如需测试合成 fixture（仅限源码检出）：

```bash
npm run build:fixture
node knowledge/search.mjs --index test/fixtures/index.sqlite "sample fixture"
```

真实完整语料请用自己的清单和语料构建索引：

```bash
node knowledge/build-index.mjs --manifest <manifest.jsonl> --out <index.sqlite>
```

索引路径可用 `--index` 或 `PARITYXR_INDEX` 指定。两者都没有时，server 会优先
使用 `knowledge/index.sqlite`；不存在则使用随包的
`data/openxr-starter.sqlite`。

## 工具名

server 暴露 20 个不带前缀的工具：

```text
docs_search
meta_docs_search
pico_docs_search
openxr_docs_search
docs_fetch
docs_stats
vr_plan
vr_capabilities
vr_compare
vr_checklist
vr_troubleshoot
vr_compatibility
vr_migration
vr_toolchain
vr_guide
vr_setup
vr_verify
vr_learn
vr_project_audit
vr_doctor
```

客户端可能自行加前缀。例如使用 `serverInfo.name`（`parityxr`）的客户端可能显示
`mcp__parityxr__docs_search`。经可选 `fold` 网关时，每个工具会再加 `vr__`
命名空间前缀：文档工具为 `vr__docs_search` 到 `vr__docs_stats`，VR 开发工具为
`vr__vr_plan` 到 `vr__vr_doctor`。

## 官方 VR MCP 服务器

ParityXR 默认不代理厂商工具。需要设备、Editor 或运行时能力时，把官方 server
和 ParityXR 一起配置：

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "npx",
      "args": ["-y", "parityxr"]
    },
    "metavr": {
      "command": "npx",
      "args": ["-y", "metavr@latest", "mcp", "server"]
    }
  }
}
```

- `metavr`：先运行 `npx -y metavr@latest init`，或直接使用上面的 stdio 配置。
- PICO：先运行 `pico-cli setup`，再使用 `pico-cli knowledge server` 或已注册的
  `pico-dev-knowledge`。
- Unity：安装 `com.unity.ai.assistant`，在 Project Settings 启用 Unity MCP，
  并批准连接。
- Unreal：启用 Unreal MCP/All Toolsets，连接
  `http://127.0.0.1:8000/mcp`。
- WebXR/IWSDK：先 `iwsdk dev up`，再使用 `npx @iwsdk/cli mcp inspect` 和 IWSDK runtime server。
- visionOS：使用 Xcode、visionOS Simulator 和 Instruments。ParityXR 不假设存在
  Apple MCP server；可用 `scripts/import-visionos.mjs` 导入本地
  `visionOS-Reference`，然后搜索 `visionos` 命名空间。

可选 `fold` 网关不能直接拉起 stdio server，需要 `fold-stdio`；没有 sidecar 时
应直接配置官方 server。

客户端支持 MCP prompts 时，可用 `vr-start`、`vr-implement`、`vr-debug`、
`vr-ship`、`vr-verify` 作为工作流入口；见
[prompts.md](reference/prompts.md)。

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
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
    }
  }
}
```

保存后完全退出并重启客户端。本地 JSON 配置只支持 stdio；远程 MCP connector
必须是公网 HTTPS，不能直接填 loopback HTTP。

## Cursor

项目级 `.cursor/mcp.json`（或全局 `~/.cursor/mcp.json`）：

```json
{
  "mcpServers": {
    "parityxr": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
    }
  }
}
```

## VS Code

当前工作区格式是 `.mcp.json` + `mcpServers`：

```json
{
  "mcpServers": {
    "parityxr": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
    }
  }
}
```

`~/.copilot/mcp-config.json` 是用户级等价位置。旧的 `.vscode/mcp.json` +
`servers` 是已弃用的 Local-harness 格式，只在旧版编辑器需要时保留。

## Claude Code

项目 `.mcp.json`（需要交互式批准），或用户级 `~/.claude.json`：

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

HTTP 条目必须带 `"type": "http"`；只有 `url` 没有 `type` 会被跳过。
用 `claude mcp list` 或 `/mcp` 验证。

## Codex CLI

`~/.codex/config.toml`，或受信任项目的 `.codex/config.toml`：

```toml
[mcp_servers.parityxr]
command = "node"
args = ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
```

HTTP 使用 `url`；鉴权用 `bearer_token_env_var` 或 `http_headers`，不要用
通用 `headers`。用 `codex mcp list` 或 `/mcp` 验证。

## DSH

在 `~/.dsh/profiles/<profile>/cordis.patch.yml` 中加入：

```yaml
- insert:
    - id: mcp-parityxr
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: parityxr
        transport: stdio
        command: node
        args: ['/absolute/path/to/ParityXR/knowledge/mcp-server.mjs']
```

重启 DSH，用 `dsh web --dump-config` 验证。

## Android Studio

Android Studio 的 MCP 客户端只支持 HTTP，不支持 stdio。先启动 ParityXR HTTP
server，再在 Android Studio 配置目录的 `mcp.json` 中加入：

```json
{
  "mcpServers": {
    "parityxr": {
      "httpUrl": "http://127.0.0.1:8093/mcp"
    }
  }
}
```

只有旧版 SSE 端点才用 `url`。通过 Settings > Tools > AI > MCP Servers >
Add via JSON 添加；在聊天中输入 `/mcp` 查看工具。

## 任意 stdio 客户端

```text
command: node
args:    ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
```

未设置 `PARITYXR_INDEX` 时使用随包的 OpenXR 起始索引；需要完整本地语料时再
添加 `PARITYXR_INDEX=/absolute/path/to/index.sqlite`。

server 从 stdin 读取按行分隔的 JSON-RPC，把响应写到 stdout，诊断信息写到
stderr。

## 直接 Streamable HTTP

本地测试可不设 token，仅绑定回环：

```bash
node knowledge/http-server.mjs --port 8093
```

未设置 `PARITYXR_INDEX` 时使用随包的 OpenXR 起始索引。

带 Bearer token：

PowerShell：

```powershell
$env:PARITYXR_AUTH_TOKEN = "replace-with-a-secret"
node knowledge/http-server.mjs --port 8093
```

bash/zsh：

```bash
PARITYXR_AUTH_TOKEN=replace-with-a-secret \
node knowledge/http-server.mjs --port 8093
```

客户端配置：

```json
{
  "mcpServers": {
    "parityxr": {
      "type": "http",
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
上游不可用时，网关仍暴露 20 个 `vr__*` knowledge 工具。

## npm 包

包内含 OpenXR 起始索引，因此 stdio 入口安装后即可搜索 OpenXR。只有需要完整本地
语料时才设置 `PARITYXR_INDEX`。

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "npx",
      "args": ["-y", "parityxr"]
    }
  }
}
```

使用完整索引时：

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

## 安全提示

- 除非前面有带鉴权的反向代理，否则 HTTP server 应只绑定 `127.0.0.1`。
- 不要使用示例 token `change-me`。
- `PARITYXR_CORS_ORIGIN` 不是鉴权边界。
- 完整部署模型见 [SECURITY.md](../SECURITY.md)。
