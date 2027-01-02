# WebSocket v2

连接 /?room=AB12，四位大写字母或数字，满员、非法、局中加入关闭码 4000。身份取 socket 的房内序号，id 从 0 起。客户端 JSON 最大 256 字节，例如 `{"key":"mark","pos":24}`。位置从零起，y × 37 + x。

start 仅房主且至少两人。up/down/left/right 常规间隔 115ms，被注视时 310ms，持续 5 次判定后 420ms，use 间隔 180ms，echo 与 warn/mark 分别有 300ms 网络限流。玩法层 ping 共用 6 tick，echo 独立 24 tick。echo 固定脚下，warn/mark 仅接受 3 格内直视通路，省略位置时使用脚下。无效命令忽略。

服务端 Packet 包含 room、id、count、seconds，仅游戏进行时附 game。结算时原队员收到 result（phase、reason），新玩家只收大厅信息。重开清除 result。map 以 1 表示通路。无权查看时 pads/traps 为空数组，cell/core 为 -1。owner=-1 表示无人持有。game.phase 为 playing，result.phase 为 won 或 lost。marks 每人保留一个普通信号和一个回声，持续约 6 秒。断线无续局。

skill 使用独立职业能力，与 use 共用 180ms 输入间隔。每 500ms 服务端 tick。快照附 role、step、beam、eye（不可见为 null）、waves（仅声纳，id=-1 为巡目），玩家附 gaze 与 cool。blind 与 cool 单位为半秒。眼睛位置与射线分别裁剪。
map 未知格为 -1，视野外队友 pos 与出口为 -1。targets 是可点格，scan 为当前回声路径，temporary 是其中不可直视的格，不写入记忆。returnPos 为发声瞬间的巡目位置或 -1。服务端不发送追踪路径。

zones 为按格裁剪的科室名，未知位置为空字符串。props、searched 仅发直视内容，毗邻可见地面的墙砖只补绘墙体。急救包沿用 use，由服务器结算。

所有交互使用 {"key":"use"}，180ms 限流，服务器验证邻接、通行权、占用和门冷却。nearbyDoor 为服务端选定的相邻门格，无门时为 -1。doors 包括直视、视野边沿和回声触及的门，map 值 0 关闭、1 开启。locks 为可见钥匙门，busy 为冷却中的可见门。key 为可见钥匙格或 -1，keyHolder 为持钥匙者的玩家下标，-1 表示无人持有。sounds 仅发送到事件发生时听见的客户端，包含 id、pos、open、step，按楼层及 id 去重。

action 是当前 E 按钮的服务端提示。trapped 为被困状态，caught 为巡目捕获标记，facing 为最后移动方向的格偏移。meds 是共享包数量，搜到前不发送藏匿位置。waves 的 id 为 -1 巡目、-2 开门、-3 关门，非负为玩家下标。


仅 P2 可发送 echo。P1 的 Q 映射至 skill。windows 为观察窗坐标，peek 为当前窗边视野，light、lightTicks 和 lit 描述光锚位置、剩余半秒数与共享照明区域。echoResponse 记录发声瞬间的结果（miss 未听到、investigate 接受声源、busy 未改道、blocked 门阻隔、rest 闭眼），仅在扫描期间反馈给 P2。

方向指令可加 quiet- 前缀，服务端限制静步速度。exposure 是个人窗边暴露进度，intent 只给灵媒，pulseIn 按半秒计。ai 和寻路不下发。

巡目只下发职业可感知的信息，threat 是附近移动声的距离档位。可见门的 damage、braces、broken 分别表示撞击数、加固和损坏。impact 表示撞击声音。P3 仍发 skill，由服务端根据相邻门决定加固或放电。P4 追猎警报由服务端把 warn 转成 spotted。

救援保护 guard 按半秒计。仅发送允许公开的游戏字段，队友视野外隐藏朝向，职业技能计时仅本人可见。浏览器 Origin 的主机与端口需匹配 Host，反向代理须保留 Host。无 Origin 的原生客户端可连接。单进程限制 64 个房间、128 个连接，每连接每秒最多 48 条消息。
