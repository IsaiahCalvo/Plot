// Nov 13 plan drawing gaps, in the built site: a cased opening goes in with one click and has no leaf,
// a door dragged along a Wall takes the dragged width, and a Rectangle on a plan with a traced building
// axis draws square to it (upright again with Snap off).
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/drawing-gaps-walk.mjs http://localhost:8811/ <out dir>
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL, sheetOf, STORE, viewportMapper } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8811/", out = "."] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) failures += 1; };
const sheet = async () => sheetOf((await jobs(page))[SCHOOL], "B1");
const walls = async () => (await sheet()).shapes.filter((s) => s.geom.kind === "wall");

async function boot() {
  await page.goto(base, { waitUntil: "commit" });
  await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
  await wait(1500);
  await openSheetTab(page, "B1");
  const vp = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.dblclick(vp.x + 30, vp.y + 30);
  await wait(800);
}
async function command(text) {
  await page.keyboard.press("Escape");
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
  await wait(400);
}

await boot();
let map = await viewportMapper(page);
// A bare wall in open paper near the plan's top left.
await command("W");
const w0 = await walls();
await page.mouse.click(map.at(1, 1).x, map.at(1, 1).y);
await page.mouse.click(map.at(5, 1).x, map.at(5, 1).y);
await page.keyboard.press("Enter");
await wait(800);
const added = (await walls()).filter((w) => !w0.some((o) => o.id === w.id));
check(added.length === 1, `drew one wall (${added.length})`);
const wall = added[0];
const lengthIn = Math.hypot(wall.geom.b.xIn - wall.geom.a.xIn, wall.geom.b.yIn - wall.geom.a.yIn);

// Cased opening: one click.
await command("OP");
await page.click('[data-opening-kind="cased"]').catch(() => check(false, "Cased button in the command bar"));
await wait(200);
await page.mouse.click(map.at(2, 1).x, map.at(2, 1).y);
await wait(900);
let host = (await walls()).find((w) => w.id === wall.id);
const cased = host?.geom.openings.find((o) => o.kind === "cased");
check(Boolean(cased), `one click placed a cased opening (${JSON.stringify(host?.geom.openings.map((o) => o.kind))})`);
await page.screenshot({ path: `${out}/cased.png`, clip: { x: map.at(0.5, 0).x, y: map.at(0, 0.3).y, width: map.k * 5, height: map.k * 1.6 } });

// Door: drag along the wall from x=3.2 to x=4.4, then click the swing side below.
await command("OP");
await page.click('[data-opening-kind="door"]');
await wait(200);
await page.mouse.move(map.at(3.2, 1).x, map.at(3.2, 1).y);
await page.mouse.down();
await page.mouse.move(map.at(4.4, 1).x, map.at(4.4, 1).y, { steps: 10 });
await page.mouse.up();
await wait(200);
await page.screenshot({ path: `${out}/door-swing-pick.png`, clip: { x: map.at(0.5, 0).x, y: map.at(0, 0.3).y, width: map.k * 5, height: map.k * 1.6 } });
await page.mouse.click(map.at(3.4, 1.4).x, map.at(3.4, 1.4).y);
await wait(900);
host = (await walls()).find((w) => w.id === wall.id);
const door = host?.geom.openings.find((o) => o.kind === "door");
check(Boolean(door) && Math.abs(door.widthIn - 1.2) < 0.08, `dragged door is 1.2 in wide (${door?.widthIn?.toFixed(3)}) and sits at 3.8 (${door ? (door.offsetIn + Math.min(wall.geom.a.xIn, wall.geom.b.xIn)).toFixed(3) : "-"}) on a ${lengthIn.toFixed(2)} in wall`);
await page.screenshot({ path: `${out}/door-dragged.png`, clip: { x: map.at(0.5, 0).x, y: map.at(0, 0.3).y, width: map.k * 5, height: map.k * 1.6 } });

// Rectangle on a traced axis of 20 degrees.
const all = await jobs(page);
const job = all[SCHOOL];
const b1 = sheetOf(job, "B1");
if (b1.viewport.underlay) {
  b1.viewport.underlay.trace = { ...(b1.viewport.underlay.trace ?? {}), axisDeg: 20 };
  await page.evaluate(({ key, all }) => localStorage.setItem(key, JSON.stringify(all)), { key: STORE, all });
  await boot();
  map = await viewportMapper(page);
  await command("REC");
  const before = (await sheet()).shapes.length;
  await page.mouse.click(map.at(2, 3).x, map.at(2, 3).y);
  await page.mouse.move(map.at(4, 4.5).x, map.at(4, 4.5).y, { steps: 6 });
  await wait(150);
  await page.screenshot({ path: `${out}/rect-preview.png` });
  await page.mouse.click(map.at(4, 4.5).x, map.at(4, 4.5).y);
  await wait(900);
  const made = (await sheet()).shapes.slice(before);
  check(made.length === 1 && Math.abs((made[0].turnDeg ?? 0) - 20) < 0.01, `rectangle turned 20 degrees (${made.map((s) => `${s.geom.kind} ${s.turnDeg}`).join(", ")})`);
  await page.screenshot({ path: `${out}/rect-turned.png` });
} else {
  console.log("B1 has no plan picture; rectangle axis step skipped");
}
check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
await browser.close();
process.exit(failures ? 1 : 0);
