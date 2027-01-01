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
test("key shared and occupied doors cannot close", () => {
  const g = create(2, 42),
    p = g.locks[0],
    a = g.players[0],
    b = g.players[1];
  a.pos = p + (p < 8 * W ? W : -W);
  act(g, 0, "door", p);
  expect(g.map[p]).toBe(0);
  b.pos = g.key;
  act(g, 1, "use");
  act(g, 0, "door", p);
  expect(g.map[p]).toBe(1);
  tick(g);
  tick(g);
  b.pos = p;
  act(g, 0, "door", p);
  expect(g.map[p]).toBe(1);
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
  act(g, 1, "door", p);
  expect(g.map[p]).toBe(0);
  act(g, 0, "door", p);
  expect(view(g, 0).sounds.at(-1)?.open).toBe(true);
  expect(view(g, 1).sounds).toEqual([]);
  expect(g.lure.length).toBe(n <= 6 ? n : 0);
  g.eye.blind = 2;
  tick(g);
  tick(g);
  act(g, 0, "door", p);
  expect(view(g, 0).sounds.at(-1)?.open).toBe(false);
  expect(g.lure.length).toBe(n <= 6 ? n - 1 : 0);
  expect(g.map[p]).toBe(0);
  expect(view(g, 0).map[p + 1]).toBe(-1);
});
