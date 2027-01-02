import {
  profile,
  signalCore,
  track,
  brain,
  noise,
  shut,
  rest,
  update,
} from "./watcher.ts";
import { hospital } from "./hospital.ts";
import { distance, visible, flood } from "./perception.ts";
export { distance } from "./perception.ts";
import { dirs, signals, width, height } from "../protocol/index.ts";
export const W = width,
  H = height,
  levels = 6;
export function create(n: number, seed: number, level = 1) {
  const rand = (m: number) =>
    Math.floor(
      ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * m,
    );
  const { spawn, ...ward } = hospital(rand);
  return {
    ...ward,
    ai: brain(),
    damage: {} as Record<number, number>,
    braces: [] as number[],
    broken: [] as number[],
    lastStep: [] as number[],
    level,
    eye: {
      pos: spawn,
      dir: Object.values(dirs).find((d) => ward.map[spawn + d])!,
      blind: 0,
    },
    step: 0,
    light: -1,
    lightTicks: 0,
    echoResponse: null as
      null | "miss" | "busy" | "rest" | "investigate" | "blocked",
    lure: [] as number[],
    soundId: 0,
    sounds: [] as {
      id: number;
      pos: number;
      open: boolean;
      impact?: boolean;
      step: number;
      listeners: number[];
    }[],
    doorReady: {} as Record<number, number>,
    waves: [] as { pos: number; id: number; step: number }[],

    open: false,
    loaded: false,
    pulseIn: 0,
    owner: -1,
    players: Array.from({ length: n }, () => ({
      pos: W + 1,
      hp: 4,
      trapped: false,
      caught: false,
      facing: W,
      gaze: 0,
      guard: 0,
      watch: 0,
      quiet: false,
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
export type Game = ReturnType<typeof create>;

export const roles = ["光谱", "声纳", "工程师", "灵媒"];
function ripple(g: Game, id: number, pos: number) {
  g.waves.push({ id, pos, step: g.step });
}
function adjacentDoor(g: Game, id: number) {
  return g.doors.find((d) => distance(d, g.players[id].pos) === 1) ?? -1;
}
// A captured key holder cannot open the only entrance for a rescuer.
function separatesTeam(g: Game, p: number) {
  if (!g.map[p] || !g.locks.includes(p)) return false;
  const inside = g.players.filter((a) => g.zones[a.pos] === "手术室").length;
  return inside > 0 && inside < g.players.length;
}
function toggleDoor(g: Game, id: number, target?: number) {
  const p = adjacentDoor(g, id);
  if (target !== undefined && target !== p) return;
  if (
    p < 0 ||
    g.broken.includes(p) ||
    g.step < (g.doorReady[p] ?? 0) ||
    (g.locks.includes(p) && g.keyHolder !== id)
  )
    return;
  if (
    separatesTeam(g, p) ||
    g.players.some((b) => b.pos === p) ||
    g.eye.pos === p
  )
    return;
  const open = !g.map[p];
  g.map[p] = Number(open);
  g.doorReady[p] = g.step + 2;
  if (open) {
    delete g.damage[p];
    g.braces = g.braces.filter((d) => d !== p);
  }
  if (!open) {
    shut(g, p);
    for (const a of g.players) if (!sight(g).includes(a.pos)) a.gaze = 0;
  }
  const paths = flood(g.map, p, 6);
  noise(g, p, g.locks.includes(p) ? 8 : 6);
  ripple(g, open ? -2 : -3, p);
  const listeners = g.players.flatMap((a, i) =>
    (i === 1 ? distance(p, a.pos) <= 10 : paths.has(a.pos)) ? [i] : [],
  );
  g.sounds.push({ id: ++g.soundId, pos: p, open, step: g.step, listeners });
}
function sight(g: Game) {
  return g.eye.blind
    ? []
    : cone(g, g.eye.pos, g.eye.dir, profile(g.level).vision);
}
function cone(g: Game, pos: number, dir: number, radius = 6) {
  const ray = [pos];
  const from = g.map[pos] ? pos : pos + dir;
  if (!g.map[from]) return ray;
  const dx = Math.abs(dir) === 1 ? dir : 0,
    dy = Math.trunc(dir / W);
  for (let depth = 1; depth <= radius; depth++)
    for (let side = -depth; side <= depth; side++) {
      const x = (pos % W) + depth * dx - side * dy,
        y = Math.floor(pos / W) + depth * dy + side * dx;
      if (x < 1 || x >= W - 1 || y < 1 || y >= H - 1) continue;
      const p = y * W + x;
      if (g.map[p] && distance(pos, p) <= radius && visible(g.map, from, p, 6))
        ray.push(p);
    }
  return ray;
}
export function moveDelay(g: Game, id: number) {
  const a = g.players[id];
  return !a.guard && sight(g).includes(a.pos) ? (a.gaze >= 5 ? 420 : 310) : 115;
}
function immobilize(g: Game, a: Game["players"][number], caught: boolean) {
  a.guard = 0;
  a.trapped = true;
  a.caught = caught;
  a.gaze = 0;
  a.hp--;
  if (!a.hp || g.players.every((b) => b.trapped)) {
    g.phase = "lost";
    g.reason = !a.hp ? "队员失去生命体征" : "全员被困，无人可救援";
  }
  return g.phase === "lost";
}
function contact(g: Game) {
  const b = g.players.find(
    (b) => !b.trapped && !b.guard && b.pos === g.eye.pos,
  );
  if (!b || g.eye.blind) return false;
  immobilize(g, b, true);
  rest(g, 4);
  return true;
}
export function tick(g: Game) {
  if (g.phase !== "playing") return;
  g.step++;
  if (g.lightTicks && !--g.lightTicks) g.light = -1;
  g.sounds = g.sounds.filter((s) => g.step - s.step < 3);
  g.waves = g.waves.filter((w) => g.step - w.step < 3);
  const ray = sight(g);
  for (const a of g.players) {
    if (a.cool) a.cool--;
    if (a.ping) a.ping--;
    if (a.echo && --a.echo <= 18) {
      a.scan = [];
      a.returnPos = -1;
    }
    if (a.trapped || a.guard || !ray.includes(a.pos)) {
      a.gaze = 0;
      continue;
    }
    a.gaze++;
  }

  if (g.loaded && !--g.pulseIn) signalCore(g);
  let exposed = -1;
  for (const [i, b] of g.players.entries()) {
    const pane = g.windows.find((p) => Math.abs(p - b.pos) === W);
    if (
      pane === undefined ||
      b.trapped ||
      g.eye.blind ||
      !cone(g, pane, pane - b.pos).includes(g.eye.pos)
    ) {
      b.watch = 0;
      continue;
    }
    b.watch = Math.min(4, b.watch + 1);
    if (b.watch <= 3 && (exposed < 0 || b.watch > g.players[exposed].watch))
      exposed = i;
  }
  update(g, ray, () => contact(g), exposed);
  for (const b of g.players) if (b.guard) b.guard--;
}
export function view(g: Game, id: number) {
  const me = g.players[id];

  const pane = g.windows.find((p) => Math.abs(p - me.pos) === W);
  const peek = pane === undefined ? [] : cone(g, pane, pane - me.pos).slice(1);
  const lit = g.lightTicks
    ? g.map.flatMap((_, p) => (visible(g.map, g.light, p, 5) ? [p] : []))
    : [];
  const extra = new Set([...peek, ...lit]);
  const sees = (p: number) =>
    extra.has(p) || visible(g.map, me.pos, p, id === 0 ? 6 : 3);
  // Visible flooring exposes its bordering masonry, never objects beyond it.
  const surfaces = new Set<number>();
  const fixtures = new Set([...g.doors, ...g.props.map((o) => o.pos)]);
  g.map.forEach((v, p) => {
    if (!v || !sees(p)) return;
    for (const d of [-W - 1, -W, 1 - W, -1, 1, W - 1, W, W + 1]) {
      if (!g.map[p + d] && !fixtures.has(p + d)) surfaces.add(p + d);
    }
  });
  const scan = new Set(me.scan);
  const nearbyDoor = adjacentDoor(g, id);
  // Reveal the threshold at the edge of sight without exposing the room.
  const doors = g.doors.filter(
    (p) =>
      p === nearbyDoor ||
      sees(p) ||
      scan.has(p) ||
      Object.values(dirs).some((d) => g.map[p + d] && sees(p + d)),
  );
  const sensed = (p: number) => sees(p) || scan.has(p) || doors.includes(p);
  const hear = id === 1 ? flood(g.map, me.pos, 7) : null;
  const localEye =
    sees(g.eye.pos) || (id === 3 && distance(me.pos, g.eye.pos) <= 5);
  const { ai, damage, braces, broken, doorReady, sounds, searched } = g;
  // Only public state may cross the wire. Never spread Game or its entities.
  return {
    level: g.level,
    phase: g.phase,
    reason: g.reason,
    step: g.step,
    light: g.light,
    lightTicks: g.lightTicks,
    open: g.open,
    loaded: g.loaded,
    pulseIn: g.pulseIn,
    owner: g.owner,
    meds: g.meds,
    keyHolder: g.keyHolder,
    marks: g.marks.map(({ id, pos, kind, time }) => ({ id, pos, kind, time })),
    exposure: me.watch,
    intent: id === 3 ? (g.eye.blind ? "rest" : ai.mode) : null,
    watcherName: profile(g.level).name,
    braces: braces.filter((p) => doors.includes(p)),
    canBrace: id === 2 && braceDoor(g, id) >= 0,
    broken: broken.filter((p) => doors.includes(p)),
    damage: Object.fromEntries(
      doors.filter((p) => damage[p]).map((p) => [p, damage[p]]),
    ),
    threat:
      ai.walked && distance(me.pos, g.eye.pos) <= 12
        ? Math.ceil(distance(me.pos, g.eye.pos) / 3)
        : 0,
    windows: g.windows.filter((p) => sees(p) || surfaces.has(p)),
    peek,
    lit,
    echoResponse: id === 1 && me.echo > 18 ? g.echoResponse : null,
    role: roles[id],
    zones: g.zones.map((z, p) => (sees(p) ? z : "")),
    props: g.props
      .filter((o) => sees(o.pos))
      .map(({ pos, kind }) => ({ pos, kind })),
    searched: searched.filter(sees),
    action: interaction(g, id).label,
    doors,
    nearbyDoor,
    busy: doors.filter((p) => g.step < (doorReady[p] ?? 0)),
    locks: g.locks.filter((p) => doors.includes(p)),
    key: sees(g.key) ? g.key : -1,
    sounds: sounds
      .filter((s) => s.listeners.includes(id))
      .map(({ id, pos, open, step, impact }) => ({
        id,
        pos,
        open,
        step,
        impact,
      })),
    targets: g.map.flatMap((v, p) =>
      v && visible(g.map, me.pos, p, 3) ? [p] : [],
    ),
    map: g.map.map((v, p) => (sensed(p) || surfaces.has(p) ? v : -1)),
    players: g.players.map((a, i) => ({
      hp: a.hp,
      trapped: a.trapped,
      caught: a.caught,
      guard: a.guard,
      quiet: (i === id || sees(a.pos)) && a.quiet,
      facing: i === id || sees(a.pos) ? a.facing : 0,
      gaze: i === id ? a.gaze : 0,
      ping: i === id ? a.ping : 0,
      cool: i === id ? a.cool : 0,
      echo: i === id ? a.echo : 0,
      pos: i === id || sees(a.pos) ? a.pos : -1,
    })),
    scan: me.scan,
    temporary: me.scan.filter((p) => !sees(p)),
    returnPos: me.returnPos,
    blind: g.eye.blind,
    beam: sight(g).filter(sees),
    eye: localEye
      ? { pos: g.eye.pos, dir: g.eye.dir, blind: g.eye.blind }
      : null,
    waves: hear
      ? g.waves
          .filter((w) =>
            w.id < 0 ? distance(me.pos, w.pos) <= 10 : hear.has(w.pos),
          )
          .map(({ pos, id, step }) => ({ pos, id, step }))
      : [],
    traps:
      id === 1
        ? g.traps.filter((p) => scan.has(p))
        : id === 2
          ? g.traps.filter((p) => distance(p, me.pos) <= 4)
          : [],
    pads: g.pads.filter((p) => (id === 0 ? sensed(p) : lit.includes(p))),
    cell: (id === 0 && sensed(g.cell)) || lit.includes(g.cell) ? g.cell : -1,
    core: id === 1 && sensed(g.core) ? g.core : -1,
    exit: sensed(g.exit) ? g.exit : -1,
  };
}
export type View = ReturnType<typeof view>;

function braceDoor(g: Game, id: number) {
  const d = adjacentDoor(g, id);
  return d >= 0 && !g.map[d] && !g.locks.includes(d) && !g.braces.includes(d)
    ? d
    : -1;
}
function interaction(g: Game, id: number) {
  const a = g.players[id];
  if (a.trapped) return { label: "等待救援" };
  const rescue = g.players.findIndex(
    (b) => b.trapped && distance(a.pos, b.pos) <= 1,
  );
  if (rescue >= 0) return { label: "拉起 P" + (rescue + 1), rescue };
  if (a.pos === g.key) return { label: "拿钥匙" };
  if (!g.loaded && g.owner < 0 && id === 0 && a.pos === g.cell)
    return { label: "拿电池" };
  if (
    !g.loaded &&
    g.owner === 0 &&
    id === 0 &&
    distance(a.pos, g.players[1].pos) <= 1
  )
    return { label: "交电池" };
  if (!g.loaded && g.owner === id && g.open && a.pos === g.core)
    return { label: "取核心" };
  if (g.loaded && g.players.every((b) => b.pos === g.exit))
    return { label: "撤离" };
  const door = adjacentDoor(g, id);
  if (door >= 0 && !g.broken.includes(door)) {
    const occupied =
      g.eye.pos === door || g.players.some((b) => b.pos === door);
    return {
      door,
      label: occupied
        ? "门被占用"
        : g.locks.includes(door) && g.keyHolder !== id
          ? g.keyHolder < 0
            ? "缺钥匙"
            : "等 P" + (g.keyHolder + 1)
          : separatesTeam(g, door)
            ? "等队友"
            : g.map[door]
              ? "关门"
              : "开门",
    };
  }
  const cabinet = g.props.find(
    (o) =>
      o.kind === "cabinet" &&
      distance(o.pos, a.pos) === 1 &&
      !g.searched.includes(o.pos),
  );
  if (cabinet) return { label: "搜索", cabinet: cabinet.pos };
  if (g.meds && a.hp < 4) return { label: "治疗", heal: true };
  return { label: "交互" };
}
export function act(
  g: Game,
  id: number,
  key: string,
  target?: number,
  now = Date.now(),
) {
  const a = g.players[id];
  if (!a || g.phase !== "playing") return;
  if (a.trapped && !signals.includes(key)) return;
  const quiet = key.startsWith("quiet-");
  if (quiet) {
    key = key.slice(6);
    if (!Object.hasOwn(dirs, key)) return;
  }
  if (Object.hasOwn(dirs, key)) {
    const p = a.pos + dirs[key as keyof typeof dirs];
    if (!g.map[p]) return;
    a.facing = p - a.pos;
    a.pos = p;
    a.quiet = quiet;
    a.watch = 0;
    if (!quiet) ripple(g, id, p);
    if (g.eye.pos === p && !g.eye.blind && !a.guard) {
      immobilize(g, a, true);
      rest(g, 4);
      return;
    }
    if (!quiet) noise(g, p, now - (g.lastStep[id] ?? -Infinity) < 250 ? 5 : 2);
    g.lastStep[id] = now;
    if (!sight(g).includes(p)) a.gaze = 0;
    else track(g, id);
    if (g.traps.includes(p)) {
      g.traps = g.traps.filter((t) => t !== p);
      noise(g, p, 8);
      immobilize(g, a, false);
      return;
    }
  }
  if (key === "skill" && !a.cool) {
    if (id === 0) {
      g.light = a.pos;
      g.lightTicks = 8;
      a.cool = 32;
    }
    if (id === 2) {
      const door = braceDoor(g, id);
      if (door >= 0) {
        g.braces.push(door);
        a.cool = 20;
        noise(g, door, 4);
        return;
      }
      noise(g, a.pos, 10);
      g.traps = g.traps.filter((p) => distance(a.pos, p) > 4);
      a.cool = 20;
    }
    if (id === 3) {
      rest(g, 10);
      a.cool = 36;
      for (const b of g.players) b.gaze = 0;
    }
  }

  if (signals.includes(key)) {
    let pos = a.pos;
    if (key === "echo") {
      if (id !== 1 || a.echo) return;
      const paths = flood(g.map, a.pos, 10, g.doors);
      a.echo = 24;
      a.scan = [...paths.keys()];
      a.returnPos = paths.has(g.eye.pos) ? g.eye.pos : -1;
      // Strong pulse reaches through doors, but navigation stops on the near side.
      const heard = noise(g, a.pos, 14, true);
      g.echoResponse = !heard
        ? "miss"
        : g.eye.blind
          ? "rest"
          : g.ai.mode === "hunt" || g.ai.door >= 0
            ? "busy"
            : g.lure.at(-1) === a.pos || a.pos === g.eye.pos
              ? "investigate"
              : "blocked";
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
    g.marks.push({
      id,
      pos,
      kind:
        key === "warn" && id === 3 && g.ai.mode === "hunt" ? "spotted" : key,
      time: now,
    });
  }
  if (!g.open && g.pads.every((p) => g.players.some((b) => b.pos === p))) {
    g.open = true;
    noise(g, a.pos, 10);
  }
  if (key !== "use") return;
  const action = interaction(g, id);
  if (action.rescue !== undefined) {
    noise(g, a.pos, 3);
    g.players[action.rescue].guard = 5;
    g.players[action.rescue].trapped = false;
    g.players[action.rescue].caught = false;
    return;
  }
  if (action.door !== undefined) return toggleDoor(g, id, target);
  if (action.cabinet !== undefined) {
    noise(g, a.pos, 4);
    g.searched.push(action.cabinet);
    if (action.cabinet === g.kitCabinet) g.meds++;
    return;
  }
  if (action.heal) {
    noise(g, a.pos, 2);
    a.hp = Math.min(4, a.hp + 2);
    g.meds--;
    return;
  }
  if (a.pos === g.key) {
    g.keyHolder = id;
    g.key = -1;
    return;
  }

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
      signalCore(g);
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
