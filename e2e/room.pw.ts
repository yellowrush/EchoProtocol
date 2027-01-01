import { test, expect } from "@playwright/test";
import { WebSocket } from "ws";
import type { Packet } from "../packages/protocol/index.ts";
test("four sockets, capacity, hidden state, restart", async () => {
  const peers: WebSocket[] = [],
    frames: Packet[] = [];
  try {
    for (let i = 0; i < 4; i++) {
      const ws = new WebSocket("ws://127.0.0.1:3198/?room=TEST");
      peers.push(ws);
      ws.on("message", (m) => (frames[i] = JSON.parse(m.toString())));
      await expect.poll(() => frames[i]?.id).toBe(i);
    }
    const extra = new WebSocket("ws://127.0.0.1:3198/?room=TEST");
    expect(await new Promise((resolve) => extra.on("close", resolve))).toBe(
      4000,
    );
    const start = () => peers[0].send('{"key":"start"}');
    start();
    await expect.poll(() => frames[3].game?.players.length).toBe(4);
    expect(frames[3].game?.pads).toEqual([]);
    expect(frames[0].game?.traps).toEqual([]);
    peers[3].close();
    await expect.poll(() => frames[0].game?.phase).toBe("lost");
    start();
    await expect.poll(() => frames[1].game?.players.length).toBe(3);
    expect(frames[1].game?.phase).toBe("playing");
  } finally {
    peers.forEach((p) => p.close());
  }
});
