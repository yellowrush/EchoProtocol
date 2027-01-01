import { test, expect } from "vitest";
import { create, act, view, W, tick } from "./game.ts";
test("pit immobilizes until another player uses E", () => {
  const g = create(2, 1),
    [a, b] = g.players;
  g.traps = [W + 2];
  act(g, 0, "right");
  expect(a.trapped).toBe(true);
  act(g, 0, "use");
  act(g, 0, "left");
  expect(a.pos).toBe(W + 2);
  b.pos = W + 5;
  act(g, 1, "use");
  expect(a.trapped).toBe(true);
  b.pos = W + 1;
  act(g, 1, "use");
  expect(a.trapped).toBe(false);
  act(g, 0, "left");
  expect(a.pos).toBe(W + 1);
});
test("door waves reach P2 through walls while monster hearing stays limited", () => {
  const g = create(2, 7),
    p = g.doors[0];
  g.players[0].pos = p - W;
  g.players[1].pos = p + 4 * W;
  g.eye.pos = p + 4 * W + 1;
  g.map[p + W] = 0;
  act(g, 0, "use");
  expect(g.map[p]).toBe(1);
  expect(view(g, 1).waves.some((w) => w.id === -2)).toBe(true);
  expect(g.lure).toEqual([]);
  tick(g);
  tick(g);
  act(g, 0, "use");
  expect(view(g, 1).waves.some((w) => w.id === -3)).toBe(true);
  expect(view(g, 1).waves.some((w) => w.id === -1)).toBe(true);
});
test("sonar senses footsteps across sealed room but not across whole map", () => {
  const g = create(2, 9);
  g.players[1].pos = W + 1;
  g.eye.pos = W * 8 + 3;
  tick(g);
  tick(g);
  expect(view(g, 1).waves.some((w) => w.id === -1)).toBe(true);
  g.players[1].pos = W * 15 + 21;
  expect(view(g, 1).waves).toEqual([]);
});

test("all trapped ends the run, solo actions cannot self-rescue", () => {
  const g = create(2, 7);
  g.traps = [W + 2, 2 * W + 1];
  act(g, 0, "right");
  act(g, 0, "echo");
  expect(g.marks[0].kind).toBe("echo");
  act(g, 1, "down");
  expect(g.phase).toBe("lost");
});
test("direction follows successful four-way movement", () => {
  const g = create(2, 7);
  for (const [key, d] of Object.entries({
    right: 1,
    down: W,
    left: -1,
    up: -W,
  })) {
    act(g, 0, key);
    expect(view(g, 1).players[0].facing).toBe(d);
  }
});
