import { test, expect } from "vitest";
import { create, act, view, W, levels } from "./game.ts";
test("connected targets and private clues", () => {
  for (let s = 1; s <= 100; s++) {
    const g = create(2, s),
      seen = new Set([W + 1]);
    for (const p of seen)
      for (const d of [1, -1, W, -W])
        if (g.map[p + d] || g.doors.includes(p + d)) seen.add(p + d);
    expect([...g.pads, g.cell, g.core, g.exit].every((p) => seen.has(p))).toBe(
      true,
    );
    expect(view(g, 0).traps).toEqual([]);
    expect(view(g, 1).pads).toEqual([]);
    expect(view(g, 1).cell).toBe(-1);
  }
});
test("relay, interlock and extraction", () => {
  const g = create(2, 45, levels),
    [a, b] = g.players;
  a.pos = g.pads[0];
  act(g, 0, "use");
  expect(g.open).toBe(false);
  b.pos = g.pads[1];
  act(g, 1, "use");
  expect(g.open).toBe(true);
  a.pos = g.cell;
  act(g, 0, "use");
  expect(g.owner).toBe(0);
  b.pos = a.pos;
  act(g, 0, "use");
  expect(g.owner).toBe(1);
  b.pos = g.core;
  act(g, 1, "use");
  expect(g.loaded).toBe(true);
  b.pos = g.exit;
  act(g, 1, "use");
  expect(g.phase).toBe("playing");
  a.pos = g.exit;
  act(g, 0, "use");
  expect(g.phase).toBe("won");
});
test("pit immobilizes rather than dealing damage", () => {
  const g = create(4, 7),
    a = g.players[0];
  a.hp = 1;
  a.pos = g.traps[0] - 1;
  act(g, 0, "right");
  expect(g.phase).toBe("playing");
  expect(a.hp).toBe(1);
  expect(a.trapped).toBe(true);
});
