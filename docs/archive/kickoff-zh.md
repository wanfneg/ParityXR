VR 开发统一 MCP 网关 · 起步开发文档

> **Archived design baseline (v1.0).** Superseded by [README.md](../../README.md)
> and [docs/README.md](../README.md). Kept for historical context; some
> statements (for example the shim-first startup order and `/healthz`) may be out
> of date.

方案：独立 MCP 网关（fold） · 双平台并重：Meta × PICO · PC VR 后置复用 OpenXR
版本：v1.0 · 状态：起步基线

1. 目标与范围

构建一个单一的、治理化的 MCP 端点，让 DSH 中的 AI Agent 通过它同时检索 Meta 与 PICO 两套 VR 开发文档，不需要在 DSH 中并列挂载多个 MCP 源。PC VR / OpenXR 规范库作为第三个上游后置接入，不提前为它做架构妥协。

核心原则：

1. Meta 和 PICO 同等重要。两个上游平级，通过命名空间隔离，不设默认优先。

2. 网关做治理，不做内容。fold 负责联邦、命名空间、路由、健康检查和审计；文档内容仍由官方 MCP 服务器提供。

3. DSH 只连一个端点。新增上游时 DSH 配置不变，扩展成本落在网关侧。

4. AI 的工作流是“先搜索、再 fetch、后回答”。工具描述和 prompt 都要强化这一点。

2. 架构总览

```
DSH (dsh-mcp-client, streamable-http)
   │
   ▼  http://127.0.0.1:8080/mcp
┌─────────────────────────────────────┐
│  fold 网关（单端点，治理层）         │
│  /mcp  ·  /healthz                   │
│  ├─ namespace: meta  ──► fold-stdio :8091 ──► metavr mcp server
│  └─ namespace: pico  ──► fold-stdio :8092 ──► pico-cli 知识 MCP
└─────────────────────────────────────┘
```

为什么需要 fold-stdio：fold 的 upstream 只接受 HTTP(S) 端点，网关不会自己去运行 stdio 进程。metavr mcp server 和 PICO 的知识 MCP 都是 stdio 服务器，因此各自需要前面放一个 fold-stdio shim，把 stdio 桥接为 streamable HTTP，fold 再把它们当作普通 HTTP 上游联邦。

3. 前置条件

组件 要求 说明
fold 单二进制或容器 推荐 Docker ghcr.io/fold-run/fold，约 22 MB distroless
fold-stdio 随 fold 一同安装 一个上游一个 shim 进程
metavr Node.js 环境，npx -y metavr mcp server 可独立运行 提供 40+ 工具，含文档搜索与 fetch
pico-cli npm install -g @picoxr/pico-cli，并完成 pico-cli setup 知识库 MCP 由 CLI 在运行时启动
DSH @deepseek-ai/dsh-mcp-client 可用 通过 cordis.patch.yml 声明 MCP 连接

4. 第一步：准备两个 stdio 上游

在启动网关之前，先确认两个 MCP 服务器能独立运行。这一步不通过，后面所有配置都是空转。

4.1 Meta 上游：metavr

```bash
npx -y metavr mcp server
```

如果命令挂起等待输入，说明 stdio 服务器已正常启动（它通过标准输入输出通信）。按 Ctrl+C 退出。记录下这个命令，后续 fold-stdio 会以完全相同的方式拉起它。

4.2 PICO 上游：pico-cli 知识 MCP

PICO 的知识 MCP 由 pico-cli 作为运行时宿主启动，数据层 agent-vault 按 SDK 版本组织，引擎层 graphify 通过 MCP 暴露检索。先完成初始化：

```bash
npm install -g @picoxr/pico-cli
pico-cli setup
```

pico-cli knowledge start 启动知识 MCP 并将 stdio 转发给上游 AI 工具。具体子命令和参数以你安装版本的 pico-cli --help 为准。核心约束是：pico-cli 必须保持安装，MCP 服务器由它在运行时拉起。

5. 第二步：用 fold-stdio 桥接两个上游

每个 stdio 上游需要一个独立的 shim 进程，分配不同的端口：

```bash
# Meta 文档 MCP
fold-stdio --port 8091 -- npx -y metavr mcp server

# PICO 知识库 MCP（具体子命令以 pico-cli --help 为准）
fold-stdio --port 8092 -- pico-cli knowledge <start-subcommand>
```

fold-stdio 的语法是 fold-stdio --port <port> -- <command> [args...]，-- 之后的整条命令在启动时固定。

验证 shim 已就绪：

```bash
curl http://127.0.0.1:8091/healthz   # Meta shim
curl http://127.0.0.1:8092/healthz   # PICO shim
```

如果 shim 没有暴露 /healthz，直接用任意 MCP 客户端连接对应端口做一次 list_tools 验证。

6. 第三步：fold 网关配置

6.1 fold.config.json

fold 使用单一 JSON 文档作为配置，启动时校验。多个上游必须声明 namespace，工具以 {namespace}__{name} 暴露。

```json
{
  "upstreams": [
    {
      "id": "meta-docs",
      "url": "http://127.0.0.1:8091/mcp",
      "namespace": "meta",
      "owner": { "team": "vr-platform" }
    },
    {
      "id": "pico-docs",
      "url": "http://127.0.0.1:8092/mcp",
      "namespace": "pico",
      "owner": { "team": "vr-platform" }
    }
  ]
}
```

关键字段说明：

字段 作用
namespace: "meta" Meta 工具暴露为 meta__docs_search、meta__docs_fetch 等
namespace: "pico" PICO 工具暴露为 pico__query_graph、pico__switch_workspace 等
url 指向 fold-stdio 暴露的 HTTP 端点，不是 stdio 命令本身
owner 可选，出现在审计和健康信息中，便于区分上游归属

命名空间是这个方案的核心契约：Meta 和 PICO 从工具名上就是分离的，AI 选错源的概率被结构性降低。后续加 OpenXR 时，新增 "namespace": "openxr" 即可，已有工具名不受影响。

6.2 启动 fold

```bash
fold --config fold.config.json --port 8080
```

MCP 端点位于 http://127.0.0.1:8080/mcp，默认只绑定回环地址。健康检查端点为 /healthz，与 MCP 端点共用同一个 handler。

验证网关已联邦成功：

```bash
curl http://127.0.0.1:8080/healthz
```

然后用 MCP 客户端对 http://127.0.0.1:8080/mcp 执行 list_tools，确认工具列表中同时出现 meta__* 和 pico__* 前缀的工具。

7. 第四步：DSH 接入网关

DSH 的 MCP 配置写在 $DSH_HOME/profiles/<profile>/cordis.patch.yml，使用 @deepseek-ai/dsh-mcp-client，transport 只支持 stdio 或 streamable-http，stdin 支路字段是 command / args / env / cwd，http 支路是 url / headers，两边混写会 schema 报错。

因为 fold 暴露的是 HTTP 端点，这里用 streamable-http：

```yaml
- insert:
    - id: mcp-vr-gateway
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: vr-gateway
        transport: streamable-http
        url: http://127.0.0.1:8080/mcp
        # headers:                      # fold 默认无鉴权时不需要；启用 bearer 后在此添加
        #   Authorization: "Bearer <token>"
```

修改后需要重启 DSH 生效。DSH 会解析该 overlay，连接 fold，发现 MCP 工具，并以 mcp__vr-gateway__<tool> 的形式暴露给 Agent。

验证：在 DSH 会话中要求 Agent 列出可用工具，应能看到 meta__docs_search 和 pico__query_graph 等带命名空间前缀的工具。

8. 工具命名空间与路由规范

8.1 命名空间约定

命名空间 上游 工具名前缀示例 适用问题
meta metavr meta__docs_search、meta__docs_fetch、meta__api_search Meta Quest / Horizon 文档、API 引用、设备调试
pico pico-cli 知识 MCP pico__query_graph、pico__switch_workspace、pico__graph_stats PICO SDK 知识、按版本组织的 API
openxr（后置） OpenXR 规范库 openxr__search、openxr__fetch OpenXR 标准行为、扩展注册表

8.2 路由规则（写入 Agent prompt）

1. 仅 Meta 相关问题：只调 meta__* 工具。

2. 仅 PICO 相关问题：只调 pico__* 工具。

3. 跨平台问题：meta__* 和 pico__* 都查，回答中区分：
   · OpenXR 标准行为；
   · Meta 特有行为；
   · PICO 特有行为。

4. 涉及 SDK 版本的问题：PICO 侧先 pico__switch_workspace 对齐项目 SDK 版本再查询；Meta 侧关注文档时间戳。

5. 先搜索、再 fetch、后回答：不允许仅凭搜索片段生成确定性结论；API 行为类问题必须 fetch 规范页面或 API 详情后回答。

9. 跨平台工程原则

网关是检索层的治理，但代码层的跨平台正确性需要独立保证：

1. 不硬编码任何一家的 OpenXR 扩展。运行时做能力探测，查询设备实际支持的扩展，再决定启用哪些功能。

2. 性能预算以标准 OpenXR 调用为起点，不预设某台设备的固定参数；Meta 和 PICO 的散热与帧时间约束都要实测。

3. 验证用例成对设计。同一个功能（手势追踪、VST、空间锚点）在 Meta 和 PICO 上各有一组验证问题，两边都通过才算闭环。

4. 回答必须带来源。Meta 侧引用规范 URL 和时间戳；PICO 侧引用 SDK 版本和知识库条目。

10. 验证方案

10.1 网关层验证

检查项 方法 通过标准
fold 健康 curl /healthz 返回 healthy
两个 shim 在线 curl :8091/healthz、:8092/healthz 均返回 healthy
工具联邦 对 /mcp 执行 list_tools 同时存在 meta__* 和 pico__*
DSH 连接 DSH 会话中列出工具 出现 mcp__vr-gateway__* 工具

10.2 检索闭环验证

单平台（Meta）：要求 Agent 用 meta__docs_search 搜索 “Shared Spatial Anchors”，然后 meta__docs_fetch 拉取规范页面，回答并引用 URL。

单平台（PICO）：要求 Agent 用 pico__query_graph 查询 “PICO Unity SDK 的 VST 配置步骤”，回答中必须包含 SDK 版本信息。

跨平台成对：提问“手势追踪在 Meta Quest 和 PICO 上分别需要哪些 OpenXR 扩展和 SDK 配置？”要求 Agent 分别调用 meta__* 和 pico__*，回答中标注标准行为与厂商特有行为，并给出各自来源。

10.3 评估指标

· 检索命中率：正确文档块是否被召回；
· 完整性：回答是否覆盖问题的所有部分；
· 基础性：结论是否有 fetch 到的原文支撑；
· 版本正确性：PICO 侧是否对齐项目 SDK 版本，Meta 侧是否标注文档时效；
· 平台区分度：跨平台回答是否明确区分标准行为与厂商行为。

11. 运维与排障

症状 优先排查
fold 启动失败 fold --validate --config fold.config.json 检查 schema 和多上游 namespace 约束
工具列表为空 先确认 fold-stdio 端口的 /healthz 或 list_tools 可用；shim 不在线时 fold 不会凭空产生工具
某个上游工具缺失 检查对应 fold-stdio 进程是否存活，以及 metavr / pico-cli 能否独立启动
DSH 连不上 fold 确认 transport: streamable-http、url 末尾为 /mcp、DSH 重启过
PICO 工具报版本错配 执行 pico-cli knowledge use <版本> 固定项目 SDK 知识版本，不影响运行中的 MCP 会话
fold 挂了 这是方案一的固有代价：所有文档检索工具同时不可用。起步阶段 fold 与 DSH 同机运行，可用 systemd / Docker restart 策略兜底

日志与审计：fold 对每个请求产生审计事件，包括被拒绝的请求。起步阶段可将审计输出到 stdout，由容器日志收集；不需要一开始就接 webhook sink。

12. 后置项：OpenXR 与 PC VR

不在此阶段实施。双平台闭环稳定后，按以下方式接入：

1. 构建 OpenXR 规范库的 MCP 服务器（结构感知分块、BM25 + 向量混合检索）；
2. 用 fold-stdio 桥接，在 fold.config.json 中新增 "namespace": "openxr" 的上游；
3. DSH 侧不需要任何改动——这正是方案一“扩展不污染客户端”的价值。

Unity XR 包文档同理，作为独立的 unity-xr 命名空间后置接入。

13. 附录：起步配置模板

A. 启动顺序

```bash
# 1. 两个 shim
fold-stdio --port 8091 -- npx -y metavr mcp server
fold-stdio --port 8092 -- pico-cli knowledge <start-subcommand>

# 2. 网关
fold --config fold.config.json --port 8080

# 3. 验证
curl http://127.0.0.1:8080/healthz
```

B. fold.config.json 最小模板

```json
{
  "upstreams": [
    { "id": "meta-docs", "url": "http://127.0.0.1:8091/mcp", "namespace": "meta" },
    { "id": "pico-docs", "url": "http://127.0.0.1:8092/mcp", "namespace": "pico" }
  ]
}
```

C. DSH cordis.patch.yml 片段

```yaml
- insert:
    - id: mcp-vr-gateway
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: vr-gateway
        transport: streamable-http
        url: http://127.0.0.1:8080/mcp
```

版本提示：fold 与 DSH 均在活跃迭代中。配置字段的精确语义以你安装版本的 fold --schema 和 DSH 内置 dsh-mcp-client schema 为准；pico-cli knowledge 的启动子命令以 pico-cli --help 输出为准。本文档提供的是经过验证的结构，具体字段名遇到差异时按上述命令校准即可。
