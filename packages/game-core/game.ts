import { dirs, signals } from "../protocol/index.ts";
export const W = 23,
  H = 17,
  levels = 6;
export function create(n: number, seed: number, level = 1) {
  const rand = (m: number) =>
    Math.floor(
      ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * m,
    );
  const map = Array<number>(W * H).fill(0),
    stack = [W + 1],
    rooms = [W + 1];
  map[W + 1] = 1;
  while (stack.length) {
    const p = stack.at(-1)!;
    const options = Object.values(dirs).filter((d) => {
      const q = p + d * 2;
      return (
        q > W &&
        q < W * (H - 1) &&
        q % W > 0 &&
        q % W < W - 1 &&
        Math.abs((q % W) - (p % W)) <= 2 &&
        !map[q] &&
        Math.floor((p + d) / W) === Math.floor(p / W) + Math.trunc(d / W)
      );
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = options[rand(options.length)];
    map[p + d] = map[p + 2 * d] = 1;
    stack.push(p + 2 * d);
    rooms.push(p + 2 * d);
  }
  // Extra corridors may be hazardous. The spanning tree always stays safe.
  const traps: number[] = [];
  for (let i = W; i < W * (H - 1); i++)
    if (
      i % W &&
      i % W < W - 1 &&
      !map[i] &&
      ((map[i - 1] && map[i + 1]) || (map[i - W] && map[i + W])) &&
      rand(10) < 4
    ) {
      map[i] = 1;
      if (rand(3)) traps.push(i);
    }
  rooms.shift();
  const pick = () => rooms.splice(rand(rooms.length), 1)[0];
  return {
    level,
    map,
    traps,
    pads: [pick(), pick()],
    core: pick(),
    cell: pick(),
    exit: pick(),
    open: false,
    loaded: false,
    owner: -1,
    players: Array.from({ length: n }, () => ({ pos: W + 1, hp: 4 })),
    phase: "playing" as "playing" | "won" | "lost",
    reason: "",
    marks: [] as { id: number; pos: number; kind: string; time: number }[],
  };
}
type Game = ReturnType<typeof create>;
export function view(g: Game, id: number) {
  return {
    ...g,
    traps: id % 2 ? g.traps : [],
    pads: id % 2 ? [] : g.pads,
    cell: id % 2 ? -1 : g.cell,
    core: id % 2 ? g.core : -1,
  };
}
export type View = ReturnType<typeof view>;
export function act(
  g: Game,
  id: number,
  key: string,
  target?: number,
  now = Date.now(),
) {
  const a = g.players[id];
  if (!a || g.phase !== "playing") return;
  if (Object.hasOwn(dirs, key)) {
    const p = a.pos + dirs[key as keyof typeof dirs];
    if (!g.map[p]) return;
    a.pos = p;
    if (g.traps.includes(p) && --a.hp <= 0) {
      g.phase = "lost";
      g.reason = "队员失去生命体征";
      return;
    }
  }
  if (signals.includes(key)) {
    const pos =
      key !== "echo" &&
      typeof target === "number" &&
      Number.isInteger(target) &&
      g.map[target]
        ? target
        : a.pos;
    g.marks = [
      ...g.marks.filter((m) => now - m.time < 6000),
      { id, pos, kind: key, time: now },
    ].slice(-12);
  }
  if (g.pads.every((p) => g.players.some((b) => b.pos === p))) g.open = true;
  if (key !== "use") return;
  if (!g.loaded) {
    if (g.owner === -1 && a.pos === g.cell && id % 2 === 0) {
      g.owner = id;
      g.cell = -1;
    } else if (g.owner === id && id % 2 === 0) {
      const b = g.players.findIndex(
        (b, i) => i % 2 === 1 && [0, 1, W].includes(Math.abs(b.pos - a.pos)),
      );
      if (b >= 0) g.owner = b;
    } else if (g.open && g.owner === id && a.pos === g.core) {
      g.loaded = true;
      g.owner = -1;
    }
  } else if (g.players.every((b) => b.pos === g.exit)) {
    if (g.level === levels) g.phase = "won";
    else {
      const next = create(g.players.length, now, g.level + 1);
      next.players.forEach((b, i) => (b.hp = Math.min(4, g.players[i].hp + 1)));
      Object.assign(g, next);
    }
  }
}
