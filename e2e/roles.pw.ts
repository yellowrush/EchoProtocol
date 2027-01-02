import { test, expect } from "@playwright/test";
test("four distinct perspectives and ability feedback", async ({ browser }) => {
  const pages = await Promise.all(
    Array.from({ length: 4 }, () =>
      browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      }),
    ),
  );
  const names = ["光谱", "声纳", "工程师", "灵媒"];
  const errors: string[] = [];
  for (const [i, page] of pages.entries()) {
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.fill("input", "EYES");
    await page.click("#join");
    await expect(page.locator("#hint")).toContainText(names[i]);
  }
  await pages[0].click("#start");
  for (const [i, page] of pages.entries()) {
    await expect(page.locator("#role")).toContainText(names[i]);
    await expect(page.locator("#sense")).not.toBeEmpty();
    if (process.env.PREVIEW)
      await page.screenshot({ path: "../work/role" + i + ".png" });
  }
  const engineer = pages[2];
  for (const k of "dssssssss") {
    await engineer.keyboard.press(k);
    await engineer.waitForTimeout(190);
  }
  await expect(engineer.locator("#ability")).toHaveText("加固门");
  await engineer.keyboard.press("Space");
  await expect(engineer.locator("#ability")).toBeDisabled();
  await expect(engineer.locator(".primary")).toContainText("开门");
  if (process.env.PREVIEW)
    await engineer.screenshot({ path: "../work/brace11.png" });

  await pages[3].locator("#ability").tap();
  await expect(pages[0].locator("#sense")).toContainText("巡目闭眼");
  expect(errors).toEqual([]);
  await Promise.all(pages.map((p) => p.close()));
});
