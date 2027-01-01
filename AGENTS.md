# EchoProtocol 开发约定

- 从 develop 建分支。先查 docs/plan.md 与对应 .agents/skills，再写能复现问题的失败测试。记录随机种子、人数、操作序列。
- game-core 只接受状态与输入。禁止 DOM、网络和客户端权威坐标。修改角色能力同时检查 view 与协议，禁止把答案藏在前端。
- 核心改动跑 pnpm test。协议或画面改动追加 pnpm build、pnpm e2e。报告实际平台和未测项，避免提交 dist、凭证和用户数据。
- 保留 LICENSE。每个玩法变更同步 GDD、技能中的约束及相关测试。
