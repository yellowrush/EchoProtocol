export const colors = ["#53f7d1", "#ffbe66", "#b6a1ff", "#ff94be"];
export function sprite(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  size = 2,
) {
  const ink = ["", "#081420", color, "#f6ffff", "#38506a"];
  [
    "00111100",
    "01233210",
    "12222221",
    "12344441",
    "12211111",
    "01422410",
    "12422421",
    "01111110",
    "01200120",
  ].forEach((line, j) =>
    [...line].forEach((v, i) => {
      if (+v) {
        c.fillStyle = ink[+v];
        c.fillRect(x + i * size, y + j * size, size, size);
      }
    }),
  );
}
export function hero(c: CanvasRenderingContext2D) {
  let seed = 19;
  const r = (n: number) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  const box = (x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  const grad = c.createRadialGradient(180, 65, 2, 180, 65, 155);
  grad.addColorStop(0, "#61f7d3");
  grad.addColorStop(0.35, "#1f7581");
  grad.addColorStop(1, "#101930");
  c.fillStyle = grad;
  c.fillRect(0, 0, 360, 132);
  for (let i = 0; i < 130; i++) box(r(360), r(110), 1, 1, "#c6ffff99");
  for (let i = 0; i < 3; i++)
    for (let x = 0; x < 360; x += 8) {
      const y = 93 + i * 14 - r(20) - Math.floor(Math.abs(x - 180) * 0.3);
      box(x, y, 8, 132, ["#235068", "#16344e", "#0c1d34"][i]);
    }
  for (const x of [88, 119, 230, 261]) {
    const y = r(22) + 28;
    box(x, y, 11, 90, "#112538");
    box(x, y, 2, 75, "#3a7180");
    box(x - 2, y, 15, 4, "#163043");
    box(x + 4, y + 7, 2, 12, "#54f3d5");
  }
  for (let x = 0; x < 360; x += 6)
    box(x, 0, 6, r(14) + Math.floor(Math.abs(x - 180) ** 2 / 530), "#081426");
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = "#befff677";
    c.beginPath();
    c.arc(180, 59, 21 + i * 10, 0, 7);
    c.stroke();
  }
  for (let y = -13; y <= 13; y++) {
    const d = Math.floor((13 - Math.abs(y)) * 0.68);
    box(180 - d, 59 + y, d + 1, 1, "#edfff4");
    box(181, 59 + y, d, 1, "#4affcb");
  }
  box(0, 108, 360, 24, "#081426");
  for (let x = 0; x < 360; x += 8) {
    box(x, 107, 8, 2, "#397485");
    box(x, 109, 7, r(12), "#142f42");
  }
  sprite(c, 133, 80, colors[0], 3);
  sprite(c, 203, 80, colors[1], 3);
}
