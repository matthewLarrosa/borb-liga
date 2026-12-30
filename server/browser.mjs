import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "./app.mjs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(await readFile("db/001.sql", "utf8"));
const env = { OWNER_EMAIL: "owner@example.org", ORIGIN: "http://127.0.0.1" };
import { createServer } from "node:http";
const server = createServer().listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const origin = env.ORIGIN + ":" + server.address().port;
env.ORIGIN = origin;
const app = createApp(db, env, {
  url: (state) => "/auth/callback?code=test&state=" + state,
  verify: async () => ({
    email_verified: true,
    email: env.OWNER_EMAIL,
    sub: "fixture",
  }),
});
server.on("request", app);
const browser = await chromium.launch(
  process.env.CHROME ? { channel: "chrome" } : {},
);
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 850 } });
  page.setDefaultTimeout(4500);
  page.on("pageerror", console.error);
  page.on("dialog", async (d) => {
    console.log(d.message());
    await d.dismiss();
  });

  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(origin + "/league");
  const signIn = page.getByRole("link", { name: "Sign in with Google" });
  await signIn.waitFor();
  assert.equal(await signIn.getAttribute("href"), "/auth/google");
  assert.equal(
    await page.getByRole("link", { name: "Enter demo" }).getAttribute("href"),
    "/demo",
  );
  assert.equal(await page.getByText("Error: Please sign in.").count(), 0);
  await signIn.click();
  for (const name of ["Reed", "Moss"]) {
    await click("League");
    await page.getByPlaceholder("Player name").fill(name);
    await Promise.all([page.waitForEvent("load"), click("Add player")]);
  }
  await click("Home");
  await click("Shuffle");
  await click("⇄ Deal teams");
  await page.reload();
  await click("Use teams");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().setOffline(true);
  await page.locator('[data-cmd^="inc"]').first().click();
  await page.getByText(/Offline\. Reconnect/).waitFor();
  const failedSave = new Promise((resolve) => page.once("dialog", resolve));
  await click("Save game");
  assert.match((await failedSave).message(), /^Not saved/);
  await page.waitForFunction(
    () => !document.querySelector('button:disabled[data-cmd="save"]'),
  );
  await page.context().setOffline(false);
  await page.reload();
  await page.locator(".score").waitFor();
  assert.equal(await page.locator(".score").textContent(), "1 : 0");
  await click("Save game");
  await page.getByText("Game report").waitFor();
  await page.reload();
  await click("Games");
  await page.locator(".list").first().click();
  assert.equal(await page.locator(".score").textContent(), "1 : 0");
  await click("Edit stats");
  await page.locator('[data-cmd^="inc"]').first().click();
  await click("Save game");
  await page.getByText("Game report").waitFor();
  await page.reload();
  await click("Home");
  await page.evaluate(() => document.fonts.ready);
  console.log(
    await page.evaluate(() => [
      getComputedStyle(document.querySelector("h1")).fontFamily,
      getComputedStyle(document.body).fontFamily,
      getComputedStyle(document.querySelector("button")).borderRadius,
      document.fonts.check('700 24px "system-ui"'),
      document.fonts.check('400 16px "Work Sans Variable"'),
    ]),
  );
  await click("Games");
  assert.equal(await page.locator(".list").count(), 1);
  assert.ok((await page.locator(".list").innerText()).includes("2 : 0"));
  await click("Sign out");
  await page.getByText("Sign in with Google").waitFor();
  const cached = await page.evaluate(async () => {
    const paths = [];
    for (const key of await caches.keys()) {
      const cache = await caches.open(key);
      for (const req of await cache.keys())
        paths.push(new URL(req.url).pathname);
    }
    return paths.sort();
  });
  assert.deepEqual(cached, [
    "/demo",
    "/demo.webmanifest",
    "/icon-180.png",
    "/icon-192.png",
    "/icon-512.png",
    "/manifest.webmanifest",
  ]);
  await page.context().setOffline(true);
  await page.goto(origin + "/demo");
  await click("Games");
  await page.locator(".list").first().waitFor();
  await page.context().setOffline(false);
  console.log("private browser flow and offline demo passed");
} finally {
  await browser.close();
  server.close();
  await db.close();
}
