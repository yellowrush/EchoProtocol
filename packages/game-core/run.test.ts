import { test, expect } from "vitest";
import { create, act, W, levels } from "./game.ts";
import { dirs } from "../protocol/index.ts";
test.each([2, 3, 4])("all floors using legal actions for %i players", (n) => {
  const g = create(n, 42);
  function walk(id: number, target: number) {
    const start = g.players[id].pos;
    const paths = new Map<number, string[]>([[start, []]]);
    for (const [p, path] of paths) {
      if (p === target) {
        for (const key of path) {
          const p = g.players[id].pos + dirs[key as keyof typeof dirs];
          if (!g.map[p]) act(g, id, "use", p);
          act(g, id, key);
        }
        return;
      }
      for (const [k, d] of Object.entries(dirs)) {
        const q = p + d;
        if (
          (g.map[q] ||
            (g.doors.includes(q) &&
              (g.keyHolder === id || !g.locks.includes(q)))) &&
          q !== g.eye.pos &&
          !paths.has(q) &&
          !g.traps.includes(q)
        )
          paths.set(q, [...path, k]);
      }
    }
    throw Error("blocked");
  }
  for (let l = 1; l <= levels; l++) {
    expect(g.level).toBe(l);
    walk(0, g.key);
    act(g, 0, "use");
    expect(g.keyHolder).toBe(0);
    walk(0, g.pads[0]);
    walk(1, g.pads[1]);
    walk(0, g.cell);
    walk(1, g.cell);
    act(g, 0, "use");
    act(g, 0, "use");
    const lock = g.locks[0];
    walk(0, lock + (lock < 12 * W ? W : -W));
    act(g, 0, "use");
    expect(g.map[lock]).toBe(1);
    walk(1, g.core);
    act(g, 1, "use");
    for (let i = 0; i < n; i++) walk(i, g.exit);
    act(g, 0, "use", undefined, l);
  }
  expect(g.phase).toBe("won");
});
