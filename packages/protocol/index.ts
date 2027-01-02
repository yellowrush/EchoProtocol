export const width = 37,
  height = 25,
  mid = Math.floor(height / 2);
export const dirs = { left: -1, right: 1, up: -width, down: width };
export const signals = ["echo", "warn", "mark"];
export const commands = [
  ...Object.keys(dirs),
  ...Object.keys(dirs).map((d) => "quiet-" + d),
  ...signals,
  "skill",

  "use",
  "start",
];
export type Packet = {
  room: string;
  id: number;
  count: number;
  seconds: number;
  result?: { phase: "won" | "lost"; reason: string };
  error?: string;
  game?: import("../game-core/game.ts").View;
};
