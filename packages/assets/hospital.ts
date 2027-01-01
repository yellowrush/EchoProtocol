// 12 design pixels per tile, painted at 2x. Draw fixtures on their department floor.
const tile: Record<string, string> = {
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
  const x = (p % 23) * 24,
    y = Math.floor(p / 23) * 24;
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
    if (zone === "转运走廊" && Math.floor(p / 23) === 8) {
      box(0, 5, 9, 1, "#dfac53");
      box(0, 7, 9, 1, "#dfac53");
    }
    if (door) {
      box(0, 4, 12, 4, black);
      for (let i = 0; i < 12; i += 4) {
        box(i, 6, 2, 2, gold);
        box(i + 1, 4, 2, 2, gold);
      }
    }
  }
  if (kind) box(1, 8, 10, 4, "#00000080");
  switch (kind) {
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
export function medkit(c: CanvasRenderingContext2D, x: number, y: number) {
  c.fillStyle = "#141622";
  c.fillRect(x + 1, y + 3, 22, 19);
  c.fillStyle = "#ef744a";
  c.fillRect(x + 3, y + 5, 18, 15);
  c.fillStyle = "#fff6d6";
  c.fillRect(x + 10, y + 7, 4, 11);
  c.fillRect(x + 6, y + 11, 12, 3);
}
