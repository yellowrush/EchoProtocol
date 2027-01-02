import { test, expect } from "vitest";
import { create, act, tick, view, W } from "./game.ts";
const p = W + 1,
  corner = p + 2 + W * 2;
function maze() {
  const g = create(2, 12);
  g.map.fill(0);
  for (const i of [p, p + 1, p + 2, p + 2 + W, corner, corner + 1, p + W * 2])
    g.map[i] = 1;
  g.players[1].pos = corner;
  g.eye.pos = corner;
  g.eye.dir = 1;
  g.cell = corner;
  g.exit = corner + 1;
  g.traps = [];
  return g;
}
test("fog removes hidden geometry, exits, actors and pickups", () => {
  const g = maze(),
    s = view(g, 0);
  expect(s.map[corner]).toBe(-1);
  expect(s.players[1].pos).toBe(-1);
  expect(s.eye).toBeNull();
  expect(s.exit).toBe(-1);
  expect(s.cell).toBe(-1);
});
test("direct vision and distance required, warn and mark share budget", () => {
  const g = maze();
  for (const t of [corner, p + W, 33.5, -1]) act(g, 0, "mark", t);
  expect(g.marks).toHaveLength(0);
  act(g, 0, "mark", p + 2);
  act(g, 0, "warn");
  expect(g.marks).toHaveLength(1);
  for (let i = 0; i < 6; i++) tick(g);
  act(g, 0, "warn");
  expect(g.marks.at(-1)?.kind).toBe("warn");
});
test("echo follows corridors, samples a threat, attracts it, then fades", () => {
  const g = maze();
  g.players.reverse();
  g.players[0].pos = p;
  act(g, 1, "echo", corner);
  act(g, 1, "echo");
  const s = view(g, 1);
  expect(s.map[corner]).toBe(1);
  expect(s.map[p + 2 * W]).toBe(-1);
  expect(s.returnPos).toBe(corner);
  expect(s.eye).toBeNull();
  expect(g.marks.map((m) => m.pos)).toEqual([p]);
  act(g, 1, "mark", corner);
  expect(g.marks).toHaveLength(1);
  tick(g);
  tick(g);
  expect(g.eye.pos).toBe(corner);
  g.players[0].pos = p;
  tick(g);
  tick(g);
  expect(g.eye.pos).toBe(corner - 2 * W);
  expect(view(g, 1).returnPos).toBe(corner);
  for (let i = 0; i < 2; i++) tick(g);
  expect(view(g, 1).map[corner]).toBe(-1);
  expect(view(g, 1).returnPos).toBe(-1);
});

test("night vision is longer than targeting range, and scan memory excludes remote floors", () => {
  const g = maze();
  for (let i = 1; i < 12; i++) g.map[p + i] = 1;
  g.players[1].pos = p;
  expect(view(g, 0).map[p + 6]).toBe(1);
  expect(view(g, 0).map[p + 7]).toBe(-1);
  expect(view(g, 1).map[p + 4]).toBe(-1);
  act(g, 0, "warn", p + 4);
  expect(g.marks).toHaveLength(0);
  act(g, 1, "echo");
  const s = view(g, 1);
  expect(s.temporary).toContain(p + 10);
  expect(s.temporary).not.toContain(p + 2);
  expect(s.map[p + 11]).toBe(-1);
  expect(view(g, 0).scan).toEqual([]);
  expect(view(g, 0).map[p + 10]).toBe(-1);
});
