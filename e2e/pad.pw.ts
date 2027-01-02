import { test, expect } from "@playwright/test";
test("thumb pad turns without lifting, cancels and fits landscape", async ({
  browser,
}) => {
  const a = await browser.newPage({
      hasTouch: true,
      viewport: { width: 375, height: 667 },
    }),
    b = await browser.newPage();
  for (const p of [a, b]) {
    await p.goto("/");
    await p.fill("input", "PAD1");
    await p.click("#join");
    await expect(p.locator("#status")).toContainText("PAD1");
  }
  await a.click("#start");
  const key = (d: string) => a.locator('[data-key="' + d + '"]');
  await expect(key("right")).toBeVisible();
  await b.keyboard.down("Shift");
  await expect(b.locator("#sneak")).toHaveAttribute("aria-pressed", "true");
  await b.keyboard.up("Shift");
  await expect(b.locator("#sneak")).toHaveAttribute("aria-pressed", "false");
  await a.locator("#sneak").tap();
  await expect(a.locator("#sneak")).toHaveAttribute("aria-pressed", "true");
  const point = async (d: string) => {
    const r = (await key(d).boundingBox())!;
    return {
      x: Math.round(r.x + r.width / 2),
      y: Math.round(r.y + r.height / 2),
    };
  };
  const touch = await a.context().newCDPSession(a);
  const right = await point("right"),
    down = await point("down"),
    echo = await point("echo");
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [right],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [down],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [down, echo],
  });
  await expect(a.locator("#team")).toContainText(/P1 \(2,[2-9]\)/, {
    timeout: 1600,
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  await expect(key("echo")).toBeDisabled();
  await a.waitForTimeout(150);
  const pos = await a.locator("#team").innerText();
  await a.waitForTimeout(370);
  expect(await a.locator("#team").innerText()).toBe(pos);
  for (const [width, height] of [
    [375, 667],
    [320, 568],
    [844, 390],
    [667, 375],
    [568, 320],
  ]) {
    await a.setViewportSize({ width, height });
    for (const k of [
      "up",
      "down",
      "left",
      "right",
      "echo",
      "use",
      "warn",
      "mark",
    ]) {
      const r = (await key(k).boundingBox())!;
      expect(r.y + r.height).toBeLessThanOrEqual(height);
      expect(r.x + r.width).toBeLessThanOrEqual(width);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
    if (process.env.PREVIEW)
      await a.screenshot({ path: "../work/play" + width + ".png" });
  }
  await a.close();
  await b.close();
});
