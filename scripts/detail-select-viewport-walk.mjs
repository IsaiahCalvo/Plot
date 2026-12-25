// Isaiah, 2026-10-22: a drag box never drew on L01, before or after a double-click into a door type; a
// click on N1 in G06's Device Count lit up other rows (its Parts rows and cable A1); and a double-click
// said "Viewport" on a plan but nothing on Plot's own pages. Now:
//  - L01: a drag draws Visio's area select from anywhere on the page (the door types fill it and never
//    move) and picks every door type it touches, Visio's "Select shapes partially within area" option.
//  - G06: a click picks the row's Devices and outlines that row alone, as Excel shows the rows you pick;
//    Shift adds a row, a drag picks a run of rows.
//  - Every page: a double-click inside the Viewport goes into Viewport mode (on Plot's pages it still opens
//    what is under it too); Ctrl+wheel zooms inside the frame; Done leaves and the view stays. An edit on
//    the page (a wall box moved) keeps the mode.
// Each step is filmed and checked for frames that blink (flash-film-diff.py's rule).
// On the built site (npm run site:build):  node scripts/detail-select-viewport-walk.mjs <base url> <shots dir>
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/detail-select-viewport-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failures = 0;
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) failures += 1; };
const focus = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus);
const world = () => page.evaluate(() => document.querySelector("[data-viewport-world]")?.style.transform ?? "");
const bar = () => page.evaluate(() => document.querySelector(".selection-bar, [data-selection-bar]")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const boxOf = async (sel, i = 0) => (await page.locator(sel).nth(i).boundingBox());
const pickedDetails = () => page.evaluate(() => [...document.querySelectorAll("svg.detail-sheet [data-open-typical]")].filter((e) => getComputedStyle(e).stroke !== "none").map((e) => e.dataset.openTypical));
const pickedRows = () => page.evaluate(() => [...document.querySelectorAll(".schedule-sheet .ds-hit[data-row-n]")].filter((e) => getComputedStyle(e).stroke !== "none").map((e) => `${e.querySelector("title").textContent.split(":")[0]}#${e.dataset.rowN}`));
const openTab = async (id) => { await page.click(`[data-sheet-tab="${id}"]`); await wait(1200); };
const leave = async () => { const b = await boxOf(".mode-strip [data-edit-done]"); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await wait(700); };

/** Where things fade or slide on purpose (the save chip, the mode strip, a pane, the drag box): the film leaves them out. */
const fades = (extra = []) => page.evaluate((extra) => [...[".save-state", ".mode-strip", ".canvas-menu"].flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => { const r = el.getBoundingClientRect(); return `${r.left - 40},${r.top - 4},${r.right + 4},${r.bottom + 4}`; })), "0,0,1440,70", ...extra], extra);

/** Film one step (Chrome sends a frame per paint) and count frames unlike both the start and the end. */
async function filmed(name, step, extra = []) {
  const dir = path.join(outDir, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await step();
  await wait(900);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(f, "base64")));
  const said = execFileSync("python3", [path.join(import.meta.dirname, "flash-film-diff.py"), dir, ...(await fades(extra))], { encoding: "utf8" });
  const worst = Number(/worst transient (\d+)/.exec(said)?.[1] ?? "0");
  check(worst === 0, `${name}: no frame blinks (${frames.length} frames, worst ${worst} px)`);
}
const drag = async (x0, y0, x1, y1) => { await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 10 }); await page.mouse.up(); };
const dragBox = (x0, y0, x1, y1) => `${Math.min(x0, x1) - 3},${Math.min(y0, y1) - 3},${Math.max(x0, x1) + 3},${Math.max(y0, y1) + 3}`;

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);

  // 1. L01: a drag across both door types picks both; one inside A1 picks A1.
  await openTab("L1");
  let [a, b] = [await boxOf("svg.detail-sheet [data-open-typical]", 0), await boxOf("svg.detail-sheet [data-open-typical]", 1)];
  let from = [a.x + 40, a.y + 200], to = [b.x + 60, a.y + 400];
  await filmed("l01-drag-both", () => drag(...from, ...to), [dragBox(...from, ...to)]);
  check((await pickedDetails()).length === 2, "L01: a drag across both door types picks both");
  await page.screenshot({ path: path.join(outDir, "l01-both-picked.png") });
  await drag(a.x + 20, a.y + 200, a.x + 100, a.y + 300);
  await wait(400);
  check(JSON.stringify(await pickedDetails()) === JSON.stringify(["sample-door-a1"]), "L01: a drag inside A1 picks A1 alone");
  await page.mouse.click(b.x + 100, b.y + 300);
  await wait(400);
  check((await pickedDetails()).length === 1 && (await pickedDetails())[0] !== "sample-door-a1", "L01: a click on A2 picks A2 alone");

  // 2. A double-click on A1 opens it in Typicals and goes into the Viewport; the drag box still works.
  await page.mouse.dblclick(a.x + a.width / 2, a.y + 300);
  await wait(1200);
  check(await focus() === "viewport", "L01: a double-click goes into Viewport mode, as on a plan");
  check(await page.evaluate(() => document.querySelector("[data-app-frame]")?.getAttribute("data-open-pane")) === "typicals", "and opens the door type in Typicals");
  [a, b] = [await boxOf("svg.detail-sheet [data-open-typical]", 0), await boxOf("svg.detail-sheet [data-open-typical]", 1)];
  from = [Math.max(a.x, 330) + 30, a.y + 250]; to = [b.x + 80, a.y + 420];
  await drag(...from, ...to);
  await wait(400);
  check((await pickedDetails()).length === 2, "L01: after the double-click a drag still picks both door types");
  const z0 = await world();
  await page.mouse.move(b.x + 200, b.y + 300);
  await page.keyboard.down("Control"); await page.mouse.wheel(0, -200); await page.keyboard.up("Control");
  await wait(600);
  check((await world()) !== z0 && /scale\((?!1\))/.test(await world()), "L01: Ctrl+wheel zooms inside the frame");
  await page.screenshot({ path: path.join(outDir, "l01-viewport-zoomed.png") });
  const kept = await world();
  await leave();
  check(await focus() === "sheet" && (await world()) === kept, "L01: Done leaves Viewport mode and the zoom stays");

  // 3. G06: a click on N1 picks N1's 5 cameras and outlines N1 alone.
  await openTab("G6");
  const row = async (i) => { const r = await boxOf("svg.schedule-sheet [data-row-n]", i); return [r.x + 30, r.y + r.height / 2]; };
  let p = await row(1);
  await filmed("g06-click-n1", () => page.mouse.click(...p));
  check(JSON.stringify(await pickedRows()) === JSON.stringify(["N1#2"]), "G06: a click on N1 outlines N1 alone, not its Parts rows or cable A1");
  check((await bar()).includes("5"), `G06: and picks all 5 of its cameras (${await bar()})`);
  await page.screenshot({ path: path.join(outDir, "g06-n1.png") });
  p = await row(3);
  await page.keyboard.down("Shift"); await page.mouse.click(...p); await page.keyboard.up("Shift");
  await wait(500);
  check(JSON.stringify(await pickedRows()) === JSON.stringify(["N1#2", "N3#4"]), "G06: Shift+click adds N3");
  await page.keyboard.down("Shift"); await page.mouse.click(...p); await page.keyboard.up("Shift");
  await wait(500);
  check(JSON.stringify(await pickedRows()) === JSON.stringify(["N1#2"]), "G06: Shift+click on N3 again takes it out");
  const r4 = await row(4), r7 = await row(7);
  from = [r4[0] + 200, r4[1]]; to = [r7[0] + 220, r7[1]];
  await filmed("g06-drag-rows", () => drag(...from, ...to), [dragBox(...from, ...to)]);
  check((await pickedRows()).length === 4, `G06: a drag down four rows picks those four (${(await pickedRows()).join(" ")})`);
  await page.keyboard.press("Escape");
  await wait(400);
  check((await pickedRows()).length === 0, "G06: Esc lets go");

  // 4. G06: a double-click opens the row in the table and goes into the Viewport; a click still picks a row there.
  p = await row(1);
  await page.mouse.dblclick(...p);
  await wait(1200);
  check(await focus() === "viewport" && await page.evaluate(() => Boolean(document.querySelector(".schedule-dock"))), "G06: a double-click opens the table and goes into Viewport mode");
  p = await row(2);
  await page.mouse.click(...p);
  await wait(500);
  check(JSON.stringify(await pickedRows()) === JSON.stringify(["Q1#3"]), "G06: in Viewport mode a click still picks one row");
  await leave();
  check(await focus() === "sheet", "G06: Done leaves");
  await page.keyboard.press("Escape");

  // 5. C01 (riser) and G02 (wall layout): a double-click on empty page goes in too; a box moved there keeps the mode.
  await openTab("C1");
  await filmed("c01-double-click-in", () => page.mouse.dblclick(500, 600));
  check(await focus() === "viewport", "C01: a double-click on the riser goes into Viewport mode");
  await leave();
  await openTab("G2");
  await page.mouse.dblclick(700, 650);
  await wait(800);
  check(await focus() === "viewport", "G02: a double-click on the wall layout goes into Viewport mode");
  const w = await boxOf('[data-wall-box="closet-mdf/acp:ACP-1-01"]');
  await drag(w.x + w.width / 2, w.y + w.height / 2, w.x + w.width / 2 + 30, w.y + w.height / 2 + 30);
  await wait(800);
  check(await focus() === "viewport", "G02: moving a box in Viewport mode keeps the mode");
  await page.keyboard.press("Control+z");
  await wait(500);
  await leave();

  // 6. The plan is as before: a click in Sheet mode picks the frame, a double-click goes in.
  await openTab("B1");
  const d = await boxOf(".device-mark", 1);
  await page.mouse.dblclick(d.x + d.width / 2, d.y + d.height / 2);
  await wait(800);
  check(await focus() === "viewport" && (await bar()).length > 0, "B01: a double-click on a Device goes into Viewport mode with it picked");
  await leave();
} finally {
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
  await browser.close();
  console.log(failures === 0 ? "all passed" : `${failures} failed`);
  process.exitCode = failures === 0 ? 0 : 1;
}
