// The selection box turns with the Shape, as Survey's does (SVGSelectionOverlay
// `rotate(angle, cx, cy)`): a turned Rectangle, its turned resize, its pin, a
// camera's frame and corner, and a group's box while it turns.
//   node scripts/rotate-box-walk.mjs <base url> <jobs root> <shots dir>
// <jobs root> is a throwaway folder the dev server also serves (PLOT_JOBS_ROOT).
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { readJob, sheetOf, toScreen, waitForJob } from "./lib/match-lines-kit.mjs";

const [base, jobsRoot, outDir] = process.argv.slice(2);
if (!base || !jobsRoot || !outDir || /OneDrive|Plot-jobs/.test(jobsRoot)) {
  throw new Error("Usage: node scripts/rotate-box-walk.mjs <base url> <throwaway jobs root> <shots dir>");
}
mkdirSync(outDir, { recursive: true });
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
execFileSync(process.execPath, [path.join(repo, "scripts/handles-look-job.ts"), jobsRoot], { encoding: "utf8" });
const file = path.join(jobsRoot, "Handles", "Handles.plt");

let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const near = (a, b, d) => Math.abs(a - b) <= d;
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const normal = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name, clip) => page.screenshot({ path: path.join(outDir, `${String((n += 1)).padStart(2, "0")}-${name}.png`), ...(clip ? { clip } : {}) });
const wait = (ms) => page.waitForTimeout(ms);
const handle = async (id, owner) => page.locator(`[data-handle="${id}"]${owner}:not(.kit-pad)`).first().boundingBox();
/** The turn written on the kit round this owner, or null when it stands upright. */
const kitTurn = (owner) =>
  page.evaluate((o) => {
    const node = document.querySelector(`[data-handle="mtr"]${o}`)?.closest("[data-kit-turn]");
    return node ? Number(node.getAttribute("data-kit-turn")) : null;
  }, owner);

/** Press, travel in steps (along an arc when `about` is given), let go. `during` runs before the last step. */
async function drag(from, to, opts = {}) {
  for (const key of opts.keys ?? []) await page.keyboard.down(key);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 12;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    if (opts.about) {
      const a0 = Math.atan2(from.y - opts.about.y, from.x - opts.about.x);
      const r = Math.hypot(from.x - opts.about.x, from.y - opts.about.y);
      const a = a0 + ((opts.turn * Math.PI) / 180) * t;
      await page.mouse.move(opts.about.x + r * Math.cos(a), opts.about.y + r * Math.sin(a));
    } else {
      await page.mouse.move(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    }
    if (i === steps - 1 && opts.during) await opts.during();
  }
  if (opts.beforeUp) await opts.beforeUp();
  await page.mouse.up();
  for (const key of opts.keys ?? []) await page.keyboard.up(key);
  await wait(400);
}

try {
  await page.goto(`${base}/?plot=Handles/Handles.plt`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-open-sheet="B1"]')?.click());
  await page.waitForSelector("[data-shape-layer] [data-shape-id]", { timeout: 60000 });
  await wait(1200);
  const job0 = readJob(file);
  const RECT = sheetOf(job0, "B1").shapes.find((s) => s.geom.kind === "rectangle").id;
  const CIRCLE = sheetOf(job0, "B1").shapes.find((s) => s.geom.kind === "circle").id;
  const rectOf = (j) => sheetOf(j, "B1").shapes.find((s) => s.id === RECT);
  const own = `[data-handle-shape="${RECT}"]`;
  // About 45 screen px to the inch, with the box clear of the top chrome (as handles-look.mjs does).
  for (let i = 0; i < 30; i += 1) {
    const a = await toScreen(page, 6.5, 4.5);
    const b = await toScreen(page, 7.5, 4.5);
    if (b.x - a.x >= 45) break;
    await page.mouse.move(a.x, a.y);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -120);
    await page.keyboard.up("Control");
    await wait(120);
  }
  for (let i = 0; i < 10; i += 1) {
    const top = await toScreen(page, 6.5, 2);
    if (top.y >= 200) break;
    await page.mouse.move(top.x, Math.max(top.y, 300));
    await page.mouse.wheel(0, -100);
    await wait(150);
  }
  // Escape leaves Viewport mode, so each part opens it again with a double-click on bare plan.
  const enterPlan = async () => {
    if (await page.locator(`[data-desk][data-focus="viewport"]`).count()) return;
    const bare = await toScreen(page, 12, 9);
    await page.mouse.dblclick(bare.x, bare.y);
    await wait(600);
  };
  await enterPlan();
  const inch = (await toScreen(page, 7.5, 4.5)).x - (await toScreen(page, 6.5, 4.5)).x;
  const edge = await toScreen(page, 6.5, 6);
  await page.mouse.click(edge.x, edge.y);
  await wait(350);
  const mid = await toScreen(page, 6.5, 4.5);
  const area = { x: mid.x - inch * 4.5, y: mid.y - inch * 4.5, width: inch * 9, height: inch * 9 };
  check((await kitTurn(own)) === null, "an upright Rectangle's box stands upright");

  // 1. Turn it 30 degrees: the box turns with it while it turns, and stays turned.
  let during = null;
  const rot = center(await handle("mtr", own));
  await drag(rot, null, {
    about: mid,
    turn: 30,
    during: async () => {
      during = await kitTurn(own);
      await shot("turning", area);
    },
  });
  check(during !== null && during > 10 && during < 30, `the box turns with the Rectangle while it turns (${during}°)`);
  const job1 = await waitForJob(file, (j) => rectOf(j).turnDeg !== undefined);
  const turned = rectOf(job1).turnDeg ?? 0;
  check(near(turned, 30, 1.5), `the turned Rectangle keeps its turn in the job (${turned}°)`);
  const after = await kitTurn(own);
  check(after !== null && near(after, turned, 0.01), `after the turn its box stays turned the same way (${after}°)`);
  const rot2 = center(await handle("mtr", own));
  const heading = (Math.atan2(rot2.y - mid.y, rot2.x - mid.x) * 180) / Math.PI;
  check(near(normal(heading - (-90 + turned)), 0, 2), `the rotate handle stands off the turned top edge (${heading.toFixed(1)}°)`);
  const dots = await page.locator(`.kit-dot${own}`).count();
  const pills = await page.locator(`.kit-pill${own}`).count();
  check(dots === 4 && pills === 4, `the turned box keeps Survey's 4 corners and 4 pills (${dots}, ${pills})`);
  const cursor = await page.evaluate((o) => getComputedStyle(document.querySelector(`.kit-dot[data-handle="tl"]${o}`)).cursor, own);
  check(cursor === "ns-resize" || cursor === "nwse-resize", `the corner cursor turns with the box (${cursor})`);
  await shot("turned", area);

  // 2. Pull the right pill an inch out along the turned side: the Rectangle grows along its own side.
  const before = readJob(file);
  const mr = center(await handle("mr", own));
  const rad = (turned * Math.PI) / 180;
  await drag(mr, { x: mr.x + inch * Math.cos(rad), y: mr.y + inch * Math.sin(rad) });
  const job2 = await waitForJob(file, (j) => JSON.stringify(rectOf(j).geom) !== JSON.stringify(rectOf(before).geom));
  const pts = rectOf(job2).geom.points ?? [];
  const sideA = Math.hypot(pts[1].xIn - pts[0].xIn, pts[1].yIn - pts[0].yIn);
  const sideB = Math.hypot(pts[2].xIn - pts[1].xIn, pts[2].yIn - pts[1].yIn);
  check(near(sideA, 6, 0.08) && near(sideB, 3, 0.05), `the turned Rectangle grows along its own side, 5 to 6 by 3 (${sideA.toFixed(2)} by ${sideB.toFixed(2)})`);
  check(near(rectOf(job2).turnDeg ?? 0, turned, 0.01), `it keeps its turn after the resize (${rectOf(job2).turnDeg}°)`);
  check(near(pts[0].xIn, rectOf(before).geom.points[0].xIn, 0.02) && near(pts[0].yIn, rectOf(before).geom.points[0].yIn, 0.02), "the far side stays put on the page");
  await shot("turned-resize", area);
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => JSON.stringify(rectOf(j).geom) === JSON.stringify(rectOf(before).geom));
  await wait(300);

  // 3. The pin snaps to the turned box's corner, and the turn goes about it.
  const show = center(await handle("mtr", own));
  await page.mouse.move(show.x, show.y);
  await wait(300);
  const pin = center(await handle("pin", own));
  const tl = center(await handle("tl", own));
  await drag(pin, { x: tl.x + 3, y: tl.y + 2 });
  await wait(300);
  await page.mouse.move(show.x, show.y);
  await wait(300);
  const pinAt = center(await handle("pin", own));
  const tlNow = center(await handle("tl", own));
  check(near(pinAt.x, tlNow.x, 5) && near(pinAt.y, tlNow.y, 5), `the pin lands on the turned box's corner (${Math.round(pinAt.x)},${Math.round(pinAt.y)} against ${Math.round(tlNow.x)},${Math.round(tlNow.y)})`);
  await shot("pin-on-turned-corner", area);
  const rot3 = center(await handle("mtr", own));
  await drag(rot3, null, { about: pinAt, turn: 20 });
  await wait(300);
  await page.mouse.move(show.x + 400, show.y + 300);
  await wait(200);
  await page.mouse.move(center(await handle("mtr", own)).x, center(await handle("mtr", own)).y);
  await wait(300);
  const pinAfter = center(await handle("pin", own));
  check(near(pinAfter.x, pinAt.x, 3) && near(pinAfter.y, pinAt.y, 3), `a turn about the pin leaves the pin where it was (${Math.round(pinAfter.x)},${Math.round(pinAfter.y)})`);
  const job3 = await waitForJob(file, (j) => Math.abs((rectOf(j).turnDeg ?? 0) - turned) > 5);
  check(near(rectOf(job3).turnDeg ?? 0, turned + 20, 2), `the box turns on to about ${Math.round(turned + 20)}° (${rectOf(job3).turnDeg}°)`);
  const savedPin = rectOf(job3).pin;
  check(Boolean(savedPin) && near(savedPin.fx, 0, 0.03) && near(savedPin.fy, 0, 0.03), `the pin is saved on the Rectangle in the job, Visio's LocPin (${JSON.stringify(savedPin)})`);

  // 4. Ctrl-drag copies keep the turned box.
  const body = await toScreen(page, 6.5, 4.5);
  const count = sheetOf(readJob(file), "B1").shapes.length;
  await drag({ x: body.x, y: body.y }, { x: body.x + inch * 2, y: body.y + inch * 2 }, { keys: ["Control"] });
  const job4 = await waitForJob(file, (j) => sheetOf(j, "B1").shapes.length > count);
  const copy = sheetOf(job4, "B1").shapes.at(-1);
  check(sheetOf(job4, "B1").shapes.length === count + 1 && near(copy.turnDeg ?? 0, rectOf(job4).turnDeg ?? 0, 0.01), `a Ctrl-drag copy keeps the turn (${copy?.turnDeg}°)`);
  await wait(300);
  const copyOwn = `[data-handle-shape="${copy.id}"]`;
  const copyDots = await page.locator(`.kit-dot${copyOwn}`).count();
  const copyGrips = await page.locator(`[data-handle^="v"]${copyOwn}:not(.kit-pad)`).count();
  check(copyDots === 4 && copyGrips === 0, `the copy shows its turned box, not its corner points (${copyDots} corners, ${copyGrips} point grips)`);
  check(near(copy.pin?.fx ?? 0.5, savedPin?.fx ?? 0.5, 0.01) && near(copy.pin?.fy ?? 0.5, savedPin?.fy ?? 0.5, 0.01), "the copy keeps the pin");
  await shot("copy-box", area);
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => sheetOf(j, "B1").shapes.length === count);
  await page.keyboard.press("Escape");
  await wait(300);
  await enterPlan();

  // 5. Two picked: the group's box turns while it turns, then squares up round them (Survey's v11).
  const ring = rectOf(readJob(file)).geom.points;
  const rectEdge = await toScreen(page, (ring[0].xIn + ring[1].xIn) / 2, (ring[0].yIn + ring[1].yIn) / 2);
  await page.mouse.click(rectEdge.x, rectEdge.y);
  await wait(250);
  const circleAt = await toScreen(page, 14.5, 4.5);
  await page.keyboard.down("Shift");
  await page.mouse.click(circleAt.x, circleAt.y);
  await page.keyboard.up("Shift");
  await wait(400);
  const group = "[data-handle-group]";
  const groupRot = await handle("mtr", group);
  if (groupRot) {
    const groupBox = await page.locator("[data-selection-box] .kit-frame").first().boundingBox();
    const groupMid = center(groupBox);
    let tilt = null;
    let sizeMid = null;
    await drag(center(groupRot), null, {
      about: groupMid,
      turn: 25,
      during: async () => {
        tilt = await kitTurn(group);
        const frame = page.locator("[data-selection-box] .kit-frame").first();
        sizeMid = await frame.evaluate((el) => ({ w: Number(el.getAttribute("width")), h: Number(el.getAttribute("height")) }));
        await shot("group-turning", { x: groupMid.x - inch * 9, y: groupMid.y - inch * 7, width: inch * 18, height: inch * 14 });
      },
    });
    const frame0 = { w: groupBox.width, h: groupBox.height };
    check(tilt !== null && tilt > 5, `the group's box turns with the pick while it turns (${tilt}°)`);
    check(sizeMid !== null && sizeMid.w > 0 && near(sizeMid.w / sizeMid.h, frame0.w / frame0.h, 0.05), "the turning group's box keeps its size, it does not grow and shrink");
    const settled = await kitTurn(group);
    check(settled === null, "on release the group's box squares up round the turned pick (Survey's PowerPoint way)");
    await shot("group-turned", { x: groupMid.x - inch * 9, y: groupMid.y - inch * 7, width: inch * 18, height: inch * 14 });
    await page.keyboard.press("Control+z");
    await wait(400);
  } else check(false, "the group shows a rotate handle");
  await page.keyboard.press("Escape");
  await wait(300);
  await enterPlan();

  // 5b. A turned Rectangle picked afresh starts on its box; a double-click swaps to its corner points.
  {
    const ringB = rectOf(readJob(file)).geom.points;
    // A quarter of the way along the top side, clear of its middle pill.
    const edgeB = await toScreen(page, ringB[0].xIn * 0.75 + ringB[1].xIn * 0.25, ringB[0].yIn * 0.75 + ringB[1].yIn * 0.25);
    await page.mouse.click(edgeB.x, edgeB.y);
    await wait(700);
    check((await page.locator(`.kit-dot${own}`).count()) === 4, "a turned Rectangle picked again shows its box");
    const named = await page.locator("[data-sel-bar-what]").first().textContent().catch(() => null);
    check(named === "Rectangle", `the bar still calls it a Rectangle (${named})`);
    await page.mouse.dblclick(edgeB.x, edgeB.y);
    await wait(400);
    const grips = await page.evaluate((o) => new Set([...document.querySelectorAll(`[data-handle^="v"]${o}`)].map((n) => n.getAttribute("data-handle"))).size, own);
    check(grips === 4, `a double-click swaps to its 4 corner points (${grips})`);
    await wait(700);
    await page.mouse.dblclick(edgeB.x, edgeB.y);
    await wait(400);
    check((await page.locator(`.kit-dot${own}`).count()) === 4, "a second double-click goes back to the box");
    await page.keyboard.press("Escape");
    await wait(300);
    await enterPlan();
  }

  // 6. The camera: its frame turns with the symbol, and a corner pulls along the turned symbol.
  const dev = await toScreen(page, 6, 9);
  await page.mouse.click(dev.x, dev.y);
  await wait(400);
  const dRot = await handle("mtr", group);
  check(Boolean(dRot), "a picked camera shows its rotate handle");
  if (dRot) {
    let dDuring = null;
    await drag(center(dRot), null, { about: dev, turn: 40, during: async () => { dDuring = await kitTurn(group); } });
    check(dDuring !== null && dDuring > 10, `the camera's frame turns with it while it turns (${dDuring}°)`);
    const jobD = await waitForJob(file, (j) => Math.abs(j.devices[0].rotationDeg ?? 0) > 1);
    const dDeg = jobD.devices[0].rotationDeg ?? 0;
    const dKit = await kitTurn(group);
    check(dKit !== null && near(normal(dKit - dDeg), 0, 0.6), `after the turn the camera's frame stays turned with it (${dKit}° for ${dDeg}°)`);
    const devNow = await page.locator(".device-mark").first().boundingBox();
    await shot("camera-turned", { x: center(devNow).x - 120, y: center(devNow).y - 130, width: 240, height: 260 });
    const w0 = jobD.devices[0].placement.widthIn;
    const br = center(await page.locator('[data-resize-handle].kit-dot[data-handle="br"]').first().boundingBox());
    const dc = center(devNow);
    const out = { x: br.x - dc.x, y: br.y - dc.y };
    const len = Math.hypot(out.x, out.y);
    await drag(br, { x: br.x + (out.x / len) * inch * 0.3, y: br.y + (out.y / len) * inch * 0.3 });
    const jobR = await waitForJob(file, (j) => j.devices[0].placement.widthIn > w0 + 0.05);
    const w1 = jobR.devices[0].placement.widthIn;
    const h1 = jobR.devices[0].placement.heightIn;
    check(w1 > w0 + 0.1 && near(w1, h1, 0.15), `pulling the turned camera's corner straight out grows it evenly (${w0.toFixed(2)} to ${w1.toFixed(2)} by ${h1.toFixed(2)})`);
    await shot("camera-resized", { x: dc.x - 120, y: dc.y - 130, width: 240, height: 260 });
  }
  // 7. The pin is still on the Rectangle's corner after the job is opened again.
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-open-sheet="B1"]')?.click());
  await page.waitForSelector("[data-shape-layer] [data-shape-id]", { timeout: 60000 });
  await wait(1200);
  await enterPlan();
  {
    const ringC = rectOf(readJob(file)).geom.points;
    const edgeC = await toScreen(page, (ringC[0].xIn + ringC[1].xIn) / 2, (ringC[0].yIn + ringC[1].yIn) / 2);
    await page.mouse.click(edgeC.x, edgeC.y);
    await wait(400);
    const showC = center(await handle("mtr", own));
    await page.mouse.move(showC.x, showC.y);
    await wait(400);
    const pinC = center(await handle("pin", own));
    const tlC = center(await handle("tl", own));
    check(near(pinC.x, tlC.x, 5) && near(pinC.y, tlC.y, 5), `after opening the job again the pin is still on the corner (${Math.round(pinC.x)},${Math.round(pinC.y)} against ${Math.round(tlC.x)},${Math.round(tlC.y)})`);
    await shot("pin-after-reopen");
  }
} catch (error) {
  console.log("FAIL", error?.stack ?? error);
  failures += 1;
} finally {
  await shot("end");
  await browser.close();
}
check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(" | ")})`);
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
