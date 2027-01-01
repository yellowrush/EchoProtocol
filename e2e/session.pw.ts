import { test, expect } from "@playwright/test";
test("two isolated clients", async ({ browser }) => {
  const a = await browser.newPage(),
    b = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
  for (const page of [a, b]) {
    await page.goto("/");
    await page.fill("input", "AB12");
    await page.click("#join");
    await expect(page.locator("#status")).toContainText("AB12");
  }
  await a.click("#start");
  await expect(a.locator("#role")).toContainText("光谱");
  await expect(b.locator("#role")).toContainText("声纳");
  await b.locator("[data-key=warn]").tap();
  await expect(a.locator("#signal")).toContainText("警告");
  await a.keyboard.press("d");
  await a.waitForTimeout(200);
  await a.keyboard.press("s");
  await expect(b.locator("#team")).not.toContainText("P1 (1,1)");
  await b.close();
  await expect(a.locator("#status")).toContainText("连接中断");
});
