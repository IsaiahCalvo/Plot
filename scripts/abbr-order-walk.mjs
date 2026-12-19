// Abbreviations order (Isaiah, 2026-10-21): Z to A and back, a drag by the
// grip (held at the list's ends, the list scrolling under it), arrow keys,
// Ctrl+Z. Films each step for scripts/flash-film-diff.py and prints the order.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811)
//   node scripts/abbr-order-walk.mjs [out dir]   (default /tmp/film/abbr-order)
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] ?? "/tmp/film/abbr-order";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);

async function film(name, step, settle = 900) {
  const dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await step();
  await wait(settle);
  await cdp.send("Page.stopScreencast");
  if (!process.env.NO_END_SHOT) await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((data, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(data, "base64")));
  console.log(name, "frames", frames.length);
}

const W = '[data-rail-window-pop="front-abbr"]';
const order = () => page.locator(`${W} [data-abbr-list] > [data-abbr-code]`).evaluateAll((rows) => rows.map((r) => r.dataset.abbrCode).join(" "));
const pressed = () => page.locator(`${W} [data-front-abbr-sort][aria-pressed="true"]`).evaluateAll((b) => b.map((x) => x.textContent).join(""));

await page.goto("http://localhost:8811/index.html?reset");
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(1500);
await page.click('[data-open-sheet="A2"]');
await wait(1200);
await page.click('[data-rail-window="front-abbr"]');
await wait(600);
await page.screenshot({ path: `${out}-open.png` });
console.log("open", await order(), "| pressed", await pressed());

await film("za", () => page.click(`${W} [data-front-abbr-sort="za"]`));
console.log("Z to A", await order(), "| pressed", await pressed());
await film("az", () => page.click(`${W} [data-front-abbr-sort="az"]`));
console.log("A to Z", await order());

// Drag the third row down two rows.
const grip = async (code) => (await page.locator(`${W} [data-abbr-grip="${code}"]`).boundingBox());
const codes = (await order()).split(" ");
const third = codes[2];
const g = await grip(third);
const rowH = (await page.locator(`${W} [data-abbr-code="${codes[3]}"]`).boundingBox()).y - (await page.locator(`${W} [data-abbr-code="${third}"]`).boundingBox()).y;
await film("drag", async () => {
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + (rowH * 2.6 * i) / 20);
    await wait(16);
  }
  await page.mouse.up();
}, 1000);
console.log("dragged", third, "->", await order(), "| pressed", await pressed());
await page.screenshot({ path: `${out}-dragged.png` });

// Clamp: drag the first row far above the list.
const first = (await order()).split(" ")[0];
const f = await grip(first);
await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2);
await page.mouse.down();
for (let i = 1; i <= 10; i++) await page.mouse.move(f.x + f.width / 2, f.y - 30 * i);
const lifted = await page.locator(`${W} [data-abbr-code="${first}"]`).boundingBox();
console.log("held at top: row y", Math.round(lifted.y), "grip was", Math.round(f.y));
await page.mouse.up();
await wait(400);

// Edge scroll: drag the first row to the window's foot and hold it there.
const body = await page.locator(`${W} .rw-body`).boundingBox();
const f2 = await grip((await order()).split(" ")[0]);
await film("edge-scroll", async () => {
  await page.mouse.move(f2.x + f2.width / 2, f2.y + f2.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(f2.x + f2.width / 2, f2.y + ((body.y + body.height - 8) - f2.y) * (i / 15));
  await wait(900);
  console.log("scrolled to", await page.locator(`${W} .rw-body`).evaluate((e) => e.scrollTop));
  await page.mouse.up();
}, 1000);
console.log("after edge drag", await order());

// Arrow keys on a grip, then Ctrl+Z back.
const before = await order();
const second = before.split(" ")[1];
await page.focus(`${W} [data-abbr-grip="${second}"]`);
await film("key-up", () => page.keyboard.press("ArrowUp"));
console.log("ArrowUp", await order(), "| focus", await page.evaluate(() => document.activeElement?.getAttribute("data-abbr-grip")));
await film("undo", () => page.keyboard.press("Control+z"));
console.log("Ctrl+Z", (await order()) === before ? "back" : "NOT back");
console.log("errors", errors);
await browser.close();
