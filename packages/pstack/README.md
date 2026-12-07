# Pstack · 按任务选择工程流程

在 DSH 新会话里使用 [pstack](https://github.com/cursor/plugins/tree/ab87fbc2134ca71833bfb23e44ac4cb398960053/pstack) 的工程方法。**入口是 `Mode → Pstack mode`**，与同仓 Swarm 的入口并列；不需要输入斜杠命令，也不需要安装 Swarm、Boost 或 Teamwork。普通问题直接回答，需要流程时才读取对应的手册、使用工具或派子代理。

## 最短试用路径

1. 先创建 `~/Documents/deepseek-harness/.plugin-packages/`，再在本目录运行 `npm pack --pack-destination "$HOME/Documents/deepseek-harness/.plugin-packages"`。打包成功后，在 DSH `0.2.2-rc.5` 测试 profile 的插件管理中添加生成的 `.tgz`，不要直接添加源码目录。
2. **新建会话**，在 **Mode** 里选择 **Pstack mode**，选好目标仓库后直接描述任务。安装不会改变 Standard、既有会话或仓库里的技能。
3. 在有完整历史的本仓库试一句：「为什么选择 Swarm mode 不会自动建团队？这是后来加的权限限制吗？给提交依据，不改代码。」预期能找到 `83488bb` 的“按需启动团队协作”，并区分功能变更和权限修复；在其他仓库查不到依据时，应明确说没有。

| 换一个任务 | 应看到的不同结果 |
| --- | --- |
| 「这个输入会让解析器报错，修好并留一个回归用例。」 | 先复现，再查根因；对同一输入给出修复前后的检查结果。 |
| 「并行试两种缓存实现，用同一份输入测，用数据选一个。」 | 隔离候选实现，用相同标准比较并说明取舍；如果无法做到独立比较，就说明缺什么。 |
| 「帮我看这个 PR 是否能交付，不要合并。」 | 在授权范围内核查当前 head 的测试、评审和阻塞项；区分不可见和已通过，不推送或合并。 |

## 覆盖范围与边界

上游 `poteto-mode` 在这里叫 `pstack-mode`。[入口路由表](skills/pstack-mode/SKILL.md)按需连接 22 条主流程、24 条工程原则，以及调查历史、方案对比、分工、评审、写作和验证等辅助流程。两个上游代理角色以任务简报传给原生 DSH 子代理，不是新注册的模型类型。选择模式不会自动开启多人团队。只有这个模式保留 `pstack-mode` 这个技能名：即使仓库有同名技能，模式也使用随包入口；其他名称的项目和用户技能仍按 DSH 的规则加载。

- **模型：** 默认使用当前会话获准的路由。可以说「配置 pstack 的角色模型」；确认后只保存项目级 `.dsh/pstack-models.md`，不改全局 profile。不保证有跨厂商评审模型；不可用时要披露。
- **外部集成：** 不自带 Cursor 的 Bugbot、Benny、云代理、team-kit 或 GitHub 凭据。需要远程讨论、CI 或外部评审时，用已有且获准的集成；条件不足时，明确哪些结论还没有证据。`statechart` 不附带 TLC/Lean 执行器，`ketchup-video` 不附带渲染器；示意图或分镜不算验证结果或成片。
- **权限：** 模式不授权发布、定时任务、删除、付费探测、外发或部署。工作区、工具权限、并发上限仍由宿主控制。没有真实 UI 或没有运行许可时，只报告已做的检查。

[宿主操作映射](skills/pstack-mode/adapter.md)说明工具、角色、模型设置和降级行为；[移植清单](UPSTREAM.md)和[上游许可证](LICENSE.upstream)记录来源。这里对齐的是任务选择、关键步骤和证据要求，不是逐字翻译，也不是对每次模型执行结果的保证。

## 在 Chronos 中使用 Pstack mode

在与 Chronos 相同的 DSH profile 中安装兼容的 Pstack 插件，然后在 **Chronos 设置首页 → 任务执行模式** 选择 **Pstack mode**。新 Issue 使用已注册的原生预设 `pstack` 和随包的 `pstack-mode` 技能，在独立 worktree 中按 Chronos 的权限运行。原生模式使用当前 DSH 已配置的模型，不需要单独的 CLI、runner 配置或另一套模型凭据。本包不再提供 `pstack-issue-solver`。

**从旧版独立执行器切换：** 先在 Chronos 为新 Issue 选择原生 Pstack，再让旧轮次走完。已入队、执行中、待复验、等 CI、待审批、待交付或需要重试的旧记录仍可能依赖原端点。只要还有旧记录需要恢复、验证或交付，就保留已安装的旧版 Pstack 和 CLI，保持原端点、固定的命令路径和配置、凭据及账本可用且不变；确认没有这类依赖后再升级 Pstack。切换只影响新 Issue，不会自动迁移旧轮次或账本。

## 本地验证

在本目录执行 `npm test` 会检查流程覆盖、打包内容和模式提示。宿主集成用例默认跳过；要验证预设组合、作用域和打包技能的真实加载，需要 DSH `0.2.2-rc.5` 的运行时。在 DSH Desktop 的 macOS shell 中可运行：

```sh
DSH_TEST_RUNTIME="${DSH_INSTALL_DIR:?}/package.json" ELECTRON_RUN_AS_NODE=1 \
  "${DSH_NODE_EXECUTABLE:?}" --test test/*.test.js
```

测试使用临时目录，不会安装到当前 profile。上表也可用于新会话的手动验收；内容清单通过不代表每个流程都在真实项目中跑过。
