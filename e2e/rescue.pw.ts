import { test, expect } from "@playwright/test";
test("shared cabinet search, pit, immobility and partner rescue", async ({
  browser,
}) => {
  const a = await browser.newPage(),
    b = await browser.newPage({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
  const errors: string[] = [];
  for (const page of [a, b]) {
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.fill("input", "HELP");
    await page.click("#join");
    await expect(page.locator("#status")).toContainText("HELP");
  }
  await a.click("#start");
  await expect(b.locator("#role")).toContainText("声纳");
  // Seed 2017 puts a stocked cabinet at (1,4) and a pit at (3,4).
  for (const k of "dsss") {
    await Promise.all([a, b].map((page) => page.keyboard.press(k)));
    await a.waitForTimeout(200);
  }
  await expect(a.locator(".primary")).toContainText("搜索");
  await a.keyboard.press("e");
  await expect(b.locator("#ward")).toContainText("急救包 ×1");
  await a.keyboard.press("d");
  await expect(a.locator("#task")).toContainText("陷入");
  await expect(b.locator("#team")).toContainText("P1 (3,4) ♥3");
  await expect(b.locator(".primary")).toContainText("拉起 P1");
  await a.waitForTimeout(240);
  await a.keyboard.press("a");
  await a.waitForTimeout(220);
  await expect(a.locator("#team")).toContainText("P1 (3,4)");
  if (process.env.PREVIEW) await b.screenshot({ path: "../work/rescue.png" });
  await b.locator(".primary").tap();
  await expect(a.locator("#task")).not.toContainText("陷入");
  await expect(a.locator("#sense")).toContainText("救援保护");
  for (const k of "aw") {
    await a.keyboard.press(k);
    await a.waitForTimeout(200);
  }
  await expect(a.locator("#team")).toContainText("P1 (2,3)");
  expect(errors).toEqual([]);
  await a.close();
  await b.close();
});
