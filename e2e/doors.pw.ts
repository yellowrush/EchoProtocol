import { test, expect } from "@playwright/test";
test("players on two devices share a door and hear both changes", async ({
  browser,
}) => {
  const a = await browser.newPage(),
    b = await browser.newPage({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
  const errors: string[] = [];
  for (const p of [a, b]) {
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("/");
    await p.fill("input", "DOOR");
    await p.click("#join");
    await expect(p.locator("#status")).toContainText("DOOR");
  }
  await a.click("#start");
  await expect(b.locator("#role")).toContainText("声纳");
  let x = 1,
    y = 1;
  async function walk(k: string) {
    if (k === "d") x++;
    else y++;
    await Promise.all([a, b].map((p) => p.keyboard.press(k)));
    await expect(a.locator("#team")).toContainText("P2 (" + x + "," + y + ")");
    await expect(b.locator("#team")).toContainText("P1 (" + x + "," + y + ")");
    await a.waitForTimeout(170);
  }
  for (const k of "dssss") await walk(k);
  while (x < 6 && !(await a.locator("#door").isVisible())) await walk("d");
  await expect(a.locator("#door")).toContainText("开门");
  if (process.env.PREVIEW) await b.screenshot({ path: "../work/closed.png" });
  await b.keyboard.press("q");
  await expect(b.locator("[data-key=echo]")).toBeDisabled();
  await b.keyboard.press("g");
  await expect(b.locator("#signal")).toContainText("开门声");
  await expect(b.locator("#door")).toContainText("关门");
  await expect(a.locator("#door")).toContainText("关门");
  await a.waitForTimeout(1100);
  if (process.env.PREVIEW) await b.screenshot({ path: "../work/open.png" });
  await b.locator("#door").tap();
  await expect(a.locator("#signal")).toContainText("关门声");
  await expect(a.locator("#door")).toContainText("开门");
  await expect(b.locator("#door")).toBeEnabled();
  const rect = await b.locator("#map").boundingBox();
  await b.touchscreen.tap(
    rect!.x + ((x + 0.5) * rect!.width) / 13,
    rect!.y + (6.5 * rect!.height) / 10,
  );
  await expect(a.locator("#door")).toContainText("关门");
  await b.keyboard.press("s");
  await expect(a.locator("#team")).toContainText("P2 (" + x + ",6)");
  expect(errors).toEqual([]);
  await a.close();
  await b.close();
});
