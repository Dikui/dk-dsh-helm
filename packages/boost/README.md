# Boost 深度执行与盲审修复 · DSH 插件

对齐 Google Antigravity `/boost` 三阶段工作流，通过 `boost_reveal` 锁定初判后再交付执行报告：

本模块只有一个 Host 命令入口，不再提供 agent preset 或 role policy 插件。worker / reviewer 是共享角色运行时（`packages/runtime`）创建的独立作用域子会话：角色关键 persona 写入各自 prompt，工具白名单与守卫由运行时按 `installRoles` 声明安装，reviewer 的 `boost_reveal` 工具与 `tools/result` 投递确认由本模块的 `setup` 注册。

1. **阶段 1（深度执行 / 根因调查）**：worker 在工作区完成代码实现（`DeepCoder`）或只读根因调查（`DeepInvestigator`）。
2. **阶段 2（只读全库盲审 + 自动改进轮次）**：独立 reviewer 仅有只读代码库工具（`read`、`glob`、`grep`）与 `boost_reveal`，并收到 Host 采集的 `@check` 实测回执 / `git diff`，在完全看不到执行者自述报告的前提下主动挑错并通过 `boost_reveal` 锁定初判，随后才解锁执行者报告进行比对。若 `@check` 退出码非零或复核员给出 `VERDICT: REVISE`，自动触发 1 轮改进执行者（Improvement Worker）修复缺陷。
3. **阶段 3（终验合成）**：改进完成后重跑 `@check` 与全新独立盲审员终验（传 `--single-pass` 或 `--rounds 1` 可关闭自动改进轮次）。

## 使用方法

先按[根目录说明](../../README.md#安装与更新)安装 `dk-dsh-helm`。支持直接自然语言调用（无需强制写 `@file` / `@check`），也支持显式指定验收命令与重点采样文件：

```text
/boost 排查为什么重连逻辑在并发超时下会泄漏 socket，给出根因证据链
```

或附带可选 `@file`（0–8 个相对工作区路径）与 `@check`（0–1 行前台验收命令）：

```text
/boost 修复 clamp：小于 0 返回 0，大于上限返回上限，区间内保持不变；不要修改验收测试。
@file src/clamp.js
@file test/clamp.test.js
@check node --test test/clamp.test.js
```

## 安全与权限边界

- reviewer 仅允许 `boost_reveal`、`read`、`glob`、`grep`；`edit`、`write`、`bash`、`pwsh`、`subagent` 等工具由共享运行时的角色守卫硬性拒绝。worker 允许 `read`、`glob`、`grep`、`edit`、`write`、`bash`、`pwsh`。
- `boost_reveal` 只对本次运行 `arm` 的 reviewer 子会话可用；初判一经接受即锁定。
- reviewer 的 `setup` 注册 `boost_reveal` 并监听 `tools/result`；若运行时不保留注册或监听，角色启动失败而不是带着不可确认的揭示继续运行。
- 若 Host 的 post-execute 策略拦截或篡改了 `boost_reveal` 返回的执行者报告，本次运行直接报错并只展示已封存的盲审初判，绝不伪造「最终比对」。
- 未显式传 `@file` 时，Host 自动采样 Git 工作区变更文件与 `git diff HEAD`（每个文件首 400 行、最多 12,000 字符），且复核员可自行用 `read`/`glob`/`grep` 追踪调用链。
