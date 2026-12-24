# Pstack (`/pstack` / `/poteto-mode` 及 60 个独立斜杠技能)

在任意 DSH 会话（如 Standard、PTC）中按需调用 Lauren Tan (`poteto`) [pstack](https://github.com/cursor/plugins/tree/ab87fbc2134ca71833bfb23e44ac4cb398960053/pstack)（`v0.15.51`）的工程方法。与上游一致：**不注册顶层 IDE / DSH Mode，也不常驻污染默认提示词**；只有当你在消息中显式写出 `/pstack`、`/poteto-mode` 或任一独立技能名（如 `/arena`、`/interrogate`、`/ketchup`、`/unslop`、`/no-comments`、`/architect`、`/why`、`/tdd`、`/setup-pstack` 等）时，DSH 才会在当前回合按需注入对应技能。

## 使用方法

1. 按[根目录说明](../../README.md#安装与更新)安装 `dk-dsh-helm`。
2. **总路由入口（涵盖 22 条内部 Playbook）**：输入 `/pstack <你的工程任务>` 或上游同名入口 `/poteto-mode <任务>`，例如：`/pstack 排查为什么这个接口延迟翻倍，先给证据，不改代码`。
3. **直达独立技能（与上游 `skills/*` 一一对齐）**：
   - 帮助与配置：`/poteto-help`、`/setup-pstack`
   - 设计与评审：`/architect`、`/arena`、`/interrogate`、`/blast-radius`、`/pstack-swarm`（对应上游 `pstack` 的观测扇出技能 `swarm`，避免与 DSH `/swarm` 团队命令冲突）
   - 理解与交接：`/how`、`/why`、`/teach`、`/recall`、`/ketchup`、`/ketchup-video`、`/in-your-own-words`、`/sharpen`、`/reframe`
   - 验证与形式化：`/tdd`、`/benchmark-checklist`、`/statechart`、`/create-verification-skill`、`/maintain-verification-skill`、`/create-formal-verification-skill`、`/maintain-formal-verification-skill`
   - 代码与写作工艺：`/typescript-best-practices`、`/no-comments`（上游 `comment-sicko` 契约）、`/unslop`、`/technical-writing`、`/bro`、`/correct`、`/reflect`、`/no-prose`
   - 运行编排与 24 条原则：`/figure-it-out`、`/show-me-your-work`、`/automate-me`、`/make-bot-ui` 以及 `/principle-*`（共 24 条，如 `/principle-prove-it-works`、`/principle-fix-root-causes` 等）。
4. 未输入上述 `/` 技能名的普通对话不会注入任何系统提示词或 `<available_skills>` 目录条目。

## 结构与模型设置

[入口路由表](skills/pstack/SKILL.md)按需连接 22 条内部 Playbook、24 条工程原则、35 个专项技能，以及 `poteto-agent` / `comment-sicko` 委派子代理契约（[roles.md](skills/pstack/references/roles.md)）：

- **模型：** 默认使用当前会话获准的路由。可直接调用 `/setup-pstack` 配置各角色模型；确认后只保存项目级 `.dsh/pstack-models.md`，不改全局 profile。
- **出处与映射：** [宿主操作映射](skills/pstack/adapter.md)说明工具、角色、模型设置和降级行为；[移植清单](UPSTREAM.md)和[上游许可证](LICENSE.upstream)记录来源。
