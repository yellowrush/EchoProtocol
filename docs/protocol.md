# WebSocket v1

连接 /?room=AB12，四位大写字母或数字，满员、非法、局中加入关闭码 4000。身份取 socket 的房内序号，id 从 0 起。客户端 JSON 最大 256 字节，例如 `{"key":"mark","pos":24}`。位置从零起，y × 23 + x。

start 仅房主且至少两人。up/down/left/right 间隔 115ms，use 间隔 180ms，echo/warn/mark 共用 300ms。echo 固定脚下，其余可选可通行格。无效命令忽略。

服务端 Packet 包含 room、id、count、seconds，开始后附 game。map 以 1 表示通路。无权查看时 pads/traps 为空数组，cell/core 为 -1。owner=-1 表示无人持有。phase 取 playing/won/lost。marks 保留最近 12 个，持续约 6 秒。断线无续局。

skill 使用独立职业能力，与 use 共用 180ms 输入间隔。每 500ms 服务端 tick。快照附 role、step、beam、eye（不可见为 null）、waves（仅声纳，id=-1 为巡目），玩家附 gaze 与 cool。blind 与 cool 单位为半秒。眼睛位置与射线分别裁剪。