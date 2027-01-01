import { distance, visible, flood } from "./perception.ts";
export { distance } from "./perception.ts";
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
  const far = rooms.filter((p) => p > 7 * W);
  const spawn = rooms.splice(rooms.indexOf(far[rand(far.length)]), 1)[0];
  const pick = () => rooms.splice(rand(rooms.length), 1)[0];
  return {
    level,
    eye: {
      pos: spawn,
      dir: Object.values(dirs).find((d) => map[spawn + d])!,
      blind: 0,
    },
    step: 0,
    lure: [] as number[],
    waves: [] as { pos: number; id: number; step: number }[],
    map,
    traps,
    pads: [pick(), pick()],
    core: pick(),
    cell: pick(),
    exit: pick(),
    open: false,
    loaded: false,
    owner: -1,
    players: Array.from({ length: n }, () => ({
      pos: W + 1,
      hp: 4,
      gaze: 0,
      cool: 0,
      ping: 0,
      echo: 0,
      scan: [] as number[],
      returnPos: -1,
    })),
    phase: "playing" as "playing" | "won" | "lost",
    reason: "",
    marks: [] as { id: number; pos: number; kind: string; time: number }[],
  };
}
type Game = ReturnType<typeof create>;

export const roles = ["光谱", "声纳", "工程师", "灵媒"];
function ripple(g: Game, id: number, pos: number) {
  g.waves.push({ id, pos, step: g.step });
}
function sight(g: Game) {
  const { pos, dir, blind } = g.eye;
  if (blind) return [];
  const ray = [pos];
  for (let i = 1; i <= 5 && g.map[pos + dir * i]; i++) ray.push(pos + dir * i);
  return ray;
}
// One authoritative half-second per tick. Freeze patrol while locking on.
export function tick(g: Game) {
  if (g.phase !== "playing") return;
  g.step++;
  g.waves = g.waves.filter((w) => g.step - w.step < 3);
  const e = g.eye,
    ray = sight(g);
  let locked = false;
  for (const a of g.players) {
    if (a.cool) a.cool--;
    if (a.ping) a.ping--;
    if (a.echo && --a.echo <= 18) {
      a.scan = [];
      a.returnPos = -1;
    }
    if (!ray.includes(a.pos)) {
      a.gaze = 0;
      continue;
    }
    locked = true;
    if (++a.gaze >= 3) {
      a.gaze = 0;
      e.blind = 5;
      if (--a.hp <= 0) {
        g.phase = "lost";
        g.reason = "被巡目锁定";
        return;
      }
    }
  }
  if (e.blind) {
    e.blind--;
    return;
  }
  if (locked || g.step % 2) return;
  const directions = [1, W, -1, -W];
  const options = directions.filter(
    (d) => g.map[e.pos + d] && e.pos + d !== W + 1,
  );
  const forward = options.filter((d) => d !== -e.dir);
  const choices = forward.length ? forward : options;
  if (!choices.length) return;
  if (g.lure.length) e.dir = g.lure.shift()! - e.pos;
  else e.dir = choices[(Math.floor(g.step / 2) + e.pos) % choices.length];
  e.pos += e.dir;
  ripple(g, -1, e.pos);
}

export function view(g: Game, id: number) {
  const me = g.players[id];
  const sees = (p: number) => visible(g.map, me.pos, p, id === 0 ? 6 : 3);
  const scan = new Set(me.scan);
  const sensed = (p: number) => sees(p) || scan.has(p);
  const hear = id === 1 ? flood(g.map, me.pos, 7) : null;
  const localEye =
    sees(g.eye.pos) || (id === 3 && distance(me.pos, g.eye.pos) <= 5);
  const { lure, ...state } = g;
  return {
    ...state,
    role: roles[id],
    targets: g.map.flatMap((v, p) =>
      v && distance(me.pos, p) <= 3 && sees(p) ? [p] : [],
    ),
    map: g.map.map((v, p) => (sensed(p) ? v : -1)),
    players: g.players.map(({ scan, returnPos, ...a }, i) => ({
      ...a,
      pos: i === id || sees(a.pos) ? a.pos : -1,
    })),
    scan: me.scan,
    temporary: me.scan.filter((p) => !sees(p)),
    returnPos: me.returnPos,
    blind: g.eye.blind,
    beam: sight(g).filter(sees),
    eye: localEye ? g.eye : null,
    waves: hear ? g.waves.filter((w) => hear.has(w.pos)) : [],
    traps:
      id === 1
        ? g.traps.filter(sensed)
        : id === 2
          ? g.traps.filter((p) => distance(p, me.pos) <= 4)
          : [],
    pads: id === 0 ? g.pads.filter(sensed) : [],
    cell: id === 0 && sensed(g.cell) ? g.cell : -1,
    core: id === 1 && sensed(g.core) ? g.core : -1,
    exit: sensed(g.exit) ? g.exit : -1,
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
    ripple(g, id, p);
    if (!sight(g).includes(p)) a.gaze = 0;
    if (g.traps.includes(p) && --a.hp <= 0) {
      g.phase = "lost";
      g.reason = "队员失去生命体征";
      return;
    }
  }
  if (key === "skill" && !a.cool) {
    if (id === 2) {
      g.traps = g.traps.filter((p) => distance(a.pos, p) > 4);
      a.cool = 20;
    }
    if (id === 3) {
      g.eye.blind = 10;
      a.cool = 36;
      for (const b of g.players) b.gaze = 0;
    }
  }

  if (signals.includes(key)) {
    let pos = a.pos;
    if (key === "echo") {
      if (a.echo) return;
      const paths = flood(g.map, a.pos, id === 1 ? 10 : 7);
      a.echo = 24;
      a.scan = [...paths.keys()];
      a.returnPos = paths.has(g.eye.pos) ? g.eye.pos : -1;
      if (a.returnPos >= 0) {
        g.lure = [];
        let p = g.eye.pos;
        while (p !== a.pos) {
          p = paths.get(p)!;
          g.lure.push(p);
        }
      }
    } else {
      if (a.ping) return;
      if (target !== undefined) {
        if (
          !Number.isInteger(target) ||
          !g.map[target] ||
          !visible(g.map, a.pos, target, 3)
        )
          return;
        pos = target;
      }
      a.ping = 6;
    }
    g.marks = g.marks.filter(
      (m) =>
        now - m.time < 6000 &&
        (m.id !== id || (m.kind === "echo") !== (key === "echo")),
    );
    g.marks.push({ id, pos, kind: key, time: now });
  }
  if (g.pads.every((p) => g.players.some((b) => b.pos === p))) g.open = true;
  if (key !== "use") return;
  if (!g.loaded) {
    if (g.owner === -1 && a.pos === g.cell && id === 0) {
      g.owner = id;
      g.cell = -1;
    } else if (g.owner === id && id === 0) {
      const b = g.players.findIndex(
        (b, i) => i === 1 && [0, 1, W].includes(Math.abs(b.pos - a.pos)),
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
