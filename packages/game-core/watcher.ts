import type { Game } from "./game.ts";
import { distance, flood } from "./perception.ts";
import { width as W } from "../protocol/index.ts";
const directions = [1, W, -1, -W];
type Mode =
  "patrol" | "alert" | "investigate" | "hunt" | "search" | "bash" | "rest";
const profiles = [
  { name: "输液者", vision: 6, hearing: 0, search: 8, initial: 3.5, max: 4.5 },
  { name: "执刀者", vision: 4, hearing: 2, search: 10, initial: 3.5, max: 4.5 },
  { name: "隔离体", vision: 6, hearing: 0, search: 16, initial: 4, max: 5 },
];
export function profile(level: number) {
  return profiles[Math.min(2, Math.floor((level - 1) / 2))];
}
export function brain() {
  return {
    mode: "patrol" as Mode,
    wait: 0,
    speed: 0,
    hunt: 0,
    target: -1,
    door: -1,
    search: 0,
    hit: 0,
    walked: false,
    peekStart: -Infinity,
  };
}
function route(g: Game, paths: Map<number, number>, goal: number) {
  const path: number[] = [];
  let p = g.eye.pos;
  while (p !== goal && paths.has(p)) {
    p = paths.get(p)!;
    if (!g.map[p]) break;
    path.push(p);
  }
  return path;
}
function pathsTo(g: Game, p: number, range: number, through: boolean) {
  const walk = flood(g.map, p, range);
  let heard = walk;
  if (through && !walk.has(g.eye.pos)) {
    const map = g.map.slice();
    for (const d of g.doors) map[d] = 1;
    heard = flood(map, p, range);
  }
  return heard;
}
export function noise(g: Game, p: number, range: number, through = false) {
  const a = g.ai;
  if (!through) range += profile(g.level).hearing;
  const heard = pathsTo(g, p, range, through);
  if (!heard.has(g.eye.pos)) return false;
  if (a.door >= 0 || a.mode === "hunt") return true;
  g.lure = route(g, heard, p);
  if (a.mode !== "alert" && a.mode !== "investigate") {
    a.mode = "alert";
    a.wait = 2;
    a.speed = 0;
  }
  return true;
}
export function track(g: Game, id: number) {
  if (g.ai.mode === "hunt" && g.ai.target === id) {
    const p = g.players[id].pos;
    g.lure = route(g, flood(g.map, p, 12), p);
  }
}
export function shut(g: Game, door: number) {
  const i = g.lure.indexOf(door);
  if (i < 0) return;
  g.lure.length = i;
  if (g.ai.mode === "hunt" && !g.locks.includes(door)) {
    g.ai.door = door;
    g.ai.mode = "investigate";
    g.ai.hit = g.damage[door] ?? 0;
  }
}
function search(g: Game) {
  const a = g.ai;
  a.mode = "search";
  a.search = profile(g.level).search;
  a.speed = 0;
  a.door = -1;
  g.lure = [];
}
function approach(g: Game) {
  const a = g.ai,
    d = a.door;
  if (
    d >= 0 &&
    !g.map[d] &&
    distance(g.eye.pos, d) === 1 &&
    !g.locks.includes(d)
  ) {
    a.mode = "bash";
    a.wait = 2;
    g.eye.dir = d - g.eye.pos;
  } else search(g);
}
function impact(g: Game) {
  const a = g.ai,
    d = a.door;
  if (
    d < 0 ||
    g.map[d] ||
    g.locks.includes(d) ||
    distance(g.eye.pos, d) !== 1
  ) {
    search(g);
    return;
  }
  if (--a.wait > 0) return;
  a.wait = 2;
  g.damage[d] = ++a.hit;
  const open = a.hit >= (g.braces.includes(d) ? 5 : 3);
  if (open) {
    g.map[d] = 1;
    g.broken.push(d);
    g.braces = g.braces.filter((p) => p !== d);
    delete g.damage[d];
    a.door = -1;
    a.mode = "investigate";
    g.lure = [d];
  }
  g.waves.push({ id: -4, pos: d, step: g.step });
  const listeners = g.players.flatMap((b, i) =>
    distance(d, b.pos) <= 10 ? [i] : [],
  );
  g.sounds.push({
    id: ++g.soundId,
    pos: d,
    open,
    impact: true,
    step: g.step,
    listeners,
  });
}
export function rest(g: Game, ticks: number) {
  g.eye.blind = ticks;
  Object.assign(g.ai, brain(), { mode: "rest" });
  g.lure = [];
  for (const b of g.players) b.gaze = 0;
}
export function signalCore(g: Game) {
  g.pulseIn = 16;
  noise(g, g.players[1].pos, g.map.length, true);
}
export function update(
  g: Game,
  ray: number[],
  capture: () => boolean,
  exposed = -1,
) {
  const e = g.eye,
    a = g.ai;
  a.walked = false;
  if (e.blind) {
    e.blind--;
    return;
  }
  if (a.mode === "rest") search(g);
  if (capture()) return;
  const target = g.players
    .filter((b) => !b.trapped && !b.guard && ray.includes(b.pos))
    .sort((b, c) => distance(e.pos, b.pos) - distance(e.pos, c.pos))[0];
  if (target) {
    if (a.mode !== "hunt") {
      a.speed = 0;
      a.hunt = 0;
    }
    a.mode = "hunt";
    a.hunt++;
    a.door = -1;
    a.target = g.players.indexOf(target);
    track(g, a.target);
  } else if (a.mode === "hunt") {
    a.mode = "investigate";
    a.speed = 0;
  }
  // Allow a brief second look, but never extend the same pause by stepping in and out.
  const sincePeek = g.step - a.peekStart;
  const canPause =
    a.mode !== "investigate" && (sincePeek >= 6 || sincePeek < 3);
  if (
    !target &&
    exposed >= 0 &&
    a.door < 0 &&
    (canPause || g.players[exposed].watch === 3)
  ) {
    const b = g.players[exposed];
    if (sincePeek >= 6) a.peekStart = g.step;
    e.dir = Math.sign(b.pos - e.pos) * W;
    if (b.watch < 3) return;
    a.mode = "investigate";
    a.speed = 0;
    g.lure = route(g, pathsTo(g, b.pos, g.map.length, true), b.pos);
    return;
  }
  if (a.mode === "bash") {
    impact(g);
    return;
  }
  if (a.mode === "alert") {
    if (g.lure.length) e.dir = g.lure[0] - e.pos;
    if (!--a.wait) a.mode = "investigate";
    return;
  }
  if (a.mode === "investigate" && !g.lure.length) {
    approach(g);
    return;
  }
  if (a.mode === "search") {
    if (!--a.search) {
      a.mode = "patrol";
      return;
    }
    if (a.search % 2) {
      e.dir = directions[(directions.indexOf(e.dir) + 1) % 4];
      return;
    }
  }
  if (a.mode === "patrol" && g.level >= 5 && g.step % 17 < 2) return;
  const kind = profile(g.level);
  // Half-second simulation; carry fractional travel across ticks.
  const speed =
    a.mode === "hunt"
      ? a.hunt < 3
        ? kind.initial
        : kind.max
      : a.mode === "investigate"
        ? 2.5
        : a.mode === "search"
          ? 1.5
          : 2;
  a.speed +=
    (speed +
      (g.loaded && a.mode === "hunt"
        ? g.level >= 5 && a.target === 1
          ? 1
          : 0.5
        : 0)) /
    2;
  while (a.speed >= 1) {
    a.speed--;
    if (g.lure.length && !g.map[g.lure[0]]) {
      search(g);
      return;
    }
    const options = directions.filter(
      (d) => g.map[e.pos + d] && e.pos + d !== W + 1,
    );
    const forward = options.filter((d) => d !== -e.dir);
    const choices = forward.length ? forward : options;
    const next = g.lure.shift();
    if (next === undefined && !choices.length) return;
    e.dir =
      next === undefined
        ? choices[(g.step + e.pos) % choices.length]
        : next - e.pos;
    e.pos += e.dir;
    a.walked = true;
    g.waves.push({ id: -1, pos: e.pos, step: g.step });
    if (capture()) return;
    if (target) {
      const dx = (target.pos % W) - (e.pos % W),
        dy = Math.floor(target.pos / W) - Math.floor(e.pos / W);
      e.dir = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : W * Math.sign(dy);
    }
    if (!g.lure.length && a.mode === "investigate") {
      approach(g);
      return;
    }
  }
}
