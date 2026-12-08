# dk-dsh-helm

**Helm 是这四个 DSH 组件的统一安装包。** 每个 profile 只需安装一次 `@local/dk-dsh-helm`，之后升级这一个包即可。组件仍各有使用入口，不会因为一起安装就一起执行。目标宿主为 DSH `0.2.2-rc.5`。

| 组件 | 安装 Helm 后如何使用 |
| --- | --- |
| [Boost](packages/boost/README.md) | `/boost`：一个执行者完成任务，一个独立复核者先盲审，再对照执行报告。 |
| [Swarm](packages/swarm/README.md) | 新会话选择 `Mode → Swarm mode`，按需派工，在 Helm 标签查看黑板。 |
| [Pstack](packages/pstack/README.md) | 新会话选择 `Mode → Pstack mode`，按任务调用随包的工程流程。 |
| [Teamwork](packages/teamwork/README.md) | `/teamwork`：先人工确认规格，再派工、验收和审计。 |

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

先结束正在运行的协作任务。在同一 profile 中停用或移除旧的 `@local/dk-dsh-boost`、`@local/dk-dsh-swarm`、`@local/dk-dsh-pstack` 和 `@local/dk-dsh-teamwork`（仅处理实际装过的），再安装 Helm。**不要同时启用新旧包**：它们注册相同的命令和预设。若 Chronos 的旧轮次仍依赖 Pstack 独立执行器，先按 [Pstack 迁移说明](packages/pstack/README.md#在-chronos-中使用-pstack-mode)处理，再切换。

## 开发验证

从仓库根目录运行 `npm ci`、`npm test`。`npm pack --dry-run` 可核对统一发行物；根包使用同一个[版本号](VERSION)、依赖锁和四份组件补丁。组件文档分别说明权限和验证边界。
