import { expect, test } from "vitest";
import { create, view, act, tick, W } from "./game.ts";
test("four roles and private movement traces", () => {
  const g = create(4, 8);
  expect(g.players.map((_, i) => view(g, i).role)).toEqual([
    "光谱",
    "声纳",
    "工程师",
    "灵媒",
  ]);
  g.map[W + 2] = 1;
  act(g, 2, "right");
  expect(view(g, 1).waves[0].pos).toBe(W + 2);
  for (const id of [0, 2, 3]) expect(view(g, id).waves).toEqual([]);
  g.players[2].pos = g.cell;
  act(g, 2, "use");
  expect(g.owner).toBe(-1);
});
test("walls break sight, contact hurts and spirit blinds", () => {
  const g = create(4, 9),
    p = 6 * W + 6;
  g.eye.pos = p;
  g.eye.dir = 1;
  g.players[0].pos = p + 2;
  g.map[p + 2] = 1;
  g.map[p + 1] = 0;
  expect(view(g, 0).beam).not.toContain(p + 2);
  g.map[p + 1] = 1;
  tick(g);
  expect(g.players[0].hp).toBe(4);
  tick(g);
  tick(g);
  expect(g.players[0].hp).toBe(3);
  act(g, 3, "skill");
  expect(view(g, 0).beam).toEqual([]);
  expect(view(g, 3).eye).toBeNull();
  g.players[3].pos = p + 3;
  expect(view(g, 3).eye).toBeTruthy();
  expect(view(g, 2).eye).toBeNull();
});
test("local electrical discharge permanently clears nearby traps only", () => {
  const g = create(3, 5);
  g.traps = [W + 2, 12 * W + 3];
  act(g, 0, "skill");
  expect(g.traps).toHaveLength(2);
  act(g, 2, "skill");
  expect(g.traps).toEqual([12 * W + 3]);
  g.players[2].pos = 12 * W + 3;
  act(g, 2, "skill");
  expect(g.traps).toHaveLength(1);
});

test("patrol makes short-lived sound and the wall breaks a lock", () => {
  const g = create(2, 33);
  g.eye.pos = 5 * W + 4;
  g.eye.dir = 1;
  g.map[g.eye.pos + 1] = 1;
  g.map[g.eye.pos + 2] = 1;
  g.players[0].pos = g.eye.pos + 2;
  tick(g);
  expect(g.players[0].gaze).toBe(1);
  g.players[0].pos = W + 1;
  tick(g);
  expect(g.players[0].gaze).toBe(0);
  g.players[1].pos = g.eye.pos - 1;
  expect(view(g, 1).waves.some((w) => w.id === -1)).toBe(true);
  act(g, 1, "skill");
  expect(g.eye.blind).toBe(0);
  for (let j = 0; j < 3; j++) tick(g);
  expect(view(g, 1).waves.every((w) => w.step > 2)).toBe(true);
});
test("patrol spawns away from objectives and stays on paths", () => {
  const starts = new Set<number>();
  for (let i = 1; i <= 50; i++) {
    const g = create(4, i);
    starts.add(g.eye.pos);
    expect([...g.pads, g.core, g.exit, g.cell]).not.toContain(g.eye.pos);
    for (let j = 0; j < 80; j++) {
      tick(g);
      if (!g.map[g.eye.pos]) throw Error("patrol left map");
    }
  }
  expect(starts.size).toBeGreaterThan(10);
});
