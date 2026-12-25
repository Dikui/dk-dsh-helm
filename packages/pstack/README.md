# Pstack (`/pstack <技能> <任务>` 单命令入口)

在任意 DSH 会话（如 Standard、PTC）中按需调用 Lauren Tan (`poteto`) [pstack](https://github.com/cursor/plugins/tree/ab87fbc2134ca71833bfb23e44ac4cb398960053/pstack)（`v0.15.51`）的工程方法。与上游一致：**不注册顶层 IDE / DSH Mode，也不注册任何 skill 或独立斜杠命令**；DSH 只注册一个 `/pstack` 命令入口，`/poteto-mode`、`/arena`、`/why`、`/principle-*` 等均未注册、也不会被识别为技能手势。普通对话、引用或提及技能名不会注入任何内容。

## 使用方法

1. 按[根目录说明](../../README.md#安装与更新)安装 `dk-dsh-helm`。
2. **唯一入口**：`/pstack <技能> <任务>`。
   - `<技能>` 为 `auto` 或下面 60 个内置技能之一（`pstack-swarm` 对应上游 `swarm`）；
   - `auto` 加载 22 条内部 Playbook 的索引，由模型按目标选择并读取对应 playbook；
   - 其余文本原样作为任务交给模型，例如：
   - `/pstack auto 排查为什么这个接口延迟翻倍，先给证据，不改代码`
   - `/pstack investigation 排查为什么这个接口延迟翻倍，先给证据，不改代码`
   - `/pstack arena 比较这两个候选实现`
   - `/pstack bug-fix 修复这个边界条件`
   - `/pstack poteto-help 不知道用哪条路线`
   - `/pstack principle-prove-it-works 解释这条原则如何落在验收上`
3. 可直达的 60 个内部技能覆盖 `pstack` 的 [22 条内部 Playbook](skills/pstack/references/playbooks/)、24 条工程原则、35 个专项技能（含 `poteto-help`、`setup-pstack`、`architect`、`no-comments` 等）以及 `poteto-agent` / `comment-sicko` 委派子契约（[roles.md](skills/pstack/references/roles.md)）。这些技能正文只作为内部资料由 `/pstack` 按需读取。
4. 缺少技能或任务、未知技能、或技能资源缺失时，`/pstack` 直接返回用法/错误，不排队模型消息。普通对话和技能引用不注入系统提示词，也不产生 `<available_skills>` 目录条目。

## 结构与模型设置

- **模型：** 默认使用当前会话获准的路由。可通过 `/pstack setup-pstack 配置各角色模型` 配置各角色模型；确认后只保存项目级 `.dsh/pstack-models.md`，不改全局 profile。
- **出处与映射：** [宿主操作映射](skills/pstack/adapter.md)说明工具、角色、模型设置和降级行为；[移植清单](UPSTREAM.md)和[上游许可证](LICENSE.upstream)记录来源。
