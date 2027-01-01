import { width as W, mid } from "../protocol/index.ts";
// 12 design pixels per tile, painted at 2x. Draw fixtures on their department floor.
const tile: Record<string, string> = {
  卫生间: "#305255",
  清洁间: "#394a44",
  消毒间: "#354859",
  护士站: "#504450",
  检验科: "#303c52",
  急诊区: "#493942",
  住院部: "#29404c",
  隔离病房: "#443e31",
  药房: "#214b48",
  配电室: "#463c32",
  手术室: "#234454",
  转运走廊: "#303841",
};
export function paintTile(
  c: CanvasRenderingContext2D,
  p: number,
  wall: boolean,
  zone: string,
  kind: string,
  door: boolean,
  dim: boolean,
  scan: boolean,
) {
  const x = (p % W) * 24,
    y = Math.floor(p / W) * 24;
  function box(i: number, j: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.fillRect(x + i * 2, y + j * 2, w * 2, h * 2);
  }
  const black = "#0a151e",
    steel = "#82999e",
    light = "#d1ded1",
    rust = "#ac553d",
    mint = "#55e9bf",
    gold = "#ffbf52";
  box(0, 0, 12, 12, black);
  if (wall && !kind) {
    box(0, 0, 12, 11, "#394755");
    box(0, 0, 12, 2, "#e1e3c8");
    box(0, 2, 12, 1, "#66777b");
    for (let j = 0; j < 2; j++) {
      const split = (p + j) % 2 ? 4 : 8;
      box(0, 3 + j * 4, split - 1, 3, "#a9b8b2");
      box(split, 3 + j * 4, 12 - split, 3, j ? "#889ca0" : "#bac6bf");
    }
    box(0, 10, 12, 1, "#55666c");
    if (p % 5 === 1) {
      box(2, 0, 3, 1, "#997461");
      box(3, 1, 1, 4, "#855342");
      box(4, 4, 2, 1, "#694238");
    }
  } else {
    box(0, 0, 12, 12, scan ? "#155979" : tile[zone] || "#27303a");
    box(0, 0, 12, 1, "#111e295c");
    box(0, 0, 1, 12, "#0b182455");
    box(1, 1, 10, 1, "#ffffff0c");
    if (p % 7 === 3 || p % 11 === 0) {
      box(2, 4, 4, 2, "#241c22");
      box(4, 6, 4, 2, "#351f25");
      box(8, 8, 2, 1, "#6f342d");
      box(3, 3, 2, 2, "#693734");
    } else if (p % 4 === 2) {
      for (let i = 0; i < 4; i++) box(i + 4, 2 + i * 2, 1, 2, "#121e28");
      box(3, 6, 3, 1, "#182832");
    }
    if (zone === "转运走廊" && Math.floor(p / W) === mid) {
      box(0, 5, 9, 1, "#dfac53");
      box(0, 7, 9, 1, "#dfac53");
    }
    if (door) {
      orient(c, p);
      for (const i of [-12, 8]) {
        c.fillStyle = black;
        c.fillRect(i, -12, 4, 24);
        c.fillStyle = steel;
        c.fillRect(i + 1, -11, 2, 22);
        c.fillStyle = mint;
        c.fillRect(i, -5, 4, 10);
      }
      c.restore();
    }
  }
  if (kind) box(1, 8, 10, 4, "#00000080");
  switch (kind) {
    case "toilet":
      box(2, 0, 8, 4, light);
      box(7, 1, 2, 1, steel);
      box(3, 4, 6, 7, light);
      box(2, 5, 8, 4, light);
      box(4, 5, 4, 4, steel);
      box(4, 6, 4, 2, "#356879");
      break;
    case "sink":
      box(1, 2, 10, 8, light);
      box(2, 4, 8, 5, steel);
      box(3, 5, 6, 3, "#31566a");
      box(5, 1, 2, 5, light);
      box(2, 3, 1, 1, "#dc6046");
      box(9, 3, 1, 1, "#5085fe");
      break;
    case "bed":
      box(1, 0, 10, 12, black);
      box(2, 0, 8, 10, steel);
      box(3, 1, 6, 8, light);
      box(4, 2, 4, 1, "#fffce7");
      box(3, 4, 6, 5, "#3c898d");
      box(3, 4, 6, 1, "#96cebe");
      box(3, 10, 1, 2, steel);
      box(8, 10, 1, 2, steel);
      box(7, 7, 2, 2, rust);
      break;
    case "monitor":
      box(5, 7, 2, 4, steel);
      box(3, 10, 6, 1, steel);
      box(1, 1, 10, 7, steel);
      box(2, 2, 8, 5, black);
      box(2, 4, 8, 1, mint);
      box(5, 3, 1, 2, mint);
      box(6, 4, 1, 2, mint);
      box(9, 7, 1, 1, gold);
      break;
    case "iv":
      box(5, 1, 1, 10, light);
      box(3, 1, 6, 1, steel);
      box(2, 10, 7, 1, steel);
      box(7, 2, 3, 4, light);
      box(7, 4, 3, 2, rust);
      box(8, 6, 1, 3, steel);
      break;
    case "cart":
      box(1, 3, 10, 7, steel);
      box(2, 4, 8, 5, "#963c38");
      box(3, 10, 1, 2, black);
      box(8, 10, 1, 2, black);
      box(2, 1, 2, 2, light);
      box(6, 2, 3, 1, gold);
      box(4, 6, 4, 1, light);
      break;
    case "cabinet":
      box(1, 0, 10, 11, steel);
      box(1, 0, 10, 1, light);
      for (let j = 1; j < 10; j += 3) {
        box(2, j, 8, 2, black);
        box(3, j, 1, 2, mint);
        box(5, j + 1, 2, 1, light);
        box(8, j, 1, 2, j === 4 ? rust : gold);
      }
      break;
    case "power":
      box(1, 0, 10, 11, "#646967");
      box(2, 1, 8, 4, black);
      box(3, 2, 1, 2, gold);
      box(5, 2, 1, 2, rust);
      box(8, 2, 1, 2, mint);
      for (let i = 6; i <= 9; i += 2) box(3, i, 6, 1, black);
      break;
    case "lamp":
      box(5, 6, 2, 5, steel);
      box(2, 2, 8, 5, light);
      box(3, 1, 6, 7, light);
      box(3, 3, 6, 3, "#fff4ae");
      box(5, 4, 2, 1, "#fff");
      break;
    case "screen":
      box(1, 0, 10, 10, steel);
      for (let i = 2; i < 10; i += 2) box(i, 1, 1, 8, "#616a49");
      box(2, 5, 8, 1, gold);
      break;
  }
  if (dim) box(0, 0, 12, 12, wall ? "#05112277" : "#050e1ab0");
}
export function battery(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
) {
  c.fillStyle = "#101923";
  c.fillRect(x + 4, y + 3, 16, 20);
  c.fillStyle = color;
  c.fillRect(x + 9, y + 1, 6, 3);
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.strokeRect(x + 5, y + 4, 14, 18);
  for (const [i, row] of [
    "00011",
    "00110",
    "01100",
    "11111",
    "00110",
    "01100",
    "11000",
  ].entries())
    for (let k = 0; k < 5; k++)
      if (row[k] === "1") c.fillRect(x + 7 + k * 2, y + 6 + i * 2, 2, 2);
}
function orient(c: CanvasRenderingContext2D, p: number) {
  c.save();
  c.translate((p % W) * 24 + 12, Math.floor(p / W) * 24 + 12);
  if ([5, 19].includes(Math.floor(p / W))) c.rotate(Math.PI / 2);
}
export function movingPanel(
  c: CanvasRenderingContext2D,
  p: number,
  fraction: number,
) {
  c.save();
  c.translate((p % W) * 24, Math.floor(p / W) * 24);
  c.beginPath();
  c.rect(0, 0, 24, 24);
  c.clip();
  doorPanel(c, -Math.round(24 * fraction), 0, false, false);
  c.restore();
}
export function doorPanel(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  locked: boolean,
  dim: boolean,
) {
  c.save();
  c.translate(x, y);
  c.fillStyle = "#070e19";
  c.fillRect(0, 0, 24, 24);
  c.fillStyle = locked ? "#ec7355" : "#6cc8d1";
  c.fillRect(1, 1, 22, 22);
  c.fillStyle = locked ? "#692d33" : "#254756";
  c.fillRect(3, 3, 18, 20);
  c.fillStyle = "#0b1723";
  c.fillRect(5, 4, 14, 6);
  c.fillStyle = locked ? "#ffb052" : "#8de0da";
  c.fillRect(6, 5, 12, 3);
  c.fillStyle = "#ffc866";
  if (locked) {
    c.fillRect(9, 10, 6, 5);
    c.fillStyle = "#692d33";
    c.fillRect(11, 12, 2, 3);
    c.fillStyle = "#ffc866";
    c.fillRect(7, 14, 10, 6);
    c.fillStyle = "#321726";
    c.fillRect(11, 15, 2, 4);
  } else {
    c.fillRect(14, 14, 6, 2);
    c.fillRect(18, 15, 2, 3);
  }
  if (dim) {
    c.fillStyle = "#050e1a90";
    c.fillRect(0, 0, 24, 24);
  }
  c.restore();
}
export function keySprite(c: CanvasRenderingContext2D, x: number, y: number) {
  c.fillStyle = "#ffdb61";
  c.fillRect(x + 2, y + 7, 10, 10);
  c.fillRect(x + 11, y + 10, 11, 3);
  c.fillRect(x + 19, y + 13, 3, 4);
  c.fillRect(x + 15, y + 13, 2, 3);
  c.fillStyle = "#251d2a";
  c.fillRect(x + 5, y + 10, 4, 4);
}
