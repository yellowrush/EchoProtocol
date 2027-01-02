import { test, expect } from "vitest";
import { create, act, view, tick, W } from "./game.ts";
const p = 6 * W + 6;
function hall() {
  const g = create(4, 8);
  g.map.fill(0);
  for (let i = -2; i <= 18; i++) g.map[p + i] = 1;
  g.eye.pos = p;
  g.eye.dir = 1;
  g.doors = [];
  g.windows = [];
  g.traps = [p + 3];
  return g;
}
test("chases visible player, then checks last sighting", () => {
  const g = hall();
  g.players[0].pos = p + 5;
  tick(g);
  expect(g.eye.pos).toBe(p + 1);
  g.players[0].pos = W + 1;
  tick(g);
  expect(g.eye.pos).toBe(p + 2);
  expect(g.lure.at(-1)).toBe(p + 5);
});
test("only sonar scans, reveals traps for three seconds and alerts past a closed door", () => {
  const g = hall();
  g.eye.pos = p + 11;
  g.doors = [p + 6];
  g.map[p + 6] = 0;
  for (const id of [0, 2, 3]) act(g, id, "echo");
  expect(g.marks).toHaveLength(0);
  g.players[1].pos = p;
  expect(view(g, 1).traps).toEqual([]);
  act(g, 1, "echo");
  expect(view(g, 1).traps).toEqual([p + 3]);
  expect(view(g, 1).scan).not.toContain(p + 7);
  expect(g.lure.at(-1)).toBe(p + 7);
  for (let i = 0; i < 6; i++) tick(g);
  expect(view(g, 1).traps).toEqual([]);
});
test("spectrum light reveals teammates but does not cross walls", () => {
  const g = hall();
  g.players[0].pos = p;
  g.map[p + 4] = 0;
  act(g, 0, "skill");
  expect(view(g, 2).map[p + 3]).toBe(1);
  expect(view(g, 2).map[p + 5]).toBe(-1);
  for (let i = 0; i < 8; i++) tick(g);
  expect(view(g, 2).map[p + 3]).toBe(-1);
});
test("window cone requires adjacency and cannot be crossed", () => {
  const g = create(2, 7),
    w = g.windows[0];
  g.players[1].pos = w - W;
  g.map[w - 2 * W] = 1;
  expect(view(g, 1).peek).toContain(w + W);
  act(g, 1, "down");
  expect(g.players[1].pos).toBe(w - W);
  act(g, 1, "up");
  expect(view(g, 1).peek).toEqual([]);
});
