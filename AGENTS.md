# AGENTS.md — ParityXR

> This file is the AI-agent playbook for this repository. Human contributors
> should start with [CONTRIBUTING.md](CONTRIBUTING.md). Public product
> documentation starts at [README.md](README.md) and [docs/README.md](docs/README.md).

> **ParityXR** · 对等 XR 文档检索网关（Parity XR Documentation Gateway）
> 薄 MCP 网关 + 本地知识底座；联邦 **Meta × PICO** 双平台文档上游，PC VR 后置、OpenXR 标准文档先行。

---

## 1. 项目速览

ParityXR 由**薄 MCP 网关**与**本地知识底座**组成；网关不是数据服务器。

- **它是每个后端上游的 client，同时是 MCP 宿主（DSH 或其他客户端）的 server。**
- 职责边界：**联邦、命名空间隔离、路由、健康检查、审计**。
- **知识底座**：本地文档语料与架构决策是独立服务/上游，网关不承载内容索引。
- 文档内容由官方 MCP 服务器（`metavr`、`pico-cli` 知识 MCP）与本地知识服务提供；网关只做治理。
- 工具统一以 `{namespace}__{name}` 暴露，如 `meta__docs_search`、`pico__query_graph`。
- 命名空间是网关的**核心契约**：`meta` 与 `pico` **平级**，不设默认优先。
- **PC VR 后置**；**OpenXR 标准文档**现在纳入知识底座（`openxr`），但不引入 PC VR 运行时上游。

---

## 2. 子代理调度规范（重点）

> 原则：**不是“尽可能多派”，而是“该多的时候自然多，不该多的时候克制”。**
> 派发是一个**有判据的决策**，不是默认动作。

### 2.1 派发三判据（全部满足才派）

一个子任务只有在**同时满足**以下三条时，才交给子代理：

1. **重活**：需要读取大量文件，或涉及大段实现 / 调研 / 分析。
2. **独立可验证**：有明确、可检查的产出物（摘要、diff、测试结果、报告）。
3. **占大量 context**：主 agent 自己干会显著挤占上下文窗口，影响后续判断。

**启发式**：读取 **3 个以上文件**，或需要**独立调研 / 分析**的任务，优先派给子代理。

### 2.2 反模式（明确不派）

- 单点修复（typo、单行改动、简单重命名）。
- 连续性强、依赖主会话实时上下文的对话式任务。
- 需要用户**实时拍板**的澄清环节。
- **git 写操作**（commit、push、branch、merge）——保留给主 agent。
- 为“看起来在并行”而拆分的伪独立任务。

> 用管弦乐队杀鸡，是浪费 token 和增加协调开销的头号原因。

### 2.3 派发纪律

- **子代理 prompt 必须自包含**：包含全部必要背景、文件路径、约束条件。
  **绝不假设它知道主会话发生了什么。**
- **结果必须由主 agent 验证后再整合**，不盲目信任子代理输出。
- **优先使用能可靠完成子任务的最轻量模型**，不让所有子代理继承主模型。
- **并行派发时，指令中明确“全部完成后”再汇总**，避免任务遗漏或结果错乱。

### 2.4 DSH 多 Agent 工具选型

| 工具            | 适用场景                                                   | ParityXR 典型用法                                  |
| --------------- | ---------------------------------------------------------- | -------------------------------------------------- |
| `subagent`      | 任务相互独立，不需要父会话历史                             | 并行调研 Meta 与 PICO 各一个 API 行为              |
| `subagent_fork` | 子任务基于主会话已完成分析继续推进                         | 基于已确定的命名空间契约，分别写两个上游的接入测试 |
| `workflow`      | 批量、结构固定的并行任务，需精确控制                       | 批量校验多个工具名的命名空间前缀                   |
| `ralph`         | 长任务中防止单 agent 钻牛角尖，每轮换新 agent + 结构化交接 | 长时间排障、深度调研                               |

> 目标：**根据任务形状选对编排方式**，而不是“想到就派”。

---

## 3. 项目硬约束（Gotchas）

> 以下规则 AI **不写就会违反**，属于项目级红线。

### 3.1 命名空间契约

- 任何新增上游**必须声明 namespace**。
- 经 fold 时工具名统一 `{namespace}__{name}`；直连 knowledge server 时工具不带前缀。
- `meta` 与 `pico` **平级**，不设默认优先。
- `vr` 是 fold 中承载本地知识服务的命名空间（`vr__docs_search` 等）；`openxr` 是知识条目内部的数据命名空间；两者与 `meta` / `pico` 平级，不混用。

### 3.2 检索与开发决策工作流

- 开发类问题先走 `vr_*`：选型/架构用 `vr_plan`，能力用 `vr_capabilities`，对比用
  `vr_compare`，阶段检查用 `vr_checklist`，排障用 `vr_troubleshoot`，版本用
  `vr_compatibility`，迁移用 `vr_migration`。
- 官方工具优先：先 `vr_toolchain` 判断 metavr / pico-cli / Unity MCP / Unreal MCP /
  IWSDK 是否可用；结论先用 `vr_verify`，再调用对应官方工具。官方工具缺失时明确报告
  并给出安装/重连命令，不要凭记忆补。
- 实现类问题先 `vr_guide`，安装/连接用 `vr_setup`（可带 `client` 生成客户端配置），
  项目缺口用 `vr_project_audit`，教程路径用 `vr_learn`；索引/工具列表/MCP 配置异常
  先用 `vr_doctor` 自检。
- 游戏项目额外覆盖 multiplayer、locomotion/comfort、grab/throw、SDK upgrade、
  playtest/QA、world-space UI；性能阶段使用 `vr_checklist` 的 `performanceBudget`。
- visionOS/Apple Vision Pro：先 `vr_setup(tool="xcode")` 和 `vr_guide(platform="visionos",
  engine="visionos-native")`；本地 `visionOS-Reference` 用 `scripts/import-visionos.mjs`
  导入为 `visionos` 命名空间，不把第三方全文提交入库。
- 精确 API、权限、flag、版本措辞：**先搜索 → 再 fetch → 后回答**。
- **不允许仅凭搜索片段**给出确定性 API 结论。
- API 行为类问题**必须 fetch 规范页面或 API 详情**后再回答。
- `vr_*` 返回的 `evidence` 为空只表示本地语料未覆盖，不等于平台不支持；标注待核实。
- 支持 MCP prompts 的客户端可从 `vr-start` / `vr-implement` / `vr-debug` /
  `vr-ship` / `vr-verify` 进入；prompts 只编排工作流，不执行官方工具。

### 3.3 跨平台检索

- 单平台问题：只调对应命名空间工具。
- **跨平台问题：必须双源检索**，不允许只查一家后外推另一家。
- 回答中必须区分：**OpenXR 标准行为 / Meta 特有行为 / PICO 特有行为**。

### 3.4 PICO 版本对齐

- 涉及 PICO API 时，先 `pico__switch_workspace` 对齐项目 SDK 版本，再查询。
- 回答中标注 SDK 版本，避免版本错配。

### 3.5 架构边界

- **宿主侧只连一个端点**（`/mcp`）。
- 新增上游在 **fold 侧**完成，DSH 的 `cordis.patch.yml` **不因新增上游而改动**。
- 网关做治理，不做内容；文档解析、分块、索引由独立的本地知识服务/上游承担，不在网关进程内。

### 3.6 阶段边界

- **PC VR 后置**：当前阶段不引入 PC VR 运行时上游；**OpenXR 标准文档现在纳入**（`openxr` 命名空间），因为它是在设备端原生开发的基础。
- 不为尚未实现的上游做提前抽象。

---

## 4. 常用命令与验证出口

### 4.1 启动顺序

> Windows 当前没有可用的 `fold-stdio` 构建。以下 shim 路径仅适用于具备该二进制
> 的环境；Windows 优先使用 4.1.1 的直连 stdio/HTTP 路径。

```bash
# 1. 两个 stdio shim（可选，依赖 fold-stdio；Windows 当前没有可用的 fold-stdio）
fold-stdio --port 8091 -- npx -y metavr@latest mcp server
fold-stdio --port 8092 -- pico-cli knowledge server

# 2. 网关
fold --config fold.config.json --port 8080

# 3. 健康检查
curl http://127.0.0.1:8080/health
curl http://127.0.0.1:8091/health
curl http://127.0.0.1:8092/health
```

### 4.1.1 本地知识库（Windows 可用）

```bash
node scripts/start-knowledge.mjs
node scripts/verify-knowledge.mjs
```

knowledge HTTP MCP 8093 + fold 8080；需要 `bin/fold.exe`（不入库）。直连 stdio
不需要 fold：`node knowledge/mcp-server.mjs --index <index.sqlite>`。经 fold 时
工具为 `vr__*`；直连时工具不带前缀，`serverInfo.name` 为 `parityxr`。Meta/PICO
shim 未起时 health=degraded，但知识工具可用。

### 4.2 配置模板

**`fold.config.json`**

```json
{
  "upstreams": [
    { "id": "knowledge", "url": "http://127.0.0.1:8093/mcp", "namespace": "vr" },
    { "id": "meta-docs", "url": "http://127.0.0.1:8091/mcp", "namespace": "meta" },
    { "id": "pico-docs", "url": "http://127.0.0.1:8092/mcp", "namespace": "pico" }
  ]
}
```

**DSH `cordis.patch.yml` 片段**

```yaml
- insert:
    - id: mcp-vr-gateway
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: parityxr-gateway
        transport: streamable-http
        url: http://127.0.0.1:8080/mcp
```

### 4.3 阶段出口判据

| 阶段     | 出口判据                                              |
| -------- | ----------------------------------------------------- |
| 配置变更 | 产出 `fold.config.json` diff + `fold --validate` 通过 |
| 架构决策 | intake + ADR 产出，关键结论带官方来源 |
| 网关接入 | `list_tools` 出现 20 个 `vr__*` knowledge 工具（6 文档 + 7 VR + 7 官方工具层），且 `meta__*` / `pico__*` 可见 |
| DSH 联通 | 会话中可见 `mcp__parityxr-gateway__*` 工具            |
| 检索闭环 | 单平台与跨平台验证问题均通过，回答带来源              |
| 代码提交 | diff + 测试证据，主 agent 验证后提交                  |

### 4.4 架构流程

新会话涉及“做一个 VR 项目 / 选引擎 / 选平台”时，先读 [skills/vr-project-architect/SKILL.md](skills/vr-project-architect/SKILL.md)，按 intake → ADR 执行；未完成 ADR 不写业务代码。

---

## 5. 排障速查

| 症状             | 优先排查                                                           |
| ---------------- | ------------------------------------------------------------------ |
| fold 启动失败    | `fold --validate --config fold.config.json`                        |
| 工具列表为空     | 先确认 knowledge HTTP 8093 是否在线；`vr__*`（6 文档 + 7 VR + 6 官方工具层）不依赖 shim。`meta__*` / `pico__*` 才需要 `fold-stdio` 端口可连接 |
| 单个上游工具缺失 | 对应 `fold-stdio` 进程是否存活；`metavr` / `pico-cli` 能否独立运行。PICO 先 `pico-cli knowledge list` / `doctor`，Meta 先 `npx -y metavr@latest doctor` |
| DSH 连不上       | `transport: streamable-http`、`url` 以 `/mcp` 结尾、DSH 已重启     |
| PICO 版本错配    | `pico-cli knowledge use <版本>` 固定项目 SDK 版本                  |
| fold 整体不可用  | 方案固有代价；起步阶段用 systemd / Docker restart 策略兜底         |

---

## 6. 文档维护约定

- 本文件只保留**路由与最小必要事实**；详细规范下沉到子目录 `AGENTS.md` 或 skill。
- 新增硬约束前先自问：**不写这一条，AI 是否会稳定违反？** 不会则不写。
- 版本字段以 `fold --schema`、`pico-cli --help`、DSH 内置 schema 为准。
