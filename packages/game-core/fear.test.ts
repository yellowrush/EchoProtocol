import { test, expect } from "vitest";
import { create, act, tick, view, W } from "./game.ts";
const p = 6 * W + 6;
function hall(level = 1) {
  const g = create(4, 888, level);
  g.map.fill(0);
  for (let i = -4; i < 23; i++) g.map[p + i] = 1;
  g.traps = [];
  g.doors = [];
  g.locks = [];
  g.windows = [];
  g.eye.pos = p;
  g.eye.dir = 1;
  return g;
}
function advance(g: ReturnType<typeof hall>, n: number) {
  for (let i = 0; i < n; i++) tick(g);
}
test("echo pauses patrol then investigates and searches without tracking the caller", () => {
  const g = hall();
  g.players[1].pos = p - 3;
  act(g, 1, "echo");
  g.players[1].pos = W + 1;
  expect(g.ai.mode).toBe("alert");
  advance(g, 2);
  expect(g.eye.pos).toBe(p);
  advance(g, 3);
  expect(g.eye.pos).toBe(p - 3);
  expect(g.ai.mode).toBe("search");
  expect(view(g, 2)).not.toHaveProperty("ai");
  advance(g, 10);
  expect(g.ai.mode).toBe("patrol");
});
test("pursuit accelerates, only physical contact captures", () => {
  const g = hall();
  g.players[0].pos = p + 6;
  advance(g, 3);
  expect(g.eye.pos).toBeGreaterThan(p + 3);
  expect(g.players[0].hp).toBe(4);
  tick(g);
  expect(g.players[0].caught).toBe(true);
  expect(g.players[0].hp).toBe(3);
});
function slam(locked = false) {
  const g = hall(),
    d = p + 3;
  g.doors = [d];
  if (locked) {
    g.locks = [d];
    g.keyHolder = 0;
  }
  g.players[0].pos = d + 1;
  tick(g);
  act(g, 0, "use");
  return { g, d };
}
test("only a witnessed retreat through an ordinary door allows three impacts", () => {
  const { g, d } = slam();
  advance(g, 6);
  expect(g.map[d]).toBe(0);
  expect(view(g, 0).damage[d]).toBeGreaterThan(0);
  advance(g, 3);
  expect(g.map[d]).toBe(1);
  expect(g.broken).toContain(d);
  act(g, 0, "use");
  expect(g.map[d]).toBe(1);
  const other = slam(true);
  advance(other.g, 14);
  expect(other.g.map[d]).toBe(0);
  const quiet = hall();
  quiet.doors = [d];
  quiet.players[0].pos = d + 1;
  act(quiet, 0, "use");
  advance(quiet, 18);
  expect(quiet.map[d]).toBe(0);
});
test("fast footsteps and discharge make noise without revealing paths", () => {
  const g = hall();
  g.players[2].pos = p - 2;
  act(g, 2, "left", undefined, 500);
  expect(g.lure).toEqual([]);
  act(g, 2, "left", undefined, 665);
  expect(g.lure.at(-1)).toBe(p - 4);
  g.lure = [];
  act(g, 2, "skill");
  expect(g.lure.at(-1)).toBe(p - 4);
});

test("crossing a door between two AI ticks preserves the witnessed route", () => {
  const g = hall();
  g.doors = [p + 4];
  g.players[0].pos = p + 3;
  tick(g);
  act(g, 0, "right");
  act(g, 0, "right");
  act(g, 0, "use");
  expect(g.ai.door).toBe(p + 4);
});

test("quiet steps leave no traces and cannot silence a trap", () => {
  const g = hall();
  g.players[0].pos = p - 1;
  act(g, 0, "quiet-left");
  expect(g.players[0].pos).toBe(p - 2);
  expect(g.waves).toEqual([]);
  expect(g.lure).toEqual([]);
  g.traps = [p - 3];
  act(g, 0, "quiet-left");
  expect(g.lure.at(-1)).toBe(p - 3);
});
test("window warning resets on retreat, sustained exposure triggers investigation without capture", () => {
  const g = hall();
  g.windows = [p + W];
  g.map[p + 2 * W] = g.map[p + 3 * W] = 1;
  g.players[0].pos = p + 2 * W;
  tick(g);
  expect(view(g, 0).exposure).toBe(1);
  act(g, 0, "down");
  expect(view(g, 0).exposure).toBe(0);
  act(g, 0, "up");
  advance(g, 3);
  expect(g.ai.mode).toBe("investigate");
  expect(g.players[0].hp).toBe(4);
  expect(g.eye.pos).toBe(p);
});
test("carrier emits new location only every eight seconds, spirit alone feels intent", () => {
  const g = hall();
  g.open = true;
  g.owner = 1;
  g.core = p + 19;
  g.players[1].pos = g.core;
  act(g, 1, "use");
  expect(g.lure.at(-1)).toBe(g.core);
  expect(view(g, 3).intent).toBe("alert");
  expect(view(g, 0).intent).toBeNull();
  g.players[1].pos = p + 22;
  advance(g, 15);
  expect(g.lure.at(-1)).toBe(g.core);
  tick(g);
  expect(g.lure.at(-1)).toBe(p + 22);
});

test("surgical watcher trades vision for sensitive hearing", () => {
  const a = hall(1),
    b = hall(3);
  for (const g of [a, b]) g.players[0].pos = p + 5;
  expect(view(a, 0).beam).toContain(p + 5);
  expect(view(b, 0).beam).not.toContain(p + 5);
  for (const g of [a, b]) {
    g.players[0].pos = p + 3;
    act(g, 0, "right");
  }
  expect(a.lure).toEqual([]);
  expect(b.lure.at(-1)).toBe(p + 4);
});
test("engineer brace absorbs two extra strikes and never locks an exit", () => {
  const { g, d } = slam();
  g.players[2].pos = d + 1;
  act(g, 2, "skill");
  expect(view(g, 2).braces).toContain(d);
  expect(g.players[2].cool).toBeGreaterThan(0);
  advance(g, 9);
  expect(g.map[d]).toBe(0);
  advance(g, 4);
  expect(g.map[d]).toBe(1);
  const h = hall();
  h.doors = [p + 6];
  h.map[p + 6] = 0;
  h.players[2].pos = p + 5;
  act(h, 2, "skill");
  act(h, 2, "use");
  expect(h.map[p + 6]).toBe(1);
  expect(h.braces).toEqual([]);
});
test("isolate accelerates and searches longer", () => {
  const g = hall(5);
  g.players[0].pos = p + 6;
  advance(g, 3);
  expect(g.players[0].caught).toBe(true);
  const b = hall(5);
  b.ai.mode = "investigate";
  tick(b);
  advance(b, 9);
  expect(b.ai.mode).toBe("search");
});

test("a confirmed glimpse routes to a closed entrance, never through glass", () => {
  const g = hall(),
    d = p + 2 + W;
  g.windows = [p + W];
  g.doors = [d];
  for (let i = 0; i <= 2; i++) g.map[p + 2 * W + i] = 1;
  g.players[0].pos = p + 2 * W;
  advance(g, 3);
  expect(g.lure).toEqual([p + 1, p + 2]);
  expect(g.ai.door).toBe(-1);
});
test("spirit warning shares intent without disclosing the monster position", () => {
  const g = hall();
  g.ai.mode = "hunt";
  act(g, 3, "warn");
  expect(view(g, 1).marks[0].kind).toBe("spotted");
  expect(view(g, 1).eye).toBeNull();
  act(g, 3, "warn");
  expect(g.marks).toHaveLength(1);
});
