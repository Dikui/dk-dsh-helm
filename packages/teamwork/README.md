# Teamwork · 先冻结规格，再自治多轮验证与终局审计

对齐 Google Antigravity `/teamwork`：面向长程、多轮验证的工程任务。Host 持久化保存冻结规格（`Frozen Spec`）、三种完整性等级（`development` / `demo` / `benchmark`）、跨轮次问题账本（`Ledger`）和真实前台验收回执，并在验证员或终局审计员（`Victory Auditor`）打回时**自动进入下一轮修复与复验**，直到终局审计三阶段（`PHASE A / B / C`）全票通过或触发振荡熔断 / 轮次上限 / 完整性一票否决（`VETO`）。

## 第一次运行

先按[根目录说明](../../README.md#安装与更新)安装 `dk-dsh-helm`，从允许本地子代理、原生工具和持久存储的**根会话**开始：

```text
/teamwork 修复负数价格被接受的问题；不要改现有验收测试。 [skip-interview]
@check npm test
```

（`--mode` 默认为完整多角色 `general`；明确的小改动可加 `--mode swe-light`。省略 `skip` 或 `[skip-interview]` 时会进入 8 步结构化需求与完整性访谈。）

1. **审阅草稿并人工确认冻结规格**：`skip` / `[skip-interview]` 只跳过访谈，**不跳过人工确认**。在同一根会话亲自输入草稿给出的整条 `/teamwork confirm <runId> <token>` 命令后才正式派工。
2. **多轮自治执行与终局审计**：每轮执行者完成后由 Host 跑 `@check`，再交只读验证角色（`reviewer` / `challenger` / `forensic-auditor`）独立审查；若有未决 `ISSUE` 或 `VERDICT|fail`（以及 `Victory Auditor` 第 1 次打回），Host 自动启动下一轮并把 `buildRetryBrief` 注入新执行者，无需人工每轮手动 `resume`。若连续出现完全相同的失败签名，状态机自动触发 `OSCILLATION` 熔断暂停。
3. **角色与权限**：不安装任何 DSH preset。Host 启动时经共享运行时注册 `teamwork` 工作流的 `implementer` / `explorer` / `reviewer` / `auditor` 四个角色，每个子代理都是普通子会话，由角色工具白名单与 persona 约束（执行者可读写与前台 shell；探索者、验证者、审计者只读、无 shell）；属于工具策略边界，不是 OS 沙箱。旧存档中的 `dk-teamwork-*` preset 字段在读取时被忽略。
4. **随时查看与接管**：用 `/teamwork status` 查看进度，`/teamwork dossier` 导出完整交接卷宗，`/teamwork pause` / `resume` / `cancel` 暂停、恢复或终止。
