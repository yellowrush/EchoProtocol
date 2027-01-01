# 技术架构

apps/server 使用 Node 24 原生 TS 擦除，单进程 HTTP 托管 apps/web/dist 与 ws。rooms 按四位码索引，空房销毁。输入事件立即结算并广播，每 500ms 补发倒计时及快照。发送缓冲超过 64 KiB 跳过该帧。15 秒心跳检查。

packages/game-core 用种子驱动深度优先生成连通树，额外通道插入陷阱。act 处理规则，view 投影角色私有数据。packages/protocol 共享方向、命令及快照类型。platform-adapter 封装浏览器网络与提示音，assets 存像素绘制，apps/web 绑定 Canvas 和输入。

Railway 预案为 Node 24 单实例，安装全部依赖后 pnpm build，pnpm start，代理需支持 WebSocket Upgrade 和 HTTPS。同源自动用 WSS。独立静态托管需另配反向代理或修改适配层。房间仅内存，重启丢失。公开部署前需评估 Origin 校验、连接配额和滥用防护。
