import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { WebSocketServer, type WebSocket } from "ws";
import {
  create,
  act,
  moveDelay,
  view,
  tick,
} from "../../packages/game-core/game.ts";
import { commands, signals } from "../../packages/protocol/index.ts";
const http = createServer(async (req, res) => {
  const path = req.url!.split("?")[0];
  try {
    if (!/^\/(assets\/[\w.-]+)?$/.test(path)) throw Error();
    const data = await readFile(
      new URL(
        "../web/dist" + (path === "/" ? "/index.html" : path),
        import.meta.url,
      ),
    );
    res.setHeader(
      "Content-Type",
      path.endsWith(".js")
        ? "text/javascript"
        : path.endsWith(".css")
          ? "text/css"
          : "text/html; charset=utf-8",
    );
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
type Room = {
  peers: WebSocket[];
  game?: ReturnType<typeof create>;
  end: number;
};
const rooms = new Map<string, Room>();
function send(room: string, r: Room) {
  const seconds = Math.max(0, Math.ceil((r.end - Date.now()) / 1000));
  const g = r.game;
  if (g && g.phase === "playing" && !seconds) {
    g.phase = "lost";
    g.reason = "氧气耗尽";
  }
  r.peers.forEach((ws, id) => {
    if (ws.readyState === 1 && ws.bufferedAmount < 65536)
      ws.send(
        JSON.stringify({
          room,
          id,
          count: r.peers.length,
          seconds,
          game: g && view(g, id),
        }),
      );
  });
}
const server = new WebSocketServer({ server: http, maxPayload: 256 });
server.on("connection", (ws, req) => {
  const room =
    new URL(req.url!, "http://localhost").searchParams.get("room") || "";
  const r: Room = rooms.get(room) ?? { peers: [], end: 0 };
  if (
    !/^[A-Z0-9]{4}$/.test(room) ||
    r.peers.length >= 4 ||
    r.game?.phase === "playing"
  ) {
    ws.close(4000, "Unavailable");
    return;
  }
  rooms.set(room, r);
  r.peers.push(ws);
  send(room, r);
  let next = 0,
    useAt = 0,
    ping = 0,
    echoAt = 0,
    alive = true;
  ws.on("pong", () => (alive = true));
  const heartbeat = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    ws.ping();
  }, 15000);
  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    const key = msg?.key,
      id = r.peers.indexOf(ws),
      now = Date.now();
    if (id < 0 || !commands.includes(key)) return;
    if (key === "start") {
      if (id || r.peers.length < 2 || r.game?.phase === "playing") return;
      const seed =
        process.env.NODE_ENV === "test" && process.env.ECHO_TEST_SEED
          ? Number(process.env.ECHO_TEST_SEED)
          : now;
      r.game = create(r.peers.length, seed);
      r.end = now + 900000;
    } else {
      if (r.game?.phase !== "playing" || now >= r.end) return;
      if (signals.includes(key)) {
        if (key === "echo") {
          if (now < echoAt) return;
          echoAt = now + 300;
        } else {
          if (now < ping) return;
          ping = now + 300;
        }
      } else {
        if (key === "use" || key === "skill") {
          if (now < useAt) return;
          useAt = now + 180;
        } else {
          if (now < next) return;
          next =
            now +
            Math.max(moveDelay(r.game, id), key.startsWith("quiet-") ? 290 : 0);
        }
      }
      act(r.game, id, key, msg.pos, now);
    }
    send(room, r);
  });
  ws.on("close", () => {
    clearInterval(heartbeat);
    r.peers.splice(r.peers.indexOf(ws), 1);
    if (!r.peers.length) {
      rooms.delete(room);
      return;
    }
    if (r.game?.phase === "playing") {
      r.game.phase = "lost";
      r.game.reason = "队员连接中断";
    }
    send(room, r);
  });
});
setInterval(() => {
  for (const [room, r] of rooms) {
    if (r.game?.phase === "playing") {
      tick(r.game);
      r.game.marks = r.game.marks.filter((m) => Date.now() - m.time < 6000);
      send(room, r);
    }
  }
}, 500);
http.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
  console.log("EchoProtocol ready"),
);
