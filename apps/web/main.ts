import {
  paintTile,
  battery,
  doorPanel,
  movingPanel,
  keySprite,
} from "../../packages/assets/hospital.ts";
import "./style.css";
import { colors, hero, sprite, watcher } from "../../packages/assets/pixels.ts";
import {
  join,
  doorSound,
  footstep,
  send,
  tone,
  pulse,
} from "../../packages/platform-adapter/web.ts";
import {
  W,
  H,
  levels,
  roles,
  distance,
  type View,
} from "../../packages/game-core/game.ts";
import type { Packet } from "../../packages/protocol/index.ts";
const el = (id: string) => document.getElementById(id)!;
const screen = el("map") as HTMLCanvasElement;
const canvas = document.createElement("canvas");
canvas.width = W * 24;
canvas.height = H * 24;
const base = document.createElement("canvas");
base.width = canvas.width;
base.height = canvas.height;
const c = base.getContext("2d")!;
const foreground = canvas.getContext("2d")!;
hero((el("hero") as HTMLCanvasElement).getContext("2d")!);
function portrait(name: string, id: number) {
  const node = el(name) as HTMLCanvasElement;
  const ctx = node.getContext("2d")!;
  ctx.clearRect(0, 0, 20, 24);
  sprite(ctx, 0, 0, id, 1, W);
}
const input = document.querySelector<HTMLInputElement>("#home input")!;
const calm = el("calm") as HTMLInputElement,
  hush = el("hush") as HTMLInputElement;
calm.checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
const vibrate = (ms: number) => {
  if (!calm.checked) pulse(ms);
};

input.value = Math.random().toString(36).slice(2, 6).toUpperCase();
let active = false,
  last = 0;
el("join").onclick = () => {
  const room = input.value.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(room)) {
    el("error").textContent = "请输入四位英文字母或数字";
    return;
  }
  el("home").hidden = true;
  join(room, render, () => {
    active = false;
    stop();
    cancelAnimationFrame(animation);
    animation = 0;
    el("home").hidden = false;
    el("play").hidden = el("lobby").hidden = true;
    el("error").textContent = "连接中断或房间已满、正在游戏。请重试。";
  });
};
el("start").onclick = () => send("start");
const xy = (p: number) => [(p % W) * 24, Math.floor(p / W) * 24];
function icon(p: number, s: string, color: string, ctx = c) {
  if (p < 0) return;
  const [x, y] = xy(p);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText(s, x + 12, y + 18);
}

const screenCtx = screen.getContext("2d")!;
screenCtx.imageSmoothingEnabled = false;
let overview = false,
  left = 0,
  topRow = 0,
  cols = 13,
  rows = 10,
  cameraX = 0,
  cameraY = 0;
const slides = new Map<number, { start: number; open: boolean }>();

function present() {
  cols = overview ? W : 13;
  rows = overview ? H : 10;
  left = Math.max(0, Math.min(W - cols, cameraX / 24 - 6));
  topRow = Math.max(0, Math.min(H - rows, cameraY / 24 - 5));
  screenCtx.drawImage(
    canvas,
    left * 24,
    topRow * 24,
    cols * 24,
    rows * 24,
    0,
    0,
    screen.width,
    screen.height,
  );

  if (!slides.size) return;
  screenCtx.save();
  screenCtx.scale(screen.width / (cols * 24), screen.height / (rows * 24));
  screenCtx.translate(-left * 24, -topRow * 24);
  for (const [p, slide] of slides) {
    const t = Math.min(1, (performance.now() - slide.start) / 240);
    if (
      t >= 1 ||
      !previous?.doors.includes(p) ||
      previous.players.some((a) => a.pos === p)
    ) {
      slides.delete(p);
      continue;
    }
    const k = t * t * (3 - 2 * t);
    if (!slide.open) paintTile(screenCtx, p, false, "", "", true, false, false);
    movingPanel(screenCtx, p, slide.open ? k : 1 - k);
  }
  screenCtx.restore();
}
el("zoom").onclick = () => {
  overview = !overview;
  el("zoom").textContent = overview ? "近景" : "全层图";
  present();
};
const fittings = new Map<
  number,
  { zone: string; kind: string; door: boolean; pane: boolean; locked: boolean }
>();
let lastSound = 0;
const useBtn = document.querySelector<HTMLButtonElement>('[data-key="use"]')!;
const skill = el("ability") as HTMLButtonElement;
const tips = [
  "夜视 · Q 放光锚，共享视野与踏板、电池",
  "听振 · Q 探陷阱 · 蓝环脚步 · 红环巡目 · 金环门声",
  "电感 · 虚线内红刺可放电清除",
  "灵感 · 5 格内感知巡目，心跳越急距离越近",
];

const memory = new Map<number, number>();
const landmarks = new Map<number, string>();
let targets: number[] = [],
  quiet = false,
  noticeUntil = 0;
function notice(msg: string) {
  el("signal").textContent = msg;
  noticeUntil = performance.now() + 1050;
}
let previous: View | undefined,
  animation = 0;

const fog = document.createElement("canvas");
fog.width = canvas.width;
fog.height = canvas.height;
const fc = fog.getContext("2d")!;
fc.fillStyle = "#040911";
fc.fillRect(0, 0, fog.width, fog.height);
fc.fillStyle = "#101a27";
for (let p = 0; p < W * H; p++) {
  const [x, y] = xy(p);
  fc.fillRect(x + 11, y + 11, 2, 2);
}
const ripples = new Map<string, number>();

const moves = new Map<
  number,
  { x: number; y: number; start: number; duration: number; sign: number }
>();
function sample(i: number, pos: number) {
  const m = moves.get(i),
    [x, y] = xy(pos);
  if (!m) return { x, y, t: 1 };
  const t = Math.min(1, (performance.now() - m.start) / m.duration);
  return { x: m.x + (x - m.x) * t, y: m.y + (y - m.y) * t, t };
}
function move(i: number, from: number, to: number, duration: number) {
  if (from === to) return;
  if (
    from < 0 ||
    to < 0 ||
    (i === -1
      ? distance(from, to) > 3 ||
        (from % W !== to % W && Math.floor(from / W) !== Math.floor(to / W))
      : distance(from, to) !== 1) ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    moves.delete(i);
    return;
  }
  const { x, y } = sample(i, from);
  moves.set(i, {
    x,
    y,
    start: performance.now(),
    duration,
    sign: -(moves.get(i)?.sign ?? 1),
  });
}

let nextDraw: () => void;
function drawLatest() {
  animation = 0;
  nextDraw();
}
function actors(g: View, id: number) {
  const c = foreground;
  const now = performance.now();
  for (const [k, time] of ripples) if (now - time > 1800) ripples.delete(k);
  const events = g.waves.map((w) => {
    const k = [w.id, w.step, w.pos].join("/");
    if (!ripples.has(k)) {
      ripples.set(k, now);
      const pan = ((w.pos % W) - (g.players[1].pos % W)) / 8;
      if (w.id === -1 && !hush.checked) tone(125, pan, 0.024);
      else if (w.id >= 0) footstep(pan, w.id === id ? 0.115 : 0.075);
    }
    return { ...w, time: ripples.get(k)! };
  });
  function draw() {
    c.drawImage(base, 0, 0);

    let more = false;
    const e = g.eye;
    if (e) {
      const { x, y, t } = sample(-1, e.pos);
      more = t < 1;
      watcher(
        c,
        x,
        y,
        g.level,
        e.dir,
        !!e.blind,
        Math.round(Math.sin(2 * Math.PI * t)),
      );
    }

    g.players.forEach((_, offset) => {
      const i = (id + 1 + offset) % g.players.length,
        b = g.players[i];
      if (b.pos < 0) return;
      const move = moves.get(i);
      const { x, y, t } = sample(i, b.pos);
      if (i === id) {
        cameraX = x;
        cameraY = y;
      }
      if (t < 1) more = true;
      const stride = t < 0.15 || t >= 0.9 ? 0 : move!.sign;
      if (b.trapped) {
        c.fillStyle = "#130d19";
        c.fillRect(x, y + 8, 24, 16);
        c.save();
        c.beginPath();
        c.rect(x, y, 24, 18);
        c.clip();
      }
      sprite(
        c,
        x + 2,
        y + (b.trapped ? 7 : stride ? -2 : -1),
        i,
        1,
        b.facing,
        stride,
      );
      if (b.guard) {
        c.strokeStyle = "#8ffff2";
        c.lineWidth = 1;
        c.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, 23, 23);
      }
      if (b.trapped) {
        c.restore();
        c.fillStyle = "#ff5848";
        c.fillRect(x, y + 18, 24, 3);
        icon(b.pos, "!", "#fff", c);
      }
      if (i === id) {
        const count = g.players.filter((a) => a.pos === b.pos).length;
        if (count > 1) {
          c.fillStyle = "#eefcff";
          c.font = "bold 10px monospace";
          c.textAlign = "right";
          c.fillText(String(count), x + 24, y + 10);
        }
      }
      if (i === id) {
        c.fillStyle = "#fff";
        c.fillRect(Math.round(x) + 8, Math.round(y) + 23, 8, 1);
      }
    });

    for (const w of events) {
      const t = (performance.now() - w.time) / 1150;
      if (t >= 1) continue;
      more = true;
      const [x, y] = xy(w.pos);
      c.strokeStyle = w.id <= -2 ? "#ffcd59" : w.id < 0 ? "#ff665f" : "#6adfff";
      c.lineWidth = 1.5;
      c.globalAlpha = 1 - t;
      for (const r of w.id === -4
        ? [8, 15, 22, 30]
        : w.id <= -2
          ? [6, 12, 18]
          : [5, 10]) {
        c.beginPath();
        c.arc(x + 12, y + 12, r + 18 * t, 0, Math.PI * 2);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    present();
    if (more || slides.size) animation = requestAnimationFrame(drawLatest);
  }
  nextDraw = draw;
  if (!animation) animation = requestAnimationFrame(drawLatest);
}
function render({ room, id, count, seconds, result, game: g }: Packet) {
  active = g?.phase === "playing";
  el("lobby").hidden = active;
  el("play").hidden = !active;
  if (!g || !active) {
    cancelAnimationFrame(animation);
    animation = 0;
    slides.clear();

    previous = undefined;
    moves.clear();
    ripples.clear();
    stop();
    el("status").textContent =
      (result?.phase === "won"
        ? "撤离成功！"
        : result
          ? "任务失败 · " + result.reason + " · "
          : "") +
      "房间 " +
      room +
      " · " +
      count +
      "/4";
    portrait("portrait", id);
    el("hint").textContent =
      "你是 P" +
      (id + 1) +
      " " +
      roles[id] +
      " · " +
      (count < 2
        ? "分享房间代号，等待队友加入"
        : id
          ? "等待 P1 开始"
          : "队员已就绪");
    el("start").hidden = !!id || count < 2;
    el("start").textContent = result ? "重新开始" : "开始探索";
    return;
  }
  const a = id === 0,
    owner = g.owner;
  el("role").textContent = "P" + (id + 1) + (" " + g.role) + " · " + room;
  el("role").style.color = colors[id];
  el("clock").textContent =
    "层 " +
    g.level +
    "/" +
    levels +
    "   " +
    Math.floor(seconds / 60) +
    ":" +
    String(seconds % 60).padStart(2, "0");
  el("task").textContent = g.loaded
    ? "核心已回收 · 全员叠站在急诊区 ⇧，任一人按 E 撤离"
    : (!g.open ? "住院部和隔离病房各站一块 ◎。" : "双板已激活。") +
      (owner < 0
        ? "光谱去配电室 ϟ 按 E。"
        : owner === 0
          ? "P" + (owner + 1) + " 靠近声纳按 E 交接电池。"
          : "P" + (owner + 1) + " 在手术室 ◆ 按 E，需双板。");

  const me = g.players[id],
    e = g.eye;

  if (!previous || previous.level !== g.level) {
    portrait("badge", id);
    el("play").style.setProperty("--role", colors[id]);
    slides.clear();
    moves.clear();
    memory.clear();
    lastSound = 0;
    fittings.clear();
    landmarks.clear();
    ripples.clear();
    noticeUntil = 0;
    notice("本层巡目 · " + g.watcherName);
  }
  targets = g.targets;
  quiet = !!me.ping;
  const qBtn = document.querySelector<HTMLButtonElement>('[data-key="echo"]')!;
  qBtn.hidden = id > 1;
  qBtn.dataset.role = String(id);
  for (const [key, label, delay] of [
    ["echo", id === 0 ? "Q 光锚" : "Q 回声", id === 0 ? me.cool : me.echo],
    ["mark", "F 标记", me.ping],
    ["warn", g.intent === "hunt" ? "R 追猎警报" : "R 警告", me.ping],
  ] as const) {
    const btn = document.querySelector<HTMLButtonElement>(
      '[data-key="' + key + '"]',
    )!;
    btn.disabled = !!delay;
    btn.textContent = delay
      ? label[0] + " " + Math.ceil(delay / 2) + "s"
      : label;
  }

  if (g.keyHolder < 0) el("task").textContent += " 药房取钥匙。";

  useBtn.textContent = "E " + g.action;
  useBtn.disabled =
    me.trapped ||
    (["开门", "关门"].includes(g.action) && g.busy.includes(g.nearbyDoor));
  if (me.trapped)
    el("task").textContent = me.caught
      ? "你被巡目抓住！用 R 呼救，队友靠近按 E 解救。"
      : "你陷入了地坑！用 R 呼叫队友，等队友靠近按 E 拉起。";
  else if (g.players.some((b) => b.trapped))
    el("task").textContent = "队友被困！靠近被困队友按 E 拉起。";
  for (const sound of g.sounds)
    if (sound.id > lastSound) {
      lastSound = sound.id;
      if (sound.impact) {
        if (!hush.checked) tone(66, 0, 0.13);
        if (!hush.checked) footstep(0, 0.32);
        vibrate(80);
        if (!calm.checked && g.doors.includes(sound.pos))
          screen.animate(
            [
              { transform: "translateX(-2px)" },
              { transform: "translateX(2px)" },
              { transform: "none" },
            ],
            { duration: 140 },
          );
        notice(sound.open ? "门被撞坏，无法关门！" : "巡目正在撞门！");
        if (!sound.open) continue;
      }
      if (
        g.doors.includes(sound.pos) &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        slides.set(sound.pos, { start: performance.now(), open: sound.open });
      doorSound(sound.open, ((sound.pos % W) - (me.pos % W)) / 6);
      if (!sound.impact)
        notice(sound.open ? "听见开门声 · 小心引怪" : "听见关门声 · 小心引怪");
    }
  if (
    previous?.level === g.level &&
    g.keyHolder >= 0 &&
    previous.keyHolder < 0
  ) {
    tone(940);
    notice("P" + (g.keyHolder + 1) + " 取得钥匙 · 仅本人能开锁");
  }

  el("ward").textContent =
    "✚  第七医院  /  " +
    g.zones[me.pos] +
    (me.pos === g.key
      ? " · E 拾取钥匙"
      : g.keyHolder >= 0
        ? " · 钥匙 P" + (g.keyHolder + 1)
        : "") +
    (" · 急救包 ×" + g.meds);
  const danger = !me.trapped && !me.guard && g.beam.includes(me.pos);
  const changed = previous?.step !== g.step;
  const d = e ? distance(e.pos, me.pos) : Infinity;
  const text = danger
    ? me.gaze >= 5
      ? "⚠ 重度减速！立即切断视线"
      : "⚠ 被注视！快绕到掩体后"
    : tips[id];
  if (changed && g.threat && id !== 1 && !hush.checked) {
    tone(
      (g.level < 3 ? 95 : g.level < 5 ? 167 : 64) + g.threat * 6,
      0,
      0.065 / g.threat,
    );
    if (g.threat === 1) footstep(0, 0.12);
  }
  el("sense").textContent =
    (g.scan.length && !danger
      ? "回声探路 · " +
        {
          miss: "未引怪",
          busy: "巡目听到但未转向",
          rest: "巡目闭眼中",
          investigate: "正在调查声源",
          blocked: "巡目被门阻挡",
        }[g.echoResponse ?? "miss"] +
        (g.returnPos >= 0 ? " · 红叉是残影" : "")
      : !danger && g.peek.length
        ? "窗边观察 · 蓝色扇区可见，玻璃不可穿越"
        : !danger && g.lightTicks
          ? "光锚共享照明 · " + Math.ceil(g.lightTicks / 2) + "s"
          : text) +
    (g.blind ? " · 巡目闭眼 " + Math.ceil(g.blind / 2) + "s" : "");
  screen.classList.toggle("danger", danger);
  screen.classList.toggle("alarm", g.loaded);
  if (g.loaded) {
    if (!g.players.some((p) => p.trapped))
      el("task").textContent =
        "全员到急诊区 ⇧ 按 E 撤离 · 脉冲 " + Math.ceil(g.pulseIn / 2) + "s";
    if ((changed || !previous?.loaded) && g.pulseIn === 16) {
      tone(156, 0, 0.06);
      notice("核心脉冲暴露了声纳的位置！");
    }
  }
  if (!danger && g.exposure)
    el("sense").textContent =
      g.exposure < 3
        ? "窗边观察 · 正在对视，快退开！"
        : "窗边观察 · 位置已暴露！";
  else if (!danger && g.intent && !g.blind && !g.peek.length && !g.lightTicks) {
    const mood = {
      patrol: "游荡",
      alert: "警觉",
      investigate: "正在调查",
      hunt: "发现队员！",
      search: "搜索中",
      bash: "正在撞门",
      rest: "休眠",
    }[g.intent];
    el("sense").textContent = "灵感 · 巡目" + mood;
    if (previous?.intent !== g.intent) {
      if (!hush.checked) tone(g.intent === "hunt" ? 79 : 118, 0, 0.05);
      if (g.intent === "hunt") vibrate(110);
    }
  }

  if (me.guard)
    el("sense").textContent =
      "救援保护 · " + me.guard / 2 + " 秒内免捕获，避开陷阱";
  skill.hidden = id < 2;
  skill.disabled = !!me.cool;
  skill.textContent = me.cool
    ? Math.ceil(me.cool / 2) + "s"
    : id === 2
      ? g.canBrace
        ? "加固门"
        : "放电清障"
      : "遮蔽巡目";
  skill.title = "空格释放职业技能";
  if (previous && previous.level === g.level) {
    if (previous.players[id].hp > me.hp) {
      tone(90);
      vibrate(160);
    } else if (danger && (changed || !previous.beam.includes(me.pos))) {
      tone(240);
      vibrate(60);
    } else if (
      id === 3 &&
      changed &&
      e &&
      !e.blind &&
      g.step % (d < 5 ? 1 : d < 10 ? 2 : 4) === 0
    ) {
      if (!hush.checked) tone(106, 0, 0.06);
      vibrate(25);
    }
    if (me.cool > previous.players[id].cool) {
      tone(id === 2 ? 810 : 310);
      vibrate(85);
    }
    if (id === 2 && g.traps.length > previous.traps.length) tone(610);
    if (a && g.open && !previous.open) tone(880);
  }

  if (previous?.level === g.level) {
    const lastView = previous;
    if (g.meds > previous.meds) notice("找到急救包 · 全队共享");
    else if (me.hp > previous.players[id].hp) notice("治疗完成");
    else if (
      previous.action === "搜索" &&
      g.searched.some((p) => !lastView.searched.includes(p))
    )
      notice("柜子是空的");
    if (!me.trapped && previous.players[id].trapped) notice("已被队友拉起");
    g.players.forEach((b, i) => {
      const from = lastView.players[i].pos;
      if (from === b.pos) return;
      if (
        !b.quiet &&
        id !== 1 &&
        from >= 0 &&
        b.pos >= 0 &&
        distance(from, b.pos) === 1
      )
        footstep(((b.pos % W) - (me.pos % W)) / 8, id === i ? 0.115 : 0.055);
      move(i, from, b.pos, lastView.beam.includes(from) || b.quiet ? 300 : 155);
    });
    if (g.players.some((b, i) => b.caught && !lastView.players[i].caught))
      moves.delete(-1);
    else move(-1, lastView.eye?.pos ?? -1, e?.pos ?? -1, 480);
  }
  previous = g;

  const scan = new Set(g.scan),
    temporary = new Set(g.temporary);
  c.drawImage(fog, 0, 0);
  g.map.forEach((v, p) => {
    if (v === -1 && !memory.has(p)) return;
    const [x, y] = xy(p);

    if (v !== -1 && !temporary.has(p)) {
      memory.set(p, v);
      fittings.set(p, {
        zone: g.zones[p],
        kind: g.props.find((o) => o.pos === p)?.kind || "",
        door: g.doors.includes(p),
        pane: g.windows.includes(p),
        locked: g.locks.includes(p),
      });
    }
    const f = fittings.get(p);
    if (g.windows.includes(p) || (v === -1 && f?.pane)) {
      c.fillStyle = "#0b293c";
      c.fillRect(x, y, 24, 24);
      c.fillStyle = v === -1 ? "#39647a" : "#79dcff";
      c.fillRect(x, y + 3, 24, 3);
      c.fillRect(x, y + 18, 24, 3);
      c.fillStyle = "#4286aa";
      c.fillRect(x + 2, y + 6, 20, 12);
      c.fillStyle = "#c6f4ff";
      for (let j = 0; j < 4; j++)
        c.fillRect(x + 5 + j * 2, y + 13 - j * 2, 3, 2);
      return;
    }
    const doorHere = v === -1 ? !!f?.door : g.doors.includes(p);
    if (doorHere && (v === -1 ? memory.get(p) : v) === 0) {
      const locked = v === -1 ? f?.locked : g.locks.includes(p);

      doorPanel(c, x, y, !!locked && g.keyHolder !== id, v === -1);
      if (g.braces.includes(p)) {
        c.fillStyle = colors[2];
        c.fillRect(x + 1, y + 6, 22, 3);
        c.fillRect(x + 1, y + 15, 22, 3);
      }
      if (g.damage[p]) {
        if (
          !calm.checked &&
          g.sounds.some((s) => s.impact && s.pos === p && s.step === g.step)
        ) {
          c.fillStyle = "#c5ae94";
          for (let j = 0; j < 6; j++)
            c.fillRect(x + 3 * j, y + 19 - (j % 3) * 2, 2, 2);
        }
        c.fillStyle = "#ff9366";
        for (let j = 0; j < Math.min(9, g.damage[p] * 3); j++)
          c.fillRect(x + 8 + (j % 3) * 2, y + 3 + j * 2, 3, 2);
      }
      return;
    }
    paintTile(
      c,
      p,
      (v === -1 ? memory.get(p) : v) === 0,
      f?.zone || "",
      f?.kind || "",
      doorHere,
      v === -1,
      scan.has(p),
    );
  });
  for (const p of g.broken) icon(p, "╳", "#c68361");
  if (g.key >= 0) keySprite(c, ...(xy(g.key) as [number, number]));
  for (const o of g.props)
    if (o.kind === "cabinet") {
      const [x, y] = xy(o.pos);
      if (g.searched.includes(o.pos)) {
        c.fillStyle = "#0a1520";
        c.fillRect(x + 4, y + 3, 16, 16);
      } else {
        c.fillStyle = "#ffcf70";
        c.fillRect(x + 16, y, 6, 6);
        c.fillStyle = "#ffeda7";
        c.fillRect(x + 18, y - 2, 2, 10);
      }
    }

  if (a) {
    c.fillStyle = "#00ffa50d";
    c.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    const [x, y] = xy(me.pos);
    const light = c.createRadialGradient(
      x + 12,
      y + 12,
      46,
      x + 12,
      y + 12,
      130,
    );
    light.addColorStop(0, "#00081400");
    light.addColorStop(1, "#01061560");
    c.fillStyle = light;
    c.fillRect(0, 0, canvas.width, canvas.height);
    if (id === 2) {
      c.save();
      c.strokeStyle = "#bda0ff";
      c.lineWidth = 1;
      c.setLineDash([4, 5]);
      c.beginPath();
      c.arc(x + 12, y + 12, 96, 0, 7);
      c.stroke();
      c.restore();
    }
  }

  for (const p of g.peek) {
    const [x, y] = xy(p);
    c.fillStyle = "#60cdff40";
    c.fillRect(x, y, 24, 24);
  }
  for (const p of g.lit) {
    const [x, y] = xy(p);
    c.fillStyle = "#71ffd039";
    c.fillRect(x, y, 24, 24);
  }
  if (g.loaded) {
    c.fillStyle = calm.checked
      ? "#ed28121c"
      : g.pulseIn > 13
        ? "#ed281235"
        : "#ed28121c";
    c.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (!calm.checked && (danger || g.threat === 1 || g.threat === 2)) {
    const [cx, cy] = xy(me.pos),
      shade = c.createRadialGradient(
        cx + 12,
        cy + 12,
        28,
        cx + 12,
        cy + 12,
        138,
      );
    shade.addColorStop(0, "#00000000");
    shade.addColorStop(
      1,
      danger ? (g.step % 2 ? "#9c092355" : "#75082140") : "#04072058",
    );
    c.fillStyle = shade;
    c.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (g.light >= 0) icon(g.light, "✧", "#cffff1");
  const cone = new Set(g.beam);
  for (const p of cone) {
    const [x, y] = xy(p);
    c.fillStyle = "#ff392757";
    c.fillRect(x, y, 24, 24);
    c.fillStyle = "#ff7057";
    if (!cone.has(p - W)) c.fillRect(x, y, 24, 2);
    if (!cone.has(p + W)) c.fillRect(x, y + 22, 24, 2);
    if (!cone.has(p - 1)) c.fillRect(x, y, 2, 24);
    if (!cone.has(p + 1)) c.fillRect(x + 22, y, 2, 24);
  }

  for (const [p, s] of landmarks) {
    if (
      (s === "ϟ" && (g.owner !== -1 || g.loaded)) ||
      (s === "◆" && g.loaded)
    ) {
      landmarks.delete(p);
      continue;
    }
    if (g.map[p] === -1) {
      if (s === "ϟ") battery(c, ...(xy(p) as [number, number]), "#718499");
      else icon(p, s, "#718499");
    }
  }
  for (const [p, s] of [
    [g.exit, "⇧"],
    [g.cell, "ϟ"],
    [g.core, "◆"],
    ...g.pads.map((p) => [p, "◎"] as const),
  ] as const) {
    if (p >= 0 && !temporary.has(p)) landmarks.set(p, s);
  }
  g.traps.forEach((p) => icon(p, "▲", "#ff665f"));
  g.pads.forEach((p) => icon(p, "◎", g.open ? "#497777" : colors[0]));
  if (g.cell >= 0) battery(c, ...(xy(g.cell) as [number, number]), "#ffda5b");
  icon(g.core, g.loaded ? "" : "◆", "#d6a6ff");
  icon(g.exit, "⇧", g.loaded ? "#9eff73" : "#577765");

  if (g.returnPos >= 0) icon(g.returnPos, "×", "#ff7063");
  for (const m of g.marks) {
    const [x, y] = xy(m.pos);
    c.strokeStyle =
      m.kind === "warn" || m.kind === "spotted"
        ? "#ff5848"
        : m.kind === "echo"
          ? "#75dfff"
          : "#ffe25c";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x + 12, y + 12, m.kind === "echo" ? 26 : 11, 0, 7);
    c.stroke();
    if (m.time > last) {
      tone(
        m.kind === "warn" || m.kind === "spotted"
          ? 185
          : m.kind === "mark"
            ? 740
            : 440,
      );
      last = m.time;
    }
  }
  actors(g, id);
  const m = g.marks.at(-1);
  if (performance.now() > noticeUntil)
    el("signal").textContent = m
      ? "P" +
        (m.id + 1) +
        " · " +
        (m.kind === "warn" || m.kind === "spotted"
          ? m.kind === "spotted"
            ? "巡目发现队员！"
            : "警告"
          : m.kind === "mark"
            ? "标记"
            : "回声") +
        " (" +
        (m.pos % W) +
        "," +
        Math.floor(m.pos / W) +
        ")"
      : "";
  const team = el("team");
  if (team.childElementCount !== g.players.length)
    team.replaceChildren(
      ...g.players.map(() => document.createElement("span")),
    );
  g.players.forEach((b, i) => {
    const s = team.children[i] as HTMLElement;
    s.style.color = colors[i];
    const label =
      "P" +
      (i + 1) +
      (b.pos < 0
        ? " · ? ♥"
        : " (" + (b.pos % W) + "," + Math.floor(b.pos / W) + ") ♥") +
      b.hp +
      (b.trapped ? (b.caught ? " 被捕" : " 陷落") : "") +
      (owner === i ? "ϟ" : "") +
      "  ";
    if (s.textContent !== label) s.textContent = label;
  });
}
screen.onpointerdown = (e) => {
  const r = screen.getBoundingClientRect();

  const p =
    Math.floor(left + ((e.clientX - r.left) * cols) / r.width) +
    W * Math.floor(topRow + ((e.clientY - r.top) * rows) / r.height);

  if (quiet) return notice("信号冷却中");
  if (!targets.includes(p)) return notice("只能标记 3 格内亲眼看见的通路");
  send(e.button === 2 ? "warn" : "mark", p);
};
screen.oncontextmenu = (e) => e.preventDefault();
const pad = document.querySelector<HTMLElement>(".pad")!;
const directions = ["up", "down", "left", "right"];
let timer = 0,
  held = "",
  pointer: number | undefined;
let sneak = false,
  shift = false;
function quietButton() {
  el("sneak").setAttribute("aria-pressed", String(sneak || shift));
}
el("sneak").onpointerdown = (e) => {
  e.stopPropagation();
  sneak = !sneak;
  quietButton();
};
function sendMove(k: string) {
  send(sneak || shift ? "quiet-" + k : k);
}
const pressed = new Map<string, string>();
function steer(k: string) {
  if (k === held) return;
  clearInterval(timer);
  pad.querySelector(".held")?.classList.remove("held");
  held = k;
  if (!k || !active) return;
  pad.querySelector('[data-key="' + k + '"]')?.classList.add("held");
  sendMove(k);
  timer = window.setInterval(() => sendMove(k), 155);
}
function stop() {
  pointer = undefined;
  shift = false;
  sneak = false;
  quietButton();
  pressed.clear();
  steer("");
}
function press(k: string) {
  if (!active) return;
  if (k === "echo") {
    const role =
      document.querySelector<HTMLButtonElement>('[data-key="echo"]')!.dataset
        .role;
    if (role === "0") k = "skill";
    else if (role !== "1") return;
  }
  send(k);
}
const keys: Record<string, string> = {
  " ": "skill",
  w: "up",
  a: "left",
  s: "down",
  d: "right",
  arrowup: "up",
  arrowdown: "down",
  arrowleft: "left",
  arrowright: "right",

  e: "use",
  q: "echo",
  r: "warn",
  f: "mark",
};
window.onkeydown = (e) => {
  if (e.key === "Shift" && active) {
    shift = true;
    quietButton();
    return;
  }
  const k = keys[e.key.toLowerCase()];
  if (!active || !k || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  if (e.repeat) return;
  if (directions.includes(k)) {
    pressed.set(e.code, k);
    if (pointer === undefined) steer(k);
  } else press(k);
};
function resume() {
  steer([...pressed.values()].at(-1) ?? "");
}
window.onkeyup = (e) => {
  if (e.key === "Shift") {
    shift = false;
    quietButton();
    return;
  }
  if (pressed.delete(e.code) && pointer === undefined) resume();
};
window.onblur = stop;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
function turn(e: PointerEvent) {
  if (pointer !== e.pointerId) return;
  const rect = pad.getBoundingClientRect(),
    x = (e.clientX - rect.left) / rect.width - 0.5,
    y = (e.clientY - rect.top) / rect.height - 0.5;
  const radius = Math.hypot(x, y);
  steer(
    radius < 0.12 || radius > 0.79
      ? ""
      : Math.abs(x) > Math.abs(y)
        ? x > 0
          ? "right"
          : "left"
        : y > 0
          ? "down"
          : "up",
  );
}
pad.onpointerdown = (e) => {
  if (!active || pointer !== undefined || e.button !== 0) return;
  pointer = e.pointerId;
  pad.setPointerCapture(pointer);
  turn(e);
};
pad.onpointermove = turn;
function release(e: PointerEvent) {
  if (e.pointerId === pointer) {
    pointer = undefined;
    resume();
  }
}
pad.onpointercancel = pad.onpointerup = pad.onlostpointercapture = release;
document
  .querySelectorAll<HTMLButtonElement>(".actions [data-key]")
  .forEach((b) => {
    b.onpointerdown = (e) => {
      if (e.button === 0 && !b.disabled) press(b.dataset.key!);
    };
  });
