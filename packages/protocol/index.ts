export const dirs = { left: -1, right: 1, up: -23, down: 23 };
export const signals = ["echo", "warn", "mark"];
export const commands = [
  ...Object.keys(dirs),
  ...signals,
  "skill",
  "door",
  "use",
  "start",
];
export type Packet = {
  room: string;
  id: number;
  count: number;
  seconds: number;
  error?: string;
  game?: import("../game-core/game.ts").View;
};
