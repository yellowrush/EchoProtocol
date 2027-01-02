import { test, expect } from "@playwright/test";
test("walk into the washroom and return to emergency through its door", async ({
  browser,
}) => {
  const a = await browser.newPage(),
    b = await browser.newPage();
  for (const page of [a, b]) {
    await page.goto("/");
    await page.fill("input", "BATH");
    await page.click("#join");
    await expect(page.locator("#status")).toContainText("BATH");
  }
  await a.click("#start");
  await expect(a.locator("#ward")).toContainText("急诊区");
  for (const k of "dssssddddd") {
    await a.keyboard.press(k);
    await a.waitForTimeout(205);
  }
  await expect(a.locator(".primary")).toContainText("开门");
  await a.keyboard.press("e");
  await expect(a.locator(".primary")).toContainText("关门");
  for (const k of "ww") {
    await a.keyboard.press(k);
    await a.waitForTimeout(230);
  }
  await expect(a.locator("#ward")).toContainText("卫生间");
  await expect(a.locator("#team")).toContainText("P1 (7,3)");
  if (process.env.PREVIEW) await a.screenshot({ path: "../work/washroom.png" });
  for (const k of "ss") {
    await a.keyboard.press(k);
    await a.waitForTimeout(230);
  }
  await expect(a.locator("#ward")).toContainText("急诊区");
  await a.close();
  await b.close();
});
