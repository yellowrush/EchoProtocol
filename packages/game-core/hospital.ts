import { dirs } from "../protocol/index.ts";
import { flood } from "./perception.ts";
const W = dirs.down;
const decor = {
  急诊区: ["monitor", "bed", "iv", "cabinet"],
  住院部: ["bed", "iv", "bed", "monitor"],
  药房: ["cabinet", "cabinet", "cart", "cabinet"],
  手术室: ["lamp", "bed", "monitor", "iv"],
  配电室: ["power", "power", "cart", "power"],
  隔离病房: ["bed", "monitor", "screen", "screen"],
};
export type Fixture = (typeof decor)[keyof typeof decor][number];
export function hospital(rand: (n: number) => number) {
  const map = Array<number>(W * 17).fill(0),
    zones = Array<string>(map.length).fill("");
  const props: { pos: number; kind: Fixture }[] = [],
    doors: number[] = [],
    traps: number[] = [];
  function floor(p: number, name: string) {
    map[p] = 1;
    zones[p] = name;
  }
  function furniture(p: number, kind: Fixture) {
    map[p] = 0;
    props.push({ pos: p, kind });
  }
  for (let y = 7; y <= 9; y++)
    for (let x = 1; x <= 21; x++) floor(y * W + x, "转运走廊");
  const names = Object.keys(decor) as (keyof typeof decor)[];
  for (let row = 0; row < 2; row++) {
    const edges = [0, 7 + rand(2), 14 + rand(2), 22],
      top = row ? 11 : 1;
    for (let col = 0; col < 3; col++) {
      const l = edges[col] + 1,
        r = edges[col + 1] - 1;
      const name = names.splice(row || col ? rand(names.length) : 0, 1)[0];
      for (let y = top; y < top + 5; y++)
        for (let x = l; x <= r; x++) floor(y * W + x, name);
      const door = (row ? 10 : 6) * W + l + 1 + rand(r - l - 1);
      floor(door, name);
      doors.push(door);
      if (
        col &&
        name !== "手术室" &&
        zones[(top + 2) * W + l - 2] !== "手术室" &&
        rand(3)
      ) {
        const side = (top + 2) * W + l - 1;
        floor(side, name);
        doors.push(side);
      }
      const wall = row ? top + 4 : top;
      const slots = [
        wall * W + r - 1,
        (top + 2) * W + r - 1,
        (top + 1) * W + r - 1,
        (top + 3) * W + l,
      ];
      slots.forEach((p, i) => furniture(p, decor[name][i]));
    }
  }
  // Blocked aisles leave cover without cutting off the only safe route.
  // Require safe routes even without optional side doors.
  const sideDoors = new Set(
    doors.filter((p) => ![6, 10].includes(Math.floor(p / W))),
  );
  const connected = () => {
    const safe = map.map((v, i) =>
      traps.includes(i) || sideDoors.has(i) ? 0 : v,
    );
    return flood(safe, W + 1, safe.length).size === safe.filter(Boolean).length;
  };
  for (const x of [4, 10, 17]) {
    const p = (rand(2) ? 7 : 9) * W + x + rand(3);
    map[p] = 0;
    if (connected()) furniture(p, "cart");
    else map[p] = 1;
  }
  for (let i = 0; i < 40 && traps.length < 7; i++) {
    const p = rand(map.length);
    if (
      !map[p] ||
      zones[p] === "手术室" ||
      p < W * 4 ||
      doors.includes(p) ||
      traps.includes(p)
    )
      continue;
    traps.push(p);
    if (!connected()) traps.pop();
  }
  const reserved = new Set([
    W + 1,
    ...doors,
    ...traps,
    ...doors.flatMap((p) => Object.values(dirs).map((d) => p + d)),
  ]);
  const cabinets = props.filter(
    (o) =>
      o.kind === "cabinet" &&
      Object.values(dirs).some(
        (d) => map[o.pos + d] && !reserved.has(o.pos + d),
      ),
  );
  function pick(zone: string) {
    const choices = zones.flatMap((z, p) =>
      z === zone && map[p] && !reserved.has(p) ? [p] : [],
    );
    const p = choices[rand(choices.length)];
    reserved.add(p);
    return p;
  }
  const spawn = 8 * W + 11 + rand(11);
  reserved.add(spawn);
  const t = traps.indexOf(spawn);
  if (t >= 0) traps.splice(t, 1);
  const key = pick("药房");
  const locks = doors.filter((p) => zones[p] === "手术室");
  for (const p of doors) map[p] = 0;
  return {
    key,
    locks,
    keyHolder: -1,
    map,
    zones,
    doors,
    props,
    traps,
    spawn,
    cell: pick("配电室"),
    core: pick("手术室"),
    pads: [pick("住院部"), pick("隔离病房")],
    exit: pick("急诊区"),
    kitCabinet: cabinets[rand(cabinets.length)].pos,
    searched: [] as number[],
    meds: 0,
  };
}
