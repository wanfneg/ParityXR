# 标准 MCP 客户端接入

ParityXR 的 stdio server 是标准 MCP server，不依赖 DSH。

入口：

```text
knowledge/mcp-server.mjs
```

协议工具名（客户端可能会加自己的前缀）：

```text
docs_search
meta_docs_search
pico_docs_search
openxr_docs_search
docs_fetch
docs_stats
```

## 前置条件

本地已有索引：

```bash
node knowledge/build-index.mjs
```

索引默认在 `knowledge/index.sqlite`。也可以用 `PARITYXR_INDEX` 或 `--index` 指向其他位置。

## Claude Desktop

配置文件（Windows）：

```text
%APPDATA%\Claude\claude_desktop_config.json
```

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "node",
      "args": [
        "E:\\Development\\ParityXR\\knowledge\\mcp-server.mjs"
      ],
      "env": {
        "PARITYXR_INDEX": "E:\\Development\\ParityXR\\knowledge\\index.sqlite"
      }
    }
  }
}
```

保存后完全退出并重启 Claude Desktop。

## Cursor

项目级 `.cursor/mcp.json`：

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "node",
      "args": [
        "E:\\Development\\ParityXR\\knowledge\\mcp-server.mjs"
      ],
      "env": {
        "PARITYXR_INDEX": "E:\\Development\\ParityXR\\knowledge\\index.sqlite"
      }
    }
  }
}
```

## VS Code

项目级 `.vscode/mcp.json`：

```json
{
  "servers": {
    "parityxr": {
      "type": "stdio",
      "command": "node",
      "args": [
        "E:\\Development\\ParityXR\\knowledge\\mcp-server.mjs"
      ],
      "env": {
        "PARITYXR_INDEX": "E:\\Development\\ParityXR\\knowledge\\index.sqlite"
      }
    }
  }
}
```

## 远程 Streamable HTTP（自托管）

Windows 原生启动（推荐）：

```powershell
$env:PARITYXR_AUTH_TOKEN = "change-me"
npm run start:mcp:http
```

Docker 是可选路径（Linux/CI），不是 Windows 的必需项。

服务地址：

```text
http://127.0.0.1:8093/mcp
```

如果设置了 `PARITYXR_AUTH_TOKEN`，请求需要：

```text
Authorization: Bearer <token>
```

通用远程 MCP 配置（具体字段以客户端为准）：

```json
{
  "mcpServers": {
    "parityxr": {
      "url": "http://127.0.0.1:8093/mcp",
      "headers": {
        "Authorization": "Bearer <token>"
      }
    }
  }
}
```

容器通过 `./knowledge:/data` 读取本地索引；不把 corpus/index 打进镜像。  
默认只绑定 `127.0.0.1`，不要直接暴露到公网。

## 其他 stdio 客户端

任何支持 MCP stdio 的客户端都可以用：

```text
command: node
args:    ["E:\\Development\\ParityXR\\knowledge\\mcp-server.mjs"]
```

## 发布后

如果以后发布到 npm，配置可简化为：

```text
command: npx
args:    ["-y", "parityxr"]
```

当前仓库仍是 private，尚未发布 npm；不要把这个配置当成已上线包。

## 注意

- 这是 **stdio** server，不需要端口；
- 远程 HTTP 版本是后续工作，不是本文件的配置；
- 索引/语料仍在本地，正文许可不因 MCP 接入而改变。
