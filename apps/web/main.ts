import "./style.css";
import { colors, hero, sprite } from "../../packages/assets/pixels.ts";
import {
  join,
  send,
  tone,
  pulse,
} from "../../packages/platform-adapter/web.ts";
import {
  W,
  levels,
  roles,
  distance,
  type View,
} from "../../packages/game-core/game.ts";
import type { Packet } from "../../packages/protocol/index.ts";
const el = (id: string) => document.getElementById(id)!;
const canvas = el("map") as HTMLCanvasElement,
  c = canvas.getContext("2d")!;
hero((el("hero") as HTMLCanvasElement).getContext("2d")!);
const input = document.querySelector("input")!;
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
    el("home").hidden = false;
    el("play").hidden = el("lobby").hidden = true;
    el("error").textContent = "连接中断或房间已满、正在游戏。请重试。";
  });
};
el("start").onclick = () => send("start");
const xy = (p: number) => [(p % W) * 24, Math.floor(p / W) * 24];
function icon(p: number, s: string, color: string) {
  if (p < 0) return;
  const [x, y] = xy(p);
  c.fillStyle = color;
  c.textAlign = "center";
  c.font = "bold 18px sans-serif";
  c.fillText(s, x + 12, y + 18);
}

const skill = el("ability") as HTMLButtonElement;
const tips = [
  "夜视 · 直视 6 格，标出双板和电池",
  "听振 · 蓝环为脚步，红环为巡目，留意红刺",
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
const base = document.createElement("canvas");
base.width = canvas.width;
base.height = canvas.height;
const ripples = new Map<string, number>();
function sonar(g: View) {
  base.getContext("2d")!.drawImage(canvas, 0, 0);
  const now = performance.now();
  for (const [k, time] of ripples) if (now - time > 1800) ripples.delete(k);
  const events = g.waves.map((w) => {
    const k = [w.id, w.step, w.pos].join("/");
    if (!ripples.has(k)) {
      ripples.set(k, now);
      tone(
        w.id < 0 ? 125 : 540,
        ((w.pos % W) - (g.players[1].pos % W)) / 8,
        0.024,
      );
    }
    return { ...w, time: ripples.get(k)! };
  });
  function draw() {
    c.drawImage(base, 0, 0);
    let more = false;
    for (const w of events) {
      const t = (performance.now() - w.time) / 1150;
      if (t >= 1) continue;
      more = true;
      const [x, y] = xy(w.pos);
      c.strokeStyle = w.id < 0 ? "#ff665f" : "#6adfff";
      c.lineWidth = 1.5;
      c.globalAlpha = 1 - t;
      for (const r of [5, 10]) {
        c.beginPath();
        c.arc(x + 12, y + 12, r + 18 * t, 0, Math.PI * 2);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    if (more) animation = requestAnimationFrame(draw);
  }
  draw();
}
function render({ room, id, count, seconds, game: g }: Packet) {
  cancelAnimationFrame(animation);
  active = g?.phase === "playing";
  el("lobby").hidden = active;
  el("play").hidden = !active;
  if (!g || !active) {
    previous = undefined;
    ripples.clear();
    stop();
    el("status").textContent =
      (g?.phase === "won"
        ? "撤离成功！"
        : g
          ? "任务失败 · " + g.reason + " · "
          : "") +
      "房间 " +
      room +
      " · " +
      count +
      "/4";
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
    el("start").textContent = g ? "重新开始" : "开始探索";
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
    ? "核心已回收 · 全员叠站在绿色 ⇧，任一人按 E 撤离"
    : (!g.open ? "两人同时分站两块青色 ◎，光谱点图指路。" : "双板已激活。") +
      (owner < 0
        ? "光谱站到黄色 ϟ 按 E 拾取电池。"
        : owner === 0
          ? "P" + (owner + 1) + " 靠近声纳按 E 交接电池。"
          : "P" + (owner + 1) + " 在紫色 ◆ 按 E 回收核心，需激活双板。");

  const me = g.players[id],
    e = g.eye;

  if (!previous || previous.level !== g.level) {
    memory.clear();
    landmarks.clear();
    ripples.clear();
    noticeUntil = 0;
  }
  targets = g.targets;
  quiet = !!me.ping;
  for (const [key, label, delay] of [
    ["echo", "Q 回声", me.echo],
    ["mark", "F 标记", me.ping],
    ["warn", "R 警告", me.ping],
  ] as const) {
    const btn = document.querySelector<HTMLButtonElement>(
      '[data-key="' + key + '"]',
    )!;
    btn.disabled = !!delay;
    btn.textContent = delay
      ? label[0] + " " + Math.ceil(delay / 2) + "s"
      : label;
  }
  const danger = g.beam.includes(me.pos);
  const changed = previous?.step !== g.step;
  const d = e ? distance(e.pos, me.pos) : Infinity;
  const text = danger ? "⚠ 被注视！立即离开红线 " + me.gaze + "/3" : tips[id];
  el("sense").textContent =
    (g.scan.length && !danger
      ? g.returnPos >= 0
        ? "⚠ 红叉是残影，巡目已听见！离开发声处"
        : "回声探路 · 蓝色通道内无巡目回波"
      : text) + (g.blind ? " · 巡目闭眼 " + Math.ceil(g.blind / 2) + "s" : "");
  canvas.classList.toggle("danger", danger);
  skill.hidden = id < 2;
  skill.disabled = !!me.cool;
  skill.textContent =
    (id === 2 ? "空格 · 放电清障" : "空格 · 遮蔽巡目") +
    (me.cool ? " · " + Math.ceil(me.cool / 2) + "s" : "");
  if (previous && previous.level === g.level) {
    if (previous.players[id].hp > me.hp) {
      tone(90);
      pulse(160);
    } else if (danger && (changed || !previous.beam.includes(me.pos))) {
      tone(240);
      pulse(60);
    } else if (
      id === 3 &&
      changed &&
      e &&
      !e.blind &&
      g.step % (d < 5 ? 1 : d < 10 ? 2 : 4) === 0
    ) {
      tone(106, 0, 0.06);
      pulse(25);
    }
    if (me.cool > previous.players[id].cool) {
      tone(id === 2 ? 810 : 310);
      pulse(85);
    }
    if (id === 2 && g.traps.length > previous.traps.length) tone(610);
    if (a && g.open && !previous.open) tone(880);
  }
  previous = g;

  const scan = new Set(g.scan),
    temporary = new Set(g.temporary);
  g.map.forEach((v, p) => {
    const [x, y] = xy(p);

    if (v === -1) {
      c.fillStyle =
        memory.get(p) === 1 ? "#10202d" : memory.has(p) ? "#203141" : "#040911";
      c.fillRect(x, y, 24, 24);
      if (!memory.has(p)) {
        c.fillStyle = "#101a27";
        c.fillRect(x + 11, y + 11, 2, 2);
      }
      return;
    }
    if (!temporary.has(p)) memory.set(p, v);
    c.fillStyle = scan.has(p) ? "#12546d" : v ? "#182838" : "#18283c";
    c.fillRect(x, y, 24, 24);
    if (!v) {
      c.fillStyle = "#2b4257";
      c.fillRect(x + 1, y + 1, 22, 17);
      c.fillStyle = "#3a5366";
      c.fillRect(x + 1, y + 1, 22, 2);
    } else {
      c.fillStyle = "#203247";
      c.fillRect(x + 5 + (p % 11), y + 8, 2, 2);
    }
  });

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
  for (const p of g.beam) {
    const [x, y] = xy(p);
    c.fillStyle = "#ff322455";
    c.fillRect(x, y, 24, 24);
    c.fillStyle = "#ff604e";
    c.fillRect(x, y + 21, 24, 2);
  }

  for (const [p, s] of landmarks) {
    if (
      (s === "ϟ" && (g.owner !== -1 || g.loaded)) ||
      (s === "◆" && g.loaded)
    ) {
      landmarks.delete(p);
      continue;
    }
    if (g.map[p] === -1) icon(p, s, "#718499");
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
  icon(g.cell, "ϟ", "#ffda5b");
  icon(g.core, g.loaded ? "" : "◆", "#d6a6ff");
  icon(g.exit, "⇧", g.loaded ? "#9eff73" : "#577765");
  g.players.forEach((_, offset) => {
    const i = (id + 1 + offset) % g.players.length;
    const b = g.players[i];
    if (b.pos < 0) return;
    const [x, y] = xy(b.pos);
    sprite(c, x + 4, y + 3, colors[i]);
    c.fillStyle = colors[i];
    c.fillRect(x + i * 6, y, 5, 3);
    if (i === id) {
      c.fillStyle = "#fff";
      c.fillRect(x + 8, y + 21, 8, 2);
    }
  });

  if (g.returnPos >= 0) icon(g.returnPos, "×", "#ff7063");
  if (e) {
    const [x, y] = xy(e.pos);
    c.save();
    c.translate(x + 12, y + 12);
    c.shadowColor = e.blind ? "#7891aa" : "#ff3523";
    c.shadowBlur = 9;
    c.fillStyle = e.blind ? "#8799ac" : "#ff483c";
    for (let i = -3; i <= 3; i++)
      c.fillRect(-11 + Math.abs(i) * 2, i * 3 - 1, 22 - Math.abs(i) * 4, 3);
    c.shadowBlur = 0;
    c.fillStyle = "#230d23";
    c.fillRect(-9, -5, 18, 10);
    if (!e.blind) {
      c.translate(
        Math.abs(e.dir) === 1 ? 4 * e.dir : 0,
        Math.trunc(e.dir / W) * 3,
      );
      c.fillStyle = "#ffe797";
      c.fillRect(-3, -5, 6, 10);
      c.fillStyle = "#fff";
      c.fillRect(-3, -4, 3, 3);
    } else {
      c.fillStyle = "#91a9bd";
      c.fillRect(-9, 0, 18, 2);
    }
    c.restore();
  }
  for (const m of g.marks) {
    const [x, y] = xy(m.pos);
    c.strokeStyle =
      m.kind === "warn" ? "#ff5848" : m.kind === "echo" ? "#75dfff" : "#ffe25c";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x + 12, y + 12, m.kind === "echo" ? 26 : 11, 0, 7);
    c.stroke();
    if (m.time > last) {
      tone(m.kind === "warn" ? 185 : m.kind === "mark" ? 740 : 440);
      last = m.time;
    }
  }
  if (id === 1) sonar(g);
  const m = g.marks.at(-1);
  if (performance.now() > noticeUntil)
    el("signal").textContent = m
      ? "P" +
        (m.id + 1) +
        " · " +
        (m.kind === "warn" ? "警告" : m.kind === "mark" ? "标记" : "回声") +
        " (" +
        (m.pos % W) +
        "," +
        Math.floor(m.pos / W) +
        ")"
      : "";
  el("team").replaceChildren(
    ...g.players.map((b, i) => {
      const s = document.createElement("span");
      s.style.color = colors[i];
      s.textContent =
        "P" +
        (i + 1) +
        (b.pos < 0
          ? " · ? ♥"
          : " (" + (b.pos % W) + "," + Math.floor(b.pos / W) + ") ♥") +
        b.hp +
        (owner === i ? "ϟ" : "") +
        "  ";
      return s;
    }),
  );
}
canvas.onpointerdown = (e) => {
  const r = canvas.getBoundingClientRect();

  const p =
    Math.floor(((e.clientX - r.left) * W) / r.width) +
    W * Math.floor(((e.clientY - r.top) * 17) / r.height);
  if (quiet) return notice("信号冷却中");
  if (!targets.includes(p)) return notice("只能标记 3 格内亲眼看见的通路");
  send(e.button === 2 ? "warn" : "mark", p);
};
canvas.oncontextmenu = (e) => e.preventDefault();
let timer = 0,
  held = "";
function stop() {
  clearInterval(timer);
  held = "";
}
function press(k: string) {
  if (!active) return;
  stop();
  send(k);
  if (["up", "down", "left", "right"].includes(k)) {
    held = k;
    timer = window.setInterval(() => send(k), 155);
  }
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
  const k = keys[e.key.toLowerCase()];
  if (active && k) {
    e.preventDefault();
    if (!e.repeat) press(k);
  }
};
window.onkeyup = (e) => {
  if (keys[e.key.toLowerCase()] === held) stop();
};
window.onblur = stop;
document.querySelectorAll<HTMLButtonElement>("[data-key]").forEach((b) => {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(b.dataset.key!);
  };
  b.onlostpointercapture = stop;
});
