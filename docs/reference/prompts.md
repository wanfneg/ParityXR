# MCP prompts

ParityXR exposes five user-controlled MCP prompts. They are workflow entry
points for clients that support prompts (for example, a slash-command picker).
They do not replace the tools and they never execute vendor commands; they
prefill the routing and verification workflow.

| Prompt | Use | Arguments |
|---|---|---|
| `vr-start` | Start a VR software or game project. | `project`, `platform`, `engine` |
| `vr-implement` | Implement a VR feature with the official toolchain. | `goal`, `platform`, `engine` |
| `vr-debug` | Debug on a VR device and collect evidence. | `symptom`, `platform`, `engine` |
| `vr-ship` | Prepare a build for store/release review. | `project`, `platform` |
| `vr-verify` | Verify an API/capability/version/Store claim. | `claim`, `platform`, `version` |

## Example

```json
{
  "name": "vr-implement",
  "arguments": {
    "goal": "add hand tracking",
    "platform": "pico",
    "engine": "unity"
  }
}
```

The prompt asks the client to call `vr_guide`, `vr_toolchain`, and `vr_verify`,
then use the listed official tools or docs. It never claims that an official
tool is installed or that a capability is supported.

## Client support

Prompts are optional in MCP clients. If the client does not expose prompts, use
the same workflow through `vr_guide` / `vr_setup` / `vr_verify` directly.

## Protocol

- `prompts/list` returns `name`, `title`, `description`, and `arguments`.
- `prompts/get` returns a `description` and one user message containing the
  workflow text.
- Unknown prompts return a JSON-RPC `-32602` error.
