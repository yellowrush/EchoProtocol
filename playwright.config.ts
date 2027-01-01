import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.pw.ts",
  globalSetup: "./e2e/setup.ts",
  use: {
    baseURL: "http://127.0.0.1:3198",
    channel: process.env.BROWSER_CHANNEL,
  },
});
