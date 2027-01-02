import { spawn } from "node:child_process";
export default async function setup() {
  const child = spawn(process.execPath, ["apps/server/index.ts"], {
    env: {
      ...process.env,
      PORT: "3198",
      NODE_ENV: "test",
      ECHO_TEST_SEED: "2017",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", () => reject(Error("server unavailable")));
    child.stdout.once("data", () => resolve());
  });
  return async () => {
    child.kill();
  };
}
