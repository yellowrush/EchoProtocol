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
  await expect(a.locator("#ward")).toContainText("急诊区");
  await b.locator("#zoom").tap();
  await expect(b.locator("#zoom")).toHaveText("近景");
  await b.locator("#zoom").tap();
  await b.locator("[data-key=warn]").tap();
  await expect(a.locator("#signal")).toContainText("警告");
  await expect(b.locator("[data-key=mark]")).toBeDisabled();
  await a.locator("#map").click({ position: { x: 300, y: 210 } });
  await expect(a.locator("#signal")).toContainText("只能标记");
  if (process.env.PREVIEW) await a.screenshot({ path: "../work/fog.png" });
  await a.keyboard.press("q");
  await expect(a.locator("[data-key=echo]")).toBeDisabled();
  await expect(b.locator("#sense")).toContainText("光锚");
  await b.keyboard.press("q");
  await expect(b.locator("#sense")).toContainText("回声探路");
  await expect(b.locator("#signal")).toContainText("回声");
  if (process.env.PREVIEW) await a.screenshot({ path: "../work/echo.png" });
  await a.keyboard.press("d");
  await a.waitForTimeout(200);
  await a.keyboard.press("s");
  await expect(b.locator("#team")).not.toContainText("P1 (1,1)");
  await a.waitForTimeout(200);
  await a.keyboard.press("d");
  await a.waitForTimeout(200);
  await a.keyboard.press("s");
  await expect(a.locator("#team")).toContainText("P1 (3,3)");
  if (process.env.PREVIEW)
    await a.locator("#map").screenshot({ path: "../work/ward.png" });
  await b.close();
  await expect(a.locator("#status")).toContainText("连接中断");
});
