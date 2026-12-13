// End-to-end tests in a real browser (Playwright). Run: npm run build && npm run test:e2e
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "docs");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const p = req.url.split("?")[0];
      const file = path.join(ROOT, p === "/" ? "index.html" : p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
      res.end(fs.readFileSync(file));
    });
    server.listen(0, () => resolve(server));
  });
}

const results = [];
async function t(name, fn) {
  try { await fn(); results.push([true, name]); console.log("  ok   " + name); }
  catch (e) { results.push([false, name]); console.log("  FAIL " + name + "\n       " + (e && e.message || e).split("\n")[0]); }
}

(async () => {
  const server = await serve();
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  const problems = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(String(e)));

  await page.goto(url);
  const projects = page.getByRole("region", { name: "Project updates" });
  const shop = page.getByRole("region", { name: "Shop orders" });
  const unreadOf = (c) => c.getByRole("region", { name: /^Unread/ });
  const readOf = (c) => c.getByRole("region", { name: /^Read/ });

  await t("groups unread and read with counts", async () => {
    assert.equal(await unreadOf(projects).getByRole("listitem").count(), 3);
    assert.equal(await readOf(projects).getByRole("listitem").count(), 3);
    assert.match(await projects.locator(".nc__summary").innerText(), /3 unread of 6/);
  });

  await t("mark as read moves item to Read group and fires callback", async () => {
    await projects.getByRole("button", { name: /Mark as read: Sprint review/ }).click();
    assert.equal(await unreadOf(projects).getByRole("listitem").count(), 2);
    assert.equal(await readOf(projects).getByRole("listitem").count(), 4);
    assert.match(await page.getByTestId("event-log").innerText(), /Sprint review.*read/);
  });

  await t("focus follows the item to its new group", async () => {
    const focusedLabel = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"));
    assert.match(focusedLabel, /Mark as unread: Sprint review/);
  });

  await t("mark as unread moves it back", async () => {
    await projects.getByRole("button", { name: /Mark as unread: Sprint review/ }).click();
    assert.equal(await unreadOf(projects).getByRole("listitem").count(), 3);
  });

  await t("second dataset is independent of the first", async () => {
    assert.equal(await unreadOf(shop).getByRole("listitem").count(), 2);
    assert.equal(await readOf(shop).getByRole("listitem").count(), 1);
  });

  await t("keyboard only: Tab to a button, Enter marks read, focus stays on that item", async () => {
    await page.reload();
    const sec = page.getByRole("region", { name: "Shop orders" });
    await sec.getByRole("button", { name: "Mark all as read" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    assert.equal(await unreadOf(sec).getByRole("listitem").count(), 1);
    const label = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
    assert.match(label, /^Mark as unread: Order #1042/);
    await page.keyboard.press("Space"); // same button again: toggles it back
    assert.equal(await unreadOf(sec).getByRole("listitem").count(), 2);
  });

  await t("mark all read: button disables, heading gets focus, callback fires", async () => {
    await page.reload();
    const sec = page.getByRole("region", { name: "Project updates" });
    await sec.getByRole("button", { name: "Mark all as read" }).click();
    assert.equal(await unreadOf(sec).getByRole("listitem").count(), 0);
    assert.ok(await sec.getByRole("button", { name: "Mark all as read" }).isDisabled());
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "H2");
    assert.match(await page.getByTestId("event-log").innerText(), /onMarkAllRead: 3 items/);
  });

  await t("read group collapses with aria-expanded", async () => {
    const sec = page.getByRole("region", { name: "Shop orders" });
    const toggle = sec.getByRole("button", { name: /^Read/ });
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.equal(await sec.getByRole("listitem").filter({ hasText: "Your review" }).isVisible(), false);
    await toggle.click();
  });

  const pg = page.getByRole("region", { name: "Playground" });
  const chip = (n) => page.getByRole("button", { name: n });

  await t("loading state shows skeleton then data", async () => {
    await page.reload();
    assert.equal(await pg.getAttribute("aria-busy"), "true");
    assert.ok(await pg.getByText("Loading notifications…").count());
    await pg.getByRole("button", { name: "Mark all as read" }).waitFor({ timeout: 5000 });
    assert.equal(await pg.getAttribute("aria-busy"), "false");
  });

  await t("empty state", async () => {
    await chip("Empty").click();
    await pg.getByText("No notifications yet").waitFor();
  });

  await t("error state, then Try again succeeds", async () => {
    await chip("Error, then retry").click();
    const alert = pg.getByRole("alert");
    await alert.waitFor();
    assert.match(await alert.innerText(), /mock failure/);
    await alert.getByRole("button", { name: "Try again" }).click();
    await pg.getByRole("button", { name: "Mark all as read" }).waitFor();
    assert.equal(await pg.getByRole("alert").count(), 0);
  });

  await t("invalid data: bad entries skipped, valid ones shown, note displayed", async () => {
    await chip("Invalid data").click();
    await pg.getByText(/invalid notifications were skipped/).waitFor();
    assert.match(await pg.getByText(/skipped/).innerText(), /^7 invalid/);
    assert.equal(await pg.getByRole("listitem").count(), 2);
  });

  await t("all-read state shows the friendly empty message in Unread", async () => {
    await chip("All read").click();
    await pg.getByText("No unread notifications. Nice.").waitFor();
    assert.ok(await pg.getByRole("button", { name: "Mark all as read" }).isDisabled());
  });

  await t("every button has an accessible name", async () => {
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll("button")].filter((b) => !(b.getAttribute("aria-label") || b.textContent || "").trim()).length);
    assert.equal(unnamed, 0);
  });

  await t("mobile 360px: no horizontal scroll", async () => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.reload();
    await page.getByRole("region", { name: "Project updates" }).waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, "overflow px: " + overflow);
  });

  await t("no console errors or warnings during the whole run", async () => {
    assert.deepEqual(problems, []);
  });

  await browser.close();
  server.close();
  const failed = results.filter((r) => !r[0]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})();
