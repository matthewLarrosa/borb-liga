import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  process.env.CHROME ? { channel: "chrome" } : {},
);
try {
  for (const width of [375, 412, 1100]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(new URL("./dist/index.html", import.meta.url).href);
    const tap = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const fits = async () =>
      assert.ok(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
    await fits();
    await page.getByRole("button", { name: /mode$/i }).click();
    assert.ok(await page.locator("html").getAttribute("data-mode"));
    await page.getByRole("button", { name: /mode$/i }).click();
    await page.locator(".brand").evaluate((i) => i.decode());
    await tap("Stats");
    await fits();
    assert.equal(await page.locator(".chart").count(), 2);
    await tap("Assists");
    await page.locator("#window").selectOption("5");
    await page.locator("#overlay").selectOption("1");
    await page.locator(".plot input").first().fill("0");
    assert.equal(await page.locator(".readout:visible").count(), 2);
    await tap("Chemistry");
    await page.locator(".matrix button").first().click();
    await page.locator(".dna").waitFor();
    await tap("Player");
    await tap("Previous");
    await tap("League map");
    await page.locator("#axes").selectOption("3");
    await page.locator(".mapplot button").first().waitFor();
    await tap("Records");
    await page.locator(".book summary").first().click();
    await tap("Matchday");
    const recap = page.waitForEvent("download");
    await tap("Save recap PNG");
    assert.match((await recap).suggestedFilename(), /^Matchday-.*png$/);
    await fits();
    await tap("Compare");
    await tap("Rivals");
    await fits();
    await page.locator("#peer").selectOption("2");
    await tap("Overall");
    await tap("Together");
    await tap("Groups");
    await page.locator('[data-cmd^="group"]').first().click();
    await page.getByText("Included games").waitFor();
    await fits();
    await tap("Archive");
    await page.locator('canvas[data-year="2026"][data-ready]').waitFor();
    await fits();
    await page.locator('[data-cmd="year 2026"]').click();
    await page.getByText("Player cards", { exact: true }).waitFor();
    await tap("Shuffle");
    await page.locator(".chip").first().click();
    await tap("Balance by OVR");
    assert.equal(await page.locator(".chip").count(), 7);
    await tap("Change players");
    await tap("⇄ Deal teams");
    assert.equal(await page.locator(".chip").count(), 7);
    await fits();
    await tap("Use teams");
    await page.locator('[data-cmd^="inc"]').first().click();
    await fits();
    await tap("Save game");
    await page.getByText("Man of the match").waitFor();
    await tap("Edit stats");
    await page.locator('[data-cmd^="inc"]').first().click();
    await tap("Save game");
    assert.equal(await page.locator(".score").textContent(), "2 : 0");
    await tap("Cards");
    await fits();
    const canvas = page.locator("canvas");
    const image = await canvas.screenshot();
    await page.locator("#photo").setInputFiles({
      name: "fixture.png",
      mimeType: "image/png",
      buffer: image,
    });
    const live = page.locator("dialog canvas[data-ready=yes]");
    const snapshot = () => live.evaluate((c) => c.toDataURL());
    let before = await snapshot();
    for (const [label, value] of [
      ["Zoom", "145"],
      ["Horizontal", "70"],
      ["Vertical", "60"],
    ]) {
      await page.getByLabel(label).fill(value);
      const after = await snapshot();
      assert.ok(before !== after, label);
      before = after;
    }
    await page.getByLabel("Circular fade").uncheck();
    assert.ok(before !== (await snapshot()));
    await fits();
    await tap("Use photo");
    await page.getByText("Remove", { exact: true }).waitFor();
    const download = page.waitForEvent("download");
    await tap("Save PNG");
    assert.ok((await download).suggestedFilename().endsWith(".png"));
    await page.locator("#season").selectOption("2025");
    await tap("Games");
    assert.equal(await page.locator(".list").count(), 3);
    assert.deepEqual(errors, []);
    console.log("passed viewport", width);
    await page.close();
  }
} finally {
  await browser.close();
}
