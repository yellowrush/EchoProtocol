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
  for (const k of "dssssssss") await walk(k);
  while (x < 6 && !(await a.locator(".primary").innerText()).includes("开门"))
    await walk("d");
  await expect(a.locator(".primary")).toContainText("开门");
  if (process.env.PREVIEW) await b.screenshot({ path: "../work/closed.png" });
  await b.keyboard.press("q");
  await expect(b.locator("[data-key=echo]")).toBeDisabled();
  await b.keyboard.press("e");
  await expect(b.locator("#signal")).toContainText("开门声");
  await expect(b.locator(".primary")).toContainText("关门");
  await expect(a.locator(".primary")).toContainText("关门");
  await a.waitForTimeout(355);
  if (process.env.PREVIEW) await b.screenshot({ path: "../work/gold.png" });
  await a.waitForTimeout(750);
  if (process.env.PREVIEW) await b.screenshot({ path: "../work/open.png" });
  await b.locator(".primary").tap();
  await expect(a.locator("#signal")).toContainText("关门声");
  await expect(a.locator(".primary")).toContainText("开门");
  await expect(b.locator(".primary")).toBeEnabled();
  await b.keyboard.press("e");
  await expect(a.locator(".primary")).toContainText("关门");
  await b.keyboard.press("s");
  await expect(a.locator("#team")).toContainText("P2 (" + x + ",10)");
  await b.waitForTimeout(200);
  for (const k of "wddd") {
    await b.keyboard.press(k);
    await b.waitForTimeout(220);
  }
  await expect(b.locator("#sense")).toContainText("窗边观察");
  if (process.env.PREVIEW) await b.screenshot({ path: "../work/window.png" });
  await b.keyboard.press("w");
  await expect(b.locator("#sense")).not.toContainText("窗边观察");
  expect(errors).toEqual([]);
  await a.close();
  await b.close();
});
