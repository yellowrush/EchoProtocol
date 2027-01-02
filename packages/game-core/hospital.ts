import { dirs, height, mid } from "../protocol/index.ts";
import { flood } from "./perception.ts";
const W = dirs.down;
const decor = {
  护士站: ["monitor", "cart", "screen", "monitor"],
  检验科: ["monitor", "iv", "cart", "screen"],
  急诊区: ["monitor", "bed", "iv", "cabinet"],
  住院部: ["bed", "iv", "bed", "monitor"],
  药房: ["cabinet", "cabinet", "cart", "cabinet"],
  手术室: ["lamp", "bed", "monitor", "iv"],
  配电室: ["power", "power", "cart", "power"],
  隔离病房: ["bed", "monitor", "screen", "screen"],
};
export type Fixture = (typeof decor)[keyof typeof decor][number];
export function hospital(rand: (n: number) => number) {
  const map = Array<number>(W * height).fill(0),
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

  for (let y = mid - 1; y <= mid + 1; y++)
    for (let x = 1; x < W - 1; x++) floor(y * W + x, "转运走廊");
  const names = Object.keys(decor).filter(
    (k) => k !== "急诊区",
  ) as (keyof typeof decor)[];
  const sideDoors = new Set<number>();
  const door = (p: number, name: string) => {
    floor(p, name);
    doors.push(p);
  };
  // Each wing is mirrored about the transfer corridor. Local v increases toward it.
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 4; col++) {
      const name =
        row || col ? names.splice(rand(names.length), 1)[0] : "急诊区";
      const at = (u: number, v: number) =>
        (row ? height - 2 - v : v + 1) * W + 1 + col * 9 + u;
      const annex =
        name === "急诊区" || name === "住院部"
          ? "卫生间"
          : name === "护士站"
            ? "清洁间"
            : name === "隔离病房"
              ? "消毒间"
              : "";
      const notch = annex ? 4 : 2 + rand(3),
        depth = annex ? 4 : 2 + rand(3);
      for (let v = 0; v < 9; v++)
        for (let u = 0; u < 8; u++) {
          if (u >= 8 - notch && v < depth) continue;
          if (v >= 7 && u === 7 && col % 2) continue;
          floor(at(u, v), name);
        }
      door(at(1 + rand(5), 9), name);
      if (annex) {
        for (let v = 0; v < 3; v++)
          for (let u = 5; u < 8; u++) floor(at(u, v), annex);
        door(at(6, 3), annex);
        furniture(at(5, 0), annex === "卫生间" ? "toilet" : "cart");
        furniture(at(7, 1), "sink");
      }
      if (
        col &&
        name !== "手术室" &&
        zones[at(-2, 4)] !== "手术室" &&
        rand(3)
      ) {
        const p = at(-1, 4);
        door(p, name);
        sideDoors.add(p);
      }
      // Short privacy walls form a recessed treatment bay.
      for (let u = 5 + rand(2); u <= 7; u++) map[at(u, 6)] = 0;
      const slots = [at(3, 0), at(4, 5), at(7, 5), at(0, 3)];
      slots.forEach((p, i) => furniture(p, decor[name][i]));
    }
  // Blocked aisles leave cover without cutting off the only safe route.
  // Require safe routes even without optional side doors.
  const connected = () => {
    const safe = map.map((v, i) =>
      traps.includes(i) || sideDoors.has(i) ? 0 : v,
    );
    return flood(safe, W + 1, safe.length).size === safe.filter(Boolean).length;
  };
  for (const x of [4, 10, 17, 24, 31]) {
    const p = (rand(2) ? mid - 1 : mid + 1) * W + x + rand(3);
    map[p] = 0;
    if (connected()) furniture(p, "cart");
    else map[p] = 1;
  }
  for (let i = 0; i < 80 && traps.length < 13; i++) {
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
  const spawn = mid * W + 14 + rand(21);
  reserved.add(spawn);
  const t = traps.indexOf(spawn);
  if (t >= 0) traps.splice(t, 1);
  const key = pick("药房");
  const locks = doors.filter((p) => zones[p] === "手术室");
  for (const p of doors) map[p] = 0;

  const windows: number[] = [];
  for (const y of [mid - 2, mid + 2])
    for (let col = 0; col < 4; col++) {
      const candidates = [3, 5, 2, 6, 4, 7].map((x) => y * W + col * 9 + x);
      const pane = candidates.find(
        (p) =>
          !map[p] &&
          map[p - W] &&
          map[p + W] &&
          !doors.some((d) => Math.abs(p - d) < 2),
      );
      if (pane !== undefined) windows.push(pane);
    }
  // Reserve both sides even on optional side doors. Keep seeded objectives unchanged.
  const clear = new Set([
    ...doors.flatMap((p) => Object.values(dirs).map((d) => p + d)),
    ...windows.flatMap((p) => [p - W, p + W]),
  ]);
  return {
    windows,
    key,
    locks,
    keyHolder: -1,
    map,
    zones,
    doors,
    props,
    traps: traps.filter((p) => !clear.has(p)),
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
