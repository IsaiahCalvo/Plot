// The terminal editor's wire ends, connected the way draw.io connects (mxConstraintHandler): every
// terminal shows as a place to land while an end is dragged; an end let go just off a terminal (inside
// the 4 px tolerance) lands on it; an end let go on no terminal slides back; Esc calls the drag off and
// leaves the editor open. On the built site (npm run site:build):
//   node scripts/visio-terminal-walk.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/visio-terminal-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0, failures = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `te-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) failures += 1; };
const lands = () => page.$$eval("[data-te-land]", (all) => all.map((s) => `${s.dataset.teLand}=${s.value}`).join(" "));
const ends = () => page.$$eval("[data-te-wire]", (all) => all.map((e) => e.dataset.teWire));

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
  await wait(400);
  await page.locator("[data-ty-open]").first().click();
  await wait(600);
  await page.locator("[data-ty-terminals]:not([disabled])").first().click();
  await page.waitForSelector("[data-te-svg]");
  await wait(600);
  const before = await lands();
  const wire = (await ends())[0];
  const terms = await page.$$eval("[data-te-term]", (all) => all.map((e) => { const r = e.getBoundingClientRect(); return { name: e.dataset.teTerm, x: r.x, y: r.y, w: r.width, h: r.height }; }));
  const endBox = await page.locator(`[data-te-wire="${wire}"]`).boundingBox();
  const from = { x: endBox.x + endBox.width / 2, y: endBox.y + endBox.height / 2 };
  const last = terms[terms.length - 1];

  // 1. Mid-drag every terminal shows; just past the last terminal's right edge (3 px) it lights and the end snaps on.
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const near = { x: last.x + last.w + 3, y: last.y + last.h / 2 };
  await page.mouse.move(near.x, near.y, { steps: 10 });
  await wait(100);
  check(await page.locator("[data-te-svg].is-landing").count() === 1, "while an end is dragged every terminal shows as a place to land");
  check(await page.locator(`[data-te-term="${last.name}"].is-over`).count() === 1, `3 px off ${last.name} it lights up`);
  const snapped = await page.$eval(".te-drag-wire", (l) => { const m = l.getScreenCTM(); const p = new DOMPoint(Number(l.getAttribute("x2")), Number(l.getAttribute("y2"))).matrixTransform(m); return { x: p.x, y: p.y }; });
  check(Math.abs(snapped.x - (last.x + last.w / 2)) < 1.5, `and the end sits on it, not on the pointer (${snapped.x.toFixed(1)} vs ${(last.x + last.w / 2).toFixed(1)})`);
  await shot("snapped");
  await page.mouse.up();
  await wait(800);
  const after = await lands();
  check(after !== before && after.includes(`${wire}=["`) && after.split(" ").find((one) => one.startsWith(`${wire}=`))?.includes(`"${last.name}"`), `the drop lands it on ${last.name} (${after})`);
  await page.keyboard.press("Control+z");
  await wait(800);
  check((await lands()) === before, "Ctrl+Z puts it back");

  // 2. Let go on no terminal: it slides back, and nothing changes.
  const endBox2 = await page.locator(`[data-te-wire="${wire}"]`).boundingBox();
  const from2 = { x: endBox2.x + endBox2.width / 2, y: endBox2.y + endBox2.height / 2 };
  await page.mouse.move(from2.x, from2.y);
  await page.mouse.down();
  await page.mouse.move(from2.x - 120, from2.y - 60, { steps: 8 });
  await page.mouse.up();
  await wait(40);
  const sliding = await page.locator(".te-drag-wire").count();
  await wait(250);
  check(sliding === 1 && (await page.locator(".te-drag-wire").count()) === 0, "an end let go on no terminal slides back, then goes");
  check((await lands()) === before, "and lands nowhere new");

  // 3. Esc mid-drag calls it off and leaves the editor open.
  await page.mouse.move(from2.x, from2.y);
  await page.mouse.down();
  await page.mouse.move(near.x, near.y, { steps: 8 });
  await page.keyboard.press("Escape");
  await wait(250);
  await page.mouse.up();
  await wait(500);
  check(await page.locator("[data-te-svg]").count() === 1, "Esc in a drag leaves the editor open");
  check((await lands()) === before, "and lands nothing");
  check(await page.locator("[data-te-svg].is-landing, .te-hit.is-over").count() === 0, "and clears the lit terminals");

  // 4. In the whole wiring diagram, a double-click on a part opens that part's terminals (Visio: a
  // double-click acts on the shape under it); a double-click on the paper still fits the picture.
  await page.locator('[data-te-view="whole"]').click();
  await wait(600);
  const reader = await page.evaluate(() => { const r = document.querySelector('[data-te-part-hit="CR"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.8 }; });
  await page.mouse.dblclick(reader.x, reader.y);
  await wait(600);
  const tab = await page.locator('[data-te-view="part"]').innerText();
  check(tab.includes("Card Reader") && (await page.locator('[data-te-view="part"]').getAttribute("aria-pressed")) === "true", `a double-click on the Card Reader opens its terminals (${tab})`);
  await shot("part-from-whole");
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
