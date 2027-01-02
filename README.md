# EchoProtocol · 回声协议

2–4 人同房的废弃医院合作游戏。需要 Node.js 24、pnpm 10.12.4。仓库根目录执行

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm build
corepack pnpm start
```

打开 http://localhost:3000 ，两台设备在同一局域网可使用主机局域网 IP。输入相同四位代号，P1 开局。默认 PORT=3000。修改前端后重新 build。

- WASD 或方向键移动，E 交互。手机按住十字键滑动转向，松手或滑回中心停止，另一指可同时点技能和交互。横屏时左右分区操作。
- R 警告，F 标记脚下。左键标记、右键警告，只能指向自己直视 3 格内的通路，共用约 3 秒冷却。
- 声纳 Q 探测 10 步内的通路和陷阱 3 秒，能引来 14 步内的巡目，冷却 12 秒。光谱 Q 留下共享光锚 4 秒，冷却 16 秒。贴近观察窗可查看对侧扇形区域。
- 光谱标出两个 ◎，两人各踩一个。光谱在 ϟ 按 E，靠近声纳再按 E。声纳在 ◆ 按 E。全员重叠到 ⇧，任一人按 E。详见 [GDD](docs/GDD.md)。

```sh
corepack pnpm test
corepack pnpm exec playwright install chromium --only-shell
corepack pnpm e2e
```

E2E 需要已构建页面和空闲端口 3198。测试范围与限制见 [清单](docs/MVP.md)。[架构](docs/architecture.md) · [协议](docs/protocol.md) · [美术](docs/art.md) · [声音](docs/audio.md) · [微信](docs/wechat.md) · [计划](docs/plan.md)

MIT，见 LICENSE。

四人依次为光谱、声纳、工程师、灵媒。P3 空格清刺，P4 空格遮蔽巡目，手机点击技能按钮。红色视线内要尽快移开。详见 [四职业与巡目](docs/GDD.md#四职业与巡目)。

第七医院的近景随角色移动。点击全层图切换到已探索区域。绿灯门框中间可通行，贴近金点柜子按 E 搜索，每层仅一包。受伤后在空地按 E 治疗。红三角会困住玩家，队友靠近按 E 拉起。详见 [医院搜救](docs/GDD.md#医院搜救)。

靠近门按 E。到药房金钥匙上按 E，只有拾取者能开关手术室，队友可在开门后通行。开关门声沿通路传播 6 步，会引来巡目。

每层为 37×25 格。踩坑或与睁眼的巡目接触会损失 1 HP 并被困。被注视时移动减速，趁早绕到墙后。靠近被困队友按 E 救援。

追猎更新：按住 Shift 或点十字键中心静步，久站窗边可能暴露。工程师贴近关闭的普通门用技能加固，灵媒在追猎时按 R 提醒全队。取得核心后每 8 秒暴露声纳的位置。

本版本使用 WebSocket v2，更新后重启服务器并刷新各设备页面。获救后青色轮廓代表短暂防捕获保护，仍需避开陷阱。
