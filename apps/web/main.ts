import "./style.css";
import { colors, hero, sprite } from "../../packages/assets/pixels.ts";
import { join, send, tone } from "../../packages/platform-adapter/web.ts";
import { W, levels } from "../../packages/game-core/game.ts";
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
function render({ room, id, count, seconds, game: g }: Packet) {
  active = g?.phase === "playing";
  el("lobby").hidden = active;
  el("play").hidden = !active;
  if (!g || !active) {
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
  const a = id % 2 === 0,
    owner = g.owner;
  el("role").textContent =
    "P" + (id + 1) + (a ? " 光谱" : " 声纳") + " · " + room;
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
        : owner % 2 === 0
          ? "P" + (owner + 1) + " 靠近声纳按 E 交接电池。"
          : "P" + (owner + 1) + " 在紫色 ◆ 按 E 回收核心，需激活双板。");
  g.map.forEach((v, p) => {
    const [x, y] = xy(p);
    c.fillStyle = v ? "#0c1622" : "#18283c";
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
  g.traps.forEach((p) => icon(p, "▲", "#ff665f"));
  g.pads.forEach((p) => icon(p, "◎", g.open ? "#497777" : colors[0]));
  icon(g.cell, "ϟ", "#ffda5b");
  icon(g.core, g.loaded ? "" : "◆", "#d6a6ff");
  icon(g.exit, "⇧", g.loaded ? "#9eff73" : "#577765");
  g.players.forEach((b, i) => {
    const [x, y] = xy(b.pos);
    sprite(c, x + 4, y + 3, colors[i]);
    c.fillStyle = colors[i];
    c.fillRect(x + i * 6, y, 5, 3);
  });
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
  const m = g.marks.at(-1);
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
        " (" +
        (b.pos % W) +
        "," +
        Math.floor(b.pos / W) +
        ") ♥" +
        b.hp +
        (owner === i ? "ϟ" : "") +
        "  ";
      return s;
    }),
  );
}
canvas.onpointerdown = (e) => {
  const r = canvas.getBoundingClientRect();
  send(
    e.button === 2 ? "warn" : "mark",
    Math.floor(((e.clientX - r.left) * W) / r.width) +
      W * Math.floor(((e.clientY - r.top) * 17) / r.height),
  );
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
