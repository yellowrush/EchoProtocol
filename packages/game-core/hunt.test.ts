import { test, expect } from "vitest";
import { create, tick, view, act, W, H, moveDelay } from "./game.ts";
function arena() {
  const g = create(2, 4),
    p = W * 5 + 4;
  g.map.fill(0);
  for (let y = 1; y <= 10; y++)
    for (let x = 1; x <= 12; x++) g.map[y * W + x] = 1;
  g.eye.pos = p;
  g.eye.dir = 1;
  g.players[0].pos = p + 3 + W;
  g.traps = [];
  return g;
}
test("cone includes flanks but not rear or obstructed tiles", () => {
  const g = arena(),
    a = g.players[0],
    p = g.eye.pos;
  expect(view(g, 0).beam).toContain(a.pos);
  expect(moveDelay(g, 0)).toBeGreaterThan(250);
  a.pos = p - 1;
  expect(view(g, 0).beam).not.toContain(a.pos);
  a.pos = p + 3 + W;
  g.map[p + 1] = 0;
  expect(view(g, 0).beam).not.toContain(a.pos);
  expect(moveDelay(g, 0)).toBe(115);
});
test("caught player remains immobilized after blindness until E rescue", () => {
  const g = arena(),
    a = g.players[0];
  for (let i = 0; i < 3; i++) tick(g);
  expect(a.trapped).toBe(true);
  expect(a.hp).toBe(3);
  const pos = a.pos;
  act(g, 0, "up");
  expect(a.pos).toBe(pos);
  g.players[1].pos = pos + 1;
  act(g, 1, "use");
  expect(a.trapped).toBe(false);
  act(g, 0, "up");
  expect(a.pos).toBe(pos - W);
});
test("pit costs one HP exactly once and can be lethal", () => {
  for (const hp of [1, 4]) {
    const g = create(2, 4);
    g.players[0].hp = hp;
    g.traps = [W + 2];
    act(g, 0, "right");
    act(g, 0, "left");
    expect(g.players[0].hp).toBe(hp - 1);
    expect(g.phase).toBe(hp === 1 ? "lost" : "playing");
  }
});
test("larger floor includes washrooms, plumbing and alcoves", () => {
  const g = create(2, 1);
  expect(W * H).toBeGreaterThan(780);
  expect(g.zones).toContain("卫生间");
  expect(g.props.some((o) => o.kind === "toilet")).toBeTruthy();
});
test("key holder cannot seal off a teammate who may need rescue", () => {
  const g = create(2, 44),
    door = g.locks[0],
    d = door < 12 * W ? W : -W;
  g.keyHolder = 0;
  g.players[0].pos = door + d;
  g.players[1].pos = door - d;
  g.map[door] = 1;
  act(g, 0, "use");
  expect(g.map[door]).toBe(1);
});
