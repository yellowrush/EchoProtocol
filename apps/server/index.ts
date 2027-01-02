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
import {
  commands,
  signals,
  type Packet,
} from "../../packages/protocol/index.ts";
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
const results = new WeakMap<WebSocket, Packet["result"]>();
const maxRooms = 64,
  maxPeers = 128;
function inRoom(code: string, r: Room, run: () => void) {
  if (rooms.get(code) !== r) return;
  try {
    run();
  } catch (error) {
    console.error("Room closed after unexpected error", error);
    rooms.delete(code);
    for (const peer of r.peers) peer.terminate();
  }
}
function validOrigin(origin: string | undefined, host: string | undefined) {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      url.host === host?.toLowerCase()
    );
  } catch {
    return false;
  }
}
function send(room: string, r: Room) {
  const seconds = Math.max(0, Math.ceil((r.end - Date.now()) / 1000));
  const g = r.game;
  if (g && g.phase === "playing" && !seconds) {
    g.phase = "lost";
    g.reason = "氧气耗尽";
  }
  if (g && g.phase !== "playing") {
    const result = { phase: g.phase, reason: g.reason };
    for (const peer of r.peers) results.set(peer, result);
    r.game = undefined;
    r.end = 0;
  }
  r.peers.forEach((ws, id) => {
    if (ws.readyState !== 1) return;
    if (ws.bufferedAmount >= 65536 && r.game) return;
    ws.send(
      JSON.stringify({
        room,
        id,
        count: r.peers.length,
        seconds,
        game: r.game && view(r.game, id),
        result: results.get(ws),
      }),
    );
  });
}
const server = new WebSocketServer({ server: http, maxPayload: 256 });
server.on("error", (err) => console.error("WebSocket server error", err));
server.on("connection", (ws, req) => {
  ws.on("error", () => ws.terminate());
  let room: string;
  try {
    room = new URL(req.url!, "http://localhost").searchParams.get("room") ?? "";
  } catch {
    ws.close(4000, "Unavailable");
    return;
  }
  if (
    !validOrigin(req.headers.origin, req.headers.host) ||
    server.clients.size > maxPeers ||
    (!rooms.has(room) && rooms.size >= maxRooms)
  ) {
    ws.close(4000, "Unavailable");
    return;
  }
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
  let next = 0,
    useAt = 0,
    ping = 0,
    echoAt = 0,
    alive = true;
  ws.on("pong", () => (alive = true));
  const heartbeat = setInterval(() => {
    if (!alive || ws.readyState !== 1) return ws.terminate();
    alive = false;
    ws.ping();
  }, 15000);
  let period = Date.now(),
    received = 0;
  ws.on("message", (raw, isBinary) =>
    inRoom(room, r, () => {
      if (Date.now() - period >= 1000) {
        period = Date.now();
        received = 0;
      }
      if (++received > 48) {
        ws.close(4008, "Rate limit");
        return;
      }
      if (isBinary || ws.readyState !== 1) return;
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
        for (const peer of r.peers) results.delete(peer);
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
              Math.max(
                moveDelay(r.game, id),
                key.startsWith("quiet-") ? 290 : 0,
              );
          }
        }
        act(r.game, id, key, msg.pos, now);
      }
      send(room, r);
    }),
  );
  ws.on("close", () => {
    clearInterval(heartbeat);
    inRoom(room, r, () => {
      const seat = r.peers.indexOf(ws);
      if (seat < 0) return;
      r.peers.splice(seat, 1);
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
  inRoom(room, r, () => send(room, r));
});
setInterval(() => {
  for (const [room, r] of rooms) {
    if (r.game?.phase === "playing") {
      inRoom(room, r, () => {
        if (!r.game) return;
        if (Date.now() < r.end) tick(r.game);
        r.game.marks = r.game.marks.filter((m) => Date.now() - m.time < 6000);
        send(room, r);
      });
    }
  }
}, 500);
http.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
  console.log("EchoProtocol ready"),
);
