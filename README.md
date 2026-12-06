# dk-dsh-helm

本仓库的插件共用[版本号](VERSION)，统一发版，可按需单独安装。目标宿主为 DSH `0.2.2-rc.5`。

| 插件 | 适用场景 |
| --- | --- |
| [Boost](packages/boost/README.md) | 一个执行者完成任务，一个独立复核者先做盲审，再对照执行报告。 |
| [Swarm](packages/swarm/README.md) | 在新会话选择 `Mode → Swarm mode`，普通问题由主代理直接回答；适合独立分工、需要独立核验或你明确要求时，才启用团队和黑板。 |
| [Pstack](packages/pstack/README.md) | 在新会话选择 `Mode → Pstack mode`，按任务调用 pstack 工程流程；从查设计缘由到修缺陷、比较实现，各用对应的步骤和验收证据。 |
| [Teamwork](packages/teamwork/README.md) | 先人工确认规格，再按工程路线派工、运行验收并独立审计。 |

在 DSH 的测试 profile 中选择相应的插件子目录安装，也可在该子目录运行 `npm pack` 生成单独的安装包。安装前请阅读各插件说明中的权限、工作区和验证边界。
