// Working inside a turned view (docs/ui/viewports/DESIGN.md, 2026-10-06), on the built site
// (npm run site:build, serve dist-site), the Sample School at 1440 x 900. Add a view on B01, turn it
// 30°, Issue, work inside it and leave, Issue again (the paper must not change), then work in it the
// way Isaiah would: drag a Device, resize it, draw a line with Shift, marquee, Move plan, drop a
// library block, undo, reload, and Issue once more for pdftoppm. Then a quick drag at 90°.
//   node scripts/turned-view-look.mjs <base url> <shots dir> [width height]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { installPdfCatch, issuePdf } from "./lib/control-sweep-pdf.mjs";
import { frameDiff } from "./lib/turned-view-print.mjs";
import { sheetOf } from "./lib/site-walk-kit.mjs";
import { armTool, selectTool } from "./lib/control-sweep-draw.mjs";
import { addView, deviceNamed, enterView, liveTurn, off, planToClient, school, shapesOf, turnView, views } from "./lib/turned-view-kit.mjs";



const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await installPdfCatch(context);
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
const leave = async () => {
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press("Escape");
    await wait(250);
  }
};
const drag = async (a, b, steps = 10) => {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps });
  await page.mouse.up();
  await wait(900);
};

/** Drag a Device by a screen move; it must land under the cursor. */
async function dragDevice(name, dx, dy) {
  const before = (await deviceNamed(page, name)).placement;
  const from = await planToClient(page, before.xIn, before.yIn);
  say("  pressed on:", await page.evaluate(([x, y]) => document.elementsFromPoint(x, y).slice(0, 3).map((el) => `${el.tagName}.${el.getAttribute("class") ?? ""}`).join(" > "), [from.x, from.y]));
  await drag(from, { x: from.x + dx, y: from.y + dy });
  // The site saves a moment after the release.
  let after = (await deviceNamed(page, name)).placement;
  for (let i = 0; i < 20 && after.xIn === before.xIn && after.yIn === before.yIn; i += 1) {
    await wait(200);
    after = (await deviceNamed(page, name)).placement;
  }
  const landed = await planToClient(page, after.xIn, after.yIn);
  say(`drag ${name} by (${dx}, ${dy}) px: plan moved (${(after.xIn - before.xIn).toFixed(3)}, ${(after.yIn - before.yIn).toFixed(3)}) in; off the cursor by ${off(landed, { x: from.x + dx, y: from.y + dy })} px`);
  return landed;
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await page.click('[data-sheet-tab="B1"]');
  await wait(800);
  await addView(page);
  await turnView(page, Number(process.env.LOOK_TURN ?? 30));
  say("view:", JSON.stringify((await views(page)).map((v) => ({ turn: v.rotationDeg, w: v.widthIn, h: v.heightIn }))));
  await shot("1-turned-on-paper");
  const pdfBefore = await issuePdf(page);
  say("issued before:", pdfBefore?.length ?? "none");
  let live = await enterView(page);
  say("inside:", JSON.stringify(live));
  // A look through an upright view measures nothing about a turned one: stop here (round 12's trap).
  const want = Number(process.env.LOOK_TURN ?? 30);
  if (liveTurn(live.transform) !== want) throw new Error(`the live view shows ${liveTurn(live.transform)}°, not ${want}°: is this the current build?`);
  await shot("2-inside-turned");
  await leave();
  const pdfSame = await issuePdf(page);
  // Each Issue adds a revision row, so only the view's frame is compared.
  const v = (await views(page))[0];
  const paperW = sheetOf(await school(page), "B1").template.paper.widthIn;
  const frameIn = { xIn: v.xIn, yIn: v.yIn, widthIn: v.widthIn, heightIn: v.heightIn };
  say("print of the view after working in it and leaving:", JSON.stringify(await frameDiff(pdfBefore, pdfSame, frameIn, paperW, "Enlarged Plan", outDir)));
  live = await enterView(page);
  // 1. Drag a Device: it follows the cursor.
  // Toward the view's middle, so the Device stays inside the view.
  const sw0 = (await deviceNamed(page, "SW-1-01")).placement;
  const c0 = await planToClient(page, sw0.xIn, sw0.yIn);
  const fb = await page.locator("[data-viewport]").boundingBox();
  const toward = { x: fb.x + fb.width / 2 - c0.x, y: fb.y + fb.height / 2 - c0.y };
  const len = Math.hypot(toward.x, toward.y) || 1;
  const landed = await dragDevice("SW-1-01", Math.round((toward.x / len) * 70), Math.round((toward.y / len) * 70));
  await shot("3-device-dragged");
  // 2. Resize it from its corner: the handle pulls the way it looks.
  say("under the cursor:", await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return `${el?.tagName}.${el?.getAttribute("class")} in ${el?.closest("[data-device-id]")?.getAttribute("aria-label")?.split(",")[0]}`; }, [landed.x, landed.y]));
  await page.mouse.click(landed.x, landed.y);
  await wait(500);
  say("picked after click:", await page.$$eval("[data-viewport] .device-mark.is-selected", (els) => els.length), "handles:", await page.locator("[data-resize-handle]").count());
  const sw = await deviceNamed(page, "SW-1-01");
  // The corner handle lowest and furthest right on screen, pulled outward from the Device.
  const boxes = [];
  for (const h of await page.locator("[data-resize-handle]").all()) boxes.push(await h.boundingBox());
  const hb = boxes.filter(Boolean).sort((a, b) => b.x + b.y - (a.x + a.y))[0];
  if (hb) {
    const hc = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 };
    const out = { x: hc.x - landed.x, y: hc.y - landed.y };
    const n = Math.hypot(out.x, out.y) || 1;
    await drag(hc, { x: hc.x + (out.x / n) * 8, y: hc.y + (out.y / n) * 8 }, 6);
    const now = (await deviceNamed(page, "SW-1-01")).placement;
    say(`resize: ${sw.placement.widthIn.toFixed(3)} x ${sw.placement.heightIn.toFixed(3)} -> ${now.widthIn.toFixed(3)} x ${now.heightIn.toFixed(3)} in`);
  } else say("resize: no handle on the picked Device");
  await shot("4-device-resized");
  await page.keyboard.press("Escape");
  await wait(300);
  // 3. Draw a line with Shift: 15° steps of the plan.
  const shapes0 = (await shapesOf(page)).length;
  await armTool(page, "line");
  const frame = await page.locator("[data-viewport]").boundingBox();
  const p1 = { x: frame.x + frame.width * 0.25, y: frame.y + frame.height * 0.7 };
  await page.mouse.click(p1.x, p1.y);
  await wait(150);
  await page.keyboard.down("Shift");
  await page.mouse.move(p1.x + 140, p1.y - 47, { steps: 6 });
  await page.mouse.click(p1.x + 140, p1.y - 47);
  await page.keyboard.up("Shift");
  await wait(600);
  const line = (await shapesOf(page)).at(-1);
  const g = line?.geom ?? line;
  const ang = g?.a && g?.b ? (Math.atan2(g.b.yIn - g.a.yIn, g.b.xIn - g.a.xIn) * 180) / Math.PI : NaN;
  say(`line: shapes ${shapes0} -> ${(await shapesOf(page)).length}; plan angle ${ang.toFixed(2)}°, a 15° step: ${Math.abs(ang / 15 - Math.round(ang / 15)) < 0.01}`);
  await shot("5-line-drawn");
  await selectTool(page);
  await page.keyboard.press("Escape");
  await wait(300);
  writeFileSync(path.join(outDir, "job-mid.json"), JSON.stringify(await school(page)));
  await import("./lib/turned-view-rest.mjs").then((m) => m.rest({ page, shot, wait, say, drag, dragDevice, leave, outDir, errors, base, pdfBefore, frameIn, paperW }));
  say("page scroll:", JSON.stringify(await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }))));
  say("errors:", errors.length ? errors.join(" | ") : "none");
} catch (error) {
  say("FAILED:", error.message);
  await shot("x-failed").catch(() => {});
  say("errors:", errors.join(" | "));
} finally {
  await browser.close();
}

