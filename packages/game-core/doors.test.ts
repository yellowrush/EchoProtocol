import { expect, test } from "vitest";
import { create, act, view, tick, W } from "./game.ts";
import { flood } from "./perception.ts";
test("pharmacy reachable safely before unlocking, no surgical bypass", () => {
  for (let seed = 1; seed <= 150; seed++) {
    const g = create(2, seed);
    const safe = flood(
      g.map.map((v, p) =>
        !g.traps.includes(p) &&
        (v || (g.doors.includes(p) && !g.locks.includes(p)))
          ? 1
          : 0,
      ),
      W + 1,
      400,
    );
    expect(g.zones[g.key]).toBe("药房");
    expect(safe.has(g.key)).toBe(true);
    expect(safe.has(g.core)).toBe(false);
  }
});
test("only the key holder operates the surgical door even after reclosing", () => {
  const g = create(2, 42),
    p = g.locks[0],
    a = g.players[0],
    b = g.players[1];
  a.pos = p + (p < 12 * W ? W : -W);
  act(g, 0, "use", p);
  expect(g.map[p]).toBe(0);
  b.pos = g.key;
  act(g, 1, "use");
  expect(g.map[p]).toBe(0);
  act(g, 0, "use", p);
  expect(g.map[p]).toBe(0);
  b.pos = a.pos;
  act(g, 1, "use");
  expect(g.map[p]).toBe(1);
  tick(g);
  tick(g);
  a.pos = p;
  act(g, 1, "use");
  expect(g.map[p]).toBe(1);
  a.pos = b.pos;
  act(g, 1, "use");
  expect(g.map[p]).toBe(0);
  tick(g);
  tick(g);
  act(g, 0, "use");
  expect(g.map[p]).toBe(0);
});
test.each([5, 6, 7])("hearing at %i steps and shut door stops pursuit", (n) => {
  const g = create(2, 7),
    p = g.doors[0];
  g.map.fill(0);
  for (let i = 1; i <= 8; i++) g.map[p + i] = 1;
  g.map[p - 1] = 1;
  g.players[0].pos = p - 1;
  g.players[1].pos = p + 8;
  g.eye.pos = p + n;
  g.eye.dir = -1;
  act(g, 1, "use", p);
  expect(g.map[p]).toBe(0);
  act(g, 0, "use", p);
  expect(view(g, 0).sounds.at(-1)?.open).toBe(true);
  expect(view(g, 1).sounds.length).toBe(1);
  expect(g.lure.length).toBe(n <= 6 ? n : 0);
  g.eye.blind = 2;
  tick(g);
  tick(g);
  act(g, 0, "use", p);
  expect(view(g, 0).sounds.at(-1)?.open).toBe(false);
  expect(g.lure.length).toBe(n <= 6 ? n - 1 : 0);
  expect(g.map[p]).toBe(0);
  expect(view(g, 0).map[p + 1]).toBe(-1);
});
test("sonar sees a threshold at the edge of light without seeing past it", () => {
  const g = create(2, 4),
    p = g.doors[0];
  g.players[1].pos = p - 4 * W;
  for (let i = 1; i <= 4; i++) g.map[p - i * W] = 1;
  const s = view(g, 1);
  expect(s.doors).toContain(p);
  expect(s.map[p]).toBe(0);
  expect(s.map[p + W]).toBe(-1);
});
test("sonar echo retains door identity when the other player closes it", () => {
  const g = create(2, 4),
    p = g.doors[0];
  g.players[0].pos = p - W;
  g.players[1].pos = p - 5 * W;
  for (let i = 1; i <= 5; i++) g.map[p - i * W] = 1;
  act(g, 0, "use", p);
  act(g, 1, "echo");
  expect(view(g, 1).scan).toContain(p);
  tick(g);
  tick(g);
  act(g, 0, "use", p);
  const s = view(g, 1);
  expect(s.map[p]).toBe(0);
  expect(s.doors).toContain(p);
});
test("P2 can operate every ordinary and unlocked door from both sides", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const g = create(2, seed);
    g.keyHolder = 1;
    g.eye.blind = 999;
    for (const p of g.doors) {
      const axis = [5, 19].includes(Math.floor(p / W)) ? 1 : W;
      for (const d of [axis, -axis]) {
        g.players[0].pos = g.players[1].pos = p + d;
        expect(view(g, 1).doors).toContain(p);
        act(g, 1, "use");
        expect(g.map[p]).toBe(1);
        tick(g);
        tick(g);
        act(g, 1, "use");
        expect(g.map[p]).toBe(0);
        tick(g);
        tick(g);
      }
    }
  }
});
test("sonar Q identifies a closed terminal without seeing or acting through it", () => {
  const g = create(2, 4),
    p = g.doors[0];
  g.players[1].pos = p - 5 * W;
  for (let i = 1; i <= 5; i++) g.map[p - i * W] = 1;
  expect(view(g, 1).doors).not.toContain(p);
  act(g, 1, "echo");
  const s = view(g, 1);
  expect(s.doors).toContain(p);
  expect(s.temporary).toContain(p);
  expect(s.map[p + W]).toBe(-1);
  expect(s.nearbyDoor).toBe(-1);
  act(g, 1, "use", p);
  expect(g.map[p]).toBe(0);
  for (let i = 0; i < 6; i++) tick(g);
  expect(view(g, 1).doors).not.toContain(p);
});
