import { chromium, webkit } from "@playwright/test";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium && process.env.CHROME ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 667 },
      isMobile: true,
      hasTouch: true,
    });
    page.setDefaultTimeout(5000);
    await page.goto(new URL("./dist/index.html", import.meta.url).href);
    const screen = page.locator(".screen");
    await screen.waitFor();
    const check = async () => {
      await page.waitForFunction(
        () =>
          Math.abs(
            document.querySelector("nav").getBoundingClientRect().bottom -
              visualViewport.height,
          ) < 1,
      );
      assert.ok(
        await page.evaluate(() => {
          const panel = document.querySelector(".screen");
          return (
            !scrollY &&
            !scrollX &&
            panel.scrollWidth <= panel.clientWidth &&
            Math.abs(
              panel.getBoundingClientRect().bottom -
                document.querySelector("nav").getBoundingClientRect().top,
            ) < 1 &&
            visualViewport.scale === 1
          );
        }),
      );
    };
    await check();
    if (engine === chromium) {
      const session = await page.context().newCDPSession(page);
      const touch = (type, points) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: points.map(([x, y], id) => ({ x, y, id })),
        });
      await touch("touchStart", [
        [120, 250],
        [220, 250],
      ]);
      for (let d = 10; d <= 90; d += 10)
        await touch("touchMove", [
          [120 - d, 250],
          [220 + d, 250],
        ]);
      await touch("touchEnd", []);
      await check();
    }
    await page.touchscreen.tap(8, 150);
    await page.touchscreen.tap(8, 150);
    for (const height of [667, 580, 812]) {
      await page.setViewportSize({ width: 375, height });
      assert.ok(
        await screen.evaluate((el) => (el.scrollTop = el.scrollHeight)),
      );
      await check();
      assert.ok(await screen.evaluate((el) => el.scrollTop > 0));
    }
    await page.locator("nav [data-cmd=Games]").tap();
    await page.locator(".list").first().waitFor();
    assert.equal(await screen.evaluate((el) => el.scrollTop), 0);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator("header + nav").waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await screen.waitFor();
    await check();
    console.log(
      engine.name(),
      "mobile navigation, resize and touch checks passed",
    );
  } finally {
    await browser.close();
  }
}
