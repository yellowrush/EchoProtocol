import { test, expect } from "vitest";
import { create, act, tick, view, W } from "./game.ts";
import { dirs } from "../protocol/index.ts";
const p = 6 * W + 6;
function rescue() {
  const g = create(2, 42);
  g.map.fill(0);
  for (let i = -3; i <= 9; i++) g.map[p + i] = 1;
  g.traps = [];
  g.eye.pos = p;
  g.eye.dir = 1;
  g.players[0].pos = p + 1;
  g.players[1].pos = p + 2;
  tick(g);
  for (let i = 0; i < 4; i++) tick(g);
  act(g, 1, "use");
  g.players[1].pos = W + 1;
  return g;
}
test("late rescue protects from contact and pursuit then expires", () => {
  const g = rescue();
  tick(g);
  expect(g.players[0].caught).toBe(false);
  expect(g.players[0].hp).toBe(3);
  for (let i = 0; i < 5; i++) tick(g);
  g.eye.pos = g.players[0].pos;
  tick(g);
  expect(g.players[0].caught).toBe(true);
});
test("rescue covers walking through the eye but not pits", () => {
  const g = rescue();
  act(g, 0, "left");
  act(g, 0, "right");
  expect(g.players[0].trapped).toBe(false);
  g.traps = [p];
  act(g, 0, "left");
  expect(g.players[0].trapped).toBe(true);
  expect(g.players[0].caught).toBe(false);
});
test("doors and observation spots stay clear of traps", () => {
  for (const seed of [
    40,
    449,
    ...Array.from({ length: 150 }, (_, i) => i + 1),
  ]) {
    const g = create(2, seed);
    const spots = new Set([
      ...g.doors.flatMap((d) => Object.values(dirs).map((k) => d + k)),
      ...g.windows.flatMap((w) => [w - W, w + W]),
    ]);
    expect(
      g.traps.filter((t) => spots.has(t)),
      String(seed),
    ).toEqual([]);
  }
});
test("only sonar learns echo response; pursuit overrides lure", () => {
  const g = create(2, 42);
  g.map.fill(0);
  for (let i = -4; i <= 8; i++) g.map[p + i] = 1;
  g.eye.pos = p;
  g.eye.dir = 1;
  g.players[0].pos = p + 4;
  g.players[1].pos = p - 3;
  tick(g);
  act(g, 1, "echo");
  expect(view(g, 1).echoResponse).toBe("busy");
  expect(g.lure.at(-1)).toBe(p + 4);
  expect(view(g, 0).echoResponse).toBeNull();
});
test("internal fields stay private even when added after view implementation", () => {
  const g = create(2, 42);
  for (const x of [g, g.eye, g.players[1]])
    Object.assign(x, { internalOnly: "private" });
  g.eye.pos = g.players[0].pos + 1;
  expect(JSON.stringify(view(g, 0))).not.toContain("internalOnly");
});

test("repeated one-tick peeks cannot pin a patrolling watcher", () => {
  const g = create(2, 42);
  g.map.fill(0);
  for (let i = -4; i < 10; i++) g.map[p + i] = 1;
  g.eye.pos = p;
  g.eye.dir = 1;
  g.windows = [p + W];
  g.traps = [];
  g.players[0].pos = p + 2 * W;
  g.map[p + 2 * W] = g.map[p + 3 * W] = 1;
  for (let i = 0; i < 6; i++) {
    tick(g);
    act(g, 0, "down");
    act(g, 0, "up");
  }
  expect(g.eye.pos).not.toBe(p);
});
test.each(["miss", "investigate", "blocked", "rest"])(
  "echo response %s expires with scan",
  (expected) => {
    const g = create(2, 7);
    g.map.fill(0);
    g.doors = [];
    for (let i = 0; i <= 17; i++) g.map[p + i] = 1;
    g.eye.pos = p;
    g.eye.dir = -1;
    g.players[1].pos = p + (expected === "miss" ? 16 : 6);
    if (expected === "rest") g.eye.blind = 8;
    if (expected === "blocked") {
      g.doors = [p + 3];
      g.map[p + 3] = 0;
    }
    act(g, 1, "echo");
    expect(view(g, 1).echoResponse).toBe(expected);
    for (let i = 0; i < 6; i++) tick(g);
    expect(view(g, 1).echoResponse).toBeNull();
  },
);
