import { dirs } from "../protocol/index.ts";
const W = dirs.down;
export function distance(a: number, b: number) {
  return Math.hypot((a % W) - (b % W), Math.floor(a / W) - Math.floor(b / W));
}
// Traverse every cell touched by the ray, blocking diagonal corner peeks.
export function visible(
  map: number[],
  from: number,
  to: number,
  radius: number,
) {
  if (to < 0 || to >= map.length || distance(from, to) > radius) return false;
  const dx = (to % W) - (from % W),
    dy = Math.floor(to / W) - Math.floor(from / W);
  const sx = Math.sign(dx),
    sy = Math.sign(dy) * W;
  let p = from,
    x = 1,
    y = 1;
  while (p !== to) {
    const diff = x * Math.abs(dy) - y * Math.abs(dx);
    if (!diff && (!map[p + sx] || !map[p + sy])) return false;
    if (diff <= 0) {
      p += sx;
      x += 2;
    }
    if (diff >= 0) {
      p += sy;
      y += 2;
    }
    if (p !== to && !map[p]) return false;
  }
  return true;
}
// Each reachable tile points back towards the sound source.
export function flood(
  map: number[],
  from: number,
  range: number,
  terminals?: readonly number[],
) {
  const parent = new Map([[from, from]]);
  let front = [from];
  for (let i = 0; i < range && front.length; i++) {
    const next: number[] = [];
    for (const p of front)
      for (const d of Object.values(dirs)) {
        const q = p + d;
        if (!parent.has(q) && (map[q] || terminals?.includes(q))) {
          parent.set(q, p);
          if (map[q]) next.push(q);
        }
      }
    front = next;
  }
  return parent;
}
