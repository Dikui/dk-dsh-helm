# dk-dsh-helm

**Helm 是这四个 DSH 组件的统一安装包。** 每个 profile 只需安装一次 `dk-dsh-helm`，之后升级这一个包即可。四个组件均与各自方案来源原生一致，统一通过 `/` 斜杠显式触发，不注册额外顶层 DSH Mode，也不污染日常普通会话提示词。目标宿主为 DSH `^0.3.0-rc.1`，并兼容精确版本 `0.4.0-rc.1` 与 `0.4.0-rc.2`。

| 组件 | 方案来源与安装后如何使用 |
| --- | --- |
| [Boost](packages/boost/README.md) | 对齐 Google Antigravity `/boost`：直接 `/boost <任务>`（支持实现与根因调查，可选 `@file` / `@check`），执行者完成后由只读全库盲审员锁定初判，失败时自动触发改进修复与二次终验。 |
| [Swarm](packages/swarm/README.md) | 对齐 Google Antigravity `/swarm`：在任意根会话输入 `/swarm <任务>` 启动多人黑板协作，在 Helm 标签查看实时看板、成员状态、依赖图与模型候选。 |
| [Pstack](packages/pstack/README.md) | `/pstack <技能> <任务>` 直达 60 个内置技能，例如 `/pstack arena 比较这两个实现`；`/pstack auto <任务>` 按目标选择 22 条工作流程之一。单独输入 `/pstack` 看用法。 |
| [Teamwork](packages/teamwork/README.md) | 对齐 Google Antigravity `/teamwork`：`/teamwork <目标>` 经访谈（或 `[skip-interview]`）人工确认冻结规格后，跨轮次自治执行、问题账本追踪、打回自动续跑直至三阶段终局审计通过。 |

## 从角色 Mode 迁移

Helm 只注册以上四个命令。旧的 `/arena 任务` 改为 `/pstack arena 任务`，`/poteto-mode 任务` 改为 `/pstack auto 任务`。普通对话不加载 Helm 技能目录。

Boost、Teamwork 与 Swarm 共用子代理启动、模型路由、深度及容量检查。Swarm 保留长驻成员和黑板生命周期；Boost、Teamwork 使用任务级子会话，按身份限制工具，结束即撤销。它们需要原生工作区工具，建议使用 Standard；只有 `run_code` 的 PTC 或没有读取工具的模式会拒绝启动受限角色，不会自动扩大权限。

升级前先结束正在运行的任务。原有角色 Mode 不再注册；不要直接恢复旧角色子会话，请从原生模式的根会话启动命令。Teamwork 旧计划中的预设字段不再参与权限选择，恢复时仍须遵守原来的确认与租约检查。

## 安装与更新

1. **从仓库根目录打包**（已有对应版本的 `.tgz` 可跳过）：

   ```sh
   bundle=$(npm pack --silent) && printf '%s/%s\n' "$PWD" "$bundle"
   ```

2. 在目标 DSH profile 的 **插件 → 添加插件** 中输入生成的 Helm `.tgz` 的绝对路径；或从仓库根目录运行以下命令（把 `web` 换成你的 profile）：

   ```sh
   dsh plugin --profile web add "$PWD/$bundle"
   ```

3. **升级**时，取新版 Helm 安装包，对同一个 profile 再执行 `dsh plugin --profile web add /绝对路径/新版Helm包.tgz`。本地包使用带新版本号的新文件，不覆盖同名旧档；不需要逐个更新组件。若运行中的宿主未重载，重启该 profile，再新建会话验证。不要添加 `packages/` 下的子目录。

### 从旧的独立包迁移

先结束正在运行的协作任务。在同一 profile 中停用或移除旧的 `@local/dk-dsh-boost`、`@local/dk-dsh-swarm`、`@local/dk-dsh-pstack` 和 `@local/dk-dsh-teamwork`（仅处理实际装过的），再安装 Helm。**不要同时启用新旧包**：它们会注册重复命令。

## 开发验证

从仓库根目录运行 `npm ci`、`npm test`。`npm pack --dry-run` 可核对统一发行物；根包使用同一个[版本号](VERSION)、依赖锁和四份组件补丁。组件文档分别说明权限和验证边界。
