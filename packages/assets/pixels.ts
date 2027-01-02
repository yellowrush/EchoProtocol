export const colors = ["#53f7d1", "#ffbe66", "#b6a1ff", "#ff94be"];
type Context = CanvasRenderingContext2D;
const outline = "#091322",
  white = "#fff9e7",
  shell = "#d3d9d8",
  steel = "#8693a2",
  joint = "#404961";
function brush(c: Context) {
  return (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
}
// Each pose is rasterized once on a 20 x 24 pixel grid.
const poses = new Map<string, HTMLCanvasElement>();
export function sprite(
  c: Context,
  x: number,
  y: number,
  id: number,
  size = 1,
  facing = 1,
  stride = 0,
) {
  const key = [id, Math.abs(facing) === 1 ? 1 : facing, stride].join("/");
  let pose = poses.get(key);
  if (!pose) {
    pose = document.createElement("canvas");
    pose.width = 20;
    pose.height = 24;
    suit(
      pose.getContext("2d")!,
      id,
      Math.abs(facing) === 1,
      facing < -1,
      stride,
    );
    poses.set(key, pose);
  }
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.imageSmoothingEnabled = false;
  if (facing === -1) {
    c.translate(20 * size, 0);
    c.scale(-1, 1);
  }
  c.drawImage(pose, 0, 0, 20 * size, 24 * size);
  c.restore();
}
function suit(
  c: Context,
  id: number,
  side: boolean,
  back: boolean,
  stride: number,
) {
  const r = brush(c),
    accent = colors[id],
    shade = ["#217e78", "#b5662b", "#6553ac", "#ac4877"][id];
  // boots, knee guards and articulated gauntlets
  for (const n of [0, 1]) {
    const lift = stride === (n ? 1 : -1) ? 2 : 0;
    const x = 4 + n * 7 + (side && stride ? (lift ? -1 : 1) : 0);
    r(x, 17, 6, 7 - lift, outline);
    r(x + 1, 18, 4, 4 - lift, shell);
    r(x + 1, 18, 1, 3 - lift, steel);
    r(x + 1, 21 - lift, 4, 2, joint);
    r(x + 2, 21 - lift, 3, 1, steel);
    const arm = 1 + n * 14,
      y = 12 + (lift ? 1 : 0);
    r(arm, y, 4, 7, outline);
    r(arm + 1, y + 1, 2, 3, shell);
    r(arm + 1, y + 1, 2, 2, accent);
    r(arm + 1, y + 5, 2, 1, steel);
  }
  r(4, 10, 12, 9, outline);
  r(5, 12, 10, 6, steel);
  r(6, 12, 9, 5, shell);
  r(8, 12, 6, 4, white);
  r(5, 13, 10, 1, shade);
  r(8, 13, 6, 2, accent);
  r(5, 17, 10, 1, joint);
  r(9, 17, 3, 1, accent);
  if (back || side) {
    const x = back ? 5 : 2,
      w = back ? 10 : 5;
    r(x, 11, w, 7, outline);
    r(x + 1, 12, w - 2, 5, joint);
    r(x + 1, 13, w - 2, 2, accent);
    r(x + 1, 16, w - 2, 1, steel);
  }
  // stepped ceramic helmet and tinted glass
  for (const [y, w, h] of [
    [0, 10, 13],
    [1, 14, 11],
    [3, 16, 8],
  ])
    r(10 - w / 2, y, w, h, outline);
  r(5, 1, 10, 11, shell);
  r(4, 2, 12, 9, white);
  r(3, 4, 14, 6, shell);
  r(4, 3, 3, 7, white);
  r(5, 10, 10, 2, steel);
  r(7, 1, 6, 2, accent);
  r(8, 1, 3, 1, white);
  if (!back) {
    const x = side ? 6 : 4;
    r(x + 2, 3, 8, 8, outline);
    r(x, 4, 12, 6, outline);
    r(x + 1, 5, 10, 4, "#1b273e");
    r(x + 3, 4, 6, 2, "#334560");
    r(x + 4, 5, 3, 1, "#293850");
    r(x + 5, 6, 4, 1, "#293850");
    r(x + 7, 7, 3, 1, "#293850");
    r(x + 7, 4, 2, 1, white);
    r(x + 9, 5, 1, 2, "#80a9c4");
    r(x + 2, 9, 8, 1, shade);
    r(x + 5, 9, 4, 1, accent);
  } else {
    r(5, 5, 10, 4, steel);
    r(6, 6, 8, 2, joint);
    r(7, 6, 6, 1, accent);
  }
  // optics / headphones / reinforced hard hat / twin aerials
  if (id === 0) {
    r(2, 5, 3, 4, outline);
    r(2, 6, 3, 2, accent);
    if (!back) {
      r(side ? 7 : 5, 6, 6, 1, accent);
      r(side ? 8 : 6, 6, 2, 1, white);
    }
  }
  if (id === 1) {
    for (const x of side ? [1] : [1, 16]) {
      r(x, 4, 3, 6, outline);
      r(x, 5, 3, 4, shade);
      r(x + 1, 5, 2, 3, accent);
    }
    r(2, 1, 1, 4, steel);
    r(1, 1, 2, 2, accent);
  }
  if (id === 2) {
    r(2, 3, 16, 2, outline);
    r(2, 3, 16, 1, accent);
    r(5, 1, 10, 2, accent);
    r(9, 1, 2, 2, white);
    r(15, 15, 4, 3, shade);
  }
  if (id === 3) {
    for (const x of [2, 16]) {
      r(x, 0, 2, 6, shade);
      r(x, 0, 2, 3, accent);
      r(x, 0, 1, 1, white);
    }
    r(4, 11, 12, 2, accent);
    r(3, 12, 3, 4, shade);
    r(3, 12, 2, 3, accent);
  }
}
export function watcher(
  c: Context,
  x: number,
  y: number,
  level: number,
  dir: number,
  blind: boolean,
  step: number,
) {
  const r = brush(c),
    variant = Math.floor((level - 1) / 2),
    red = blind ? "#8295ab" : "#ff494c",
    dark = blind ? "#405165" : "#812238";
  c.save();
  c.translate(Math.round(x), Math.round(y));
  // IV rig, surgical lamp, containment specimen
  for (const i of [0, 1]) {
    c.save();
    if (i) {
      c.translate(24, 0);
      c.scale(-1, 1);
    }
    const sway = i ? step : -step;
    r(6, 15, 4, 5, dark);
    r(4 + sway, 18, 4, 3, outline);
    r(3 + sway, 20, 3, 2, red);
    if (variant === 0) {
      r(2, 1, 2, 17, joint);
      r(2, 2, 1, 13, shell);
      r(1, 1, 7, 1, steel);
      r(5, 2, 3, 5, shell);
      r(5, 5, 3, 2, red);
      r(2, 15, 5, 2, steel);
    } else if (variant === 1) {
      r(4, 1, 2, 8, steel);
      r(2, 2, 5, 3, shell);
      r(0, 9, 4, 5, steel);
      r(1, 10, 2, 3, white);
      r(5, 4, 5, 15, shell);
      r(8, 2, 5, 19, steel);
    } else {
      r(1, 1 + sway, 2, 7, red);
      r(2, 5 + sway, 4, 5, dark);
      r(0, 14, 5, 3, red);
      r(0, 16, 2, 4 + sway, dark);
      r(7, 1, 2, 6, red);
      r(5, 3, 3, 6, dark);
    }
    c.restore();
  }
  r(7, 5, 10, 14, outline);
  r(3, 8, 18, 8, outline);
  r(5, 6, 14, 11, dark);
  r(3, 9, 18, 5, red);
  r(6, 7, 12, 9, red);
  r(6, 9, 12, 5, outline);
  r(8, 8, 8, 7, outline);
  if (blind) r(5, 11, 14, 2, shell);
  else {
    const dx = Math.abs(dir) === 1 ? dir * 4 : 0,
      dy = Math.abs(dir) > 1 ? Math.sign(dir) * 2 : 0;
    r(9 + dx, 8 + dy, 6, 7, "#ff9a44");
    r(10 + dx, 8 + dy, 4, 6, "#ffed99");
    r(11 + dx, 9 + dy, 2, 4, outline);
    r(10 + dx, 9 + dy, 2, 2, "#fff");
  }
  c.restore();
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
  for (let i = 0; i < 4; i++)
    sprite(c, [76, 123, 197, 244][i], 61, i, 2, i < 2 ? 1 : -1);
}
