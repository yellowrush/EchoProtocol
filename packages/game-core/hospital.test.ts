import { test, expect } from "vitest";
import { create, act, view, W } from "./game.ts";
import { flood } from "./perception.ts";
test("wards, supplies and objectives have safe routes", () => {
  const layouts = new Set<string>();
  for (let i = 1; i <= 150; i++) {
    const g = create(4, i);
    layouts.add(g.map.join(""));
    const safe = flood(
      g.map.map((v, p) =>
        g.traps.includes(p) ? 0 : g.doors.includes(p) ? 1 : v,
      ),
      W + 1,
      g.map.length,
    );
    expect(new Set(g.zones.filter(Boolean)).size).toBe(7);
    expect(g.zones[g.cell]).toBe("配电室");
    expect(g.zones[g.core]).toBe("手术室");
    const items = [...g.pads, g.cell, g.exit, g.core, ...g.kits];
    expect(new Set(items).size).toBe(items.length);
    expect(
      g.map.every((v, p) => !v || g.traps.includes(p) || safe.has(p)),
    ).toBe(true);
    expect(items.every((p) => safe.has(p))).toBe(true);
    expect(g.props.every((o) => !g.map[o.pos])).toBe(true);
  }
  expect(layouts.size).toBeGreaterThan(100);
});
test("hospital information is local and first aid is shared", () => {
  const g = create(2, 45),
    a = g.players[0],
    kit = g.kits[0];
  expect(view(g, 0).zones[g.core]).toBe("");
  expect(view(g, 0).props.length).toBeLessThan(g.props.length);
  a.pos = kit;
  act(g, 0, "use");
  expect(g.kits).toContain(kit);
  a.hp = 1;
  act(g, 0, "use");
  expect(a.hp).toBe(3);
  expect(g.kits).not.toContain(kit);
});

test("masonry frames visible floors without revealing the next department", () => {
  const g = create(2, 66),
    s = view(g, 0);
  expect(s.map.slice(0, 5)).toEqual([0, 0, 0, 0, 0]);
  expect(s.zones[W * 13 + 4]).toBe("");
  expect(s.map[W * 13 + 4]).toBe(-1);
});
