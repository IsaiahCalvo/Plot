// Zoom steps of scripts/handles-v2-look.mjs: Survey's speed, and handles beside Survey's own sizing.
import path from "node:path";
import { toScreen } from "./match-lines-kit.mjs";
import { loadSurvey, surveyOverlaySvg } from "./survey-kit-ref.mjs";

const readout = (page) => page.evaluate(() => Number.parseFloat(document.querySelector("[data-zoom-value]")?.textContent ?? "0"));
const near = (a, b, d) => Math.abs(a - b) <= d;

async function choose(page, wait, value) {
  await page.evaluate((v) => document.querySelector(`[data-zoom-choice="${v}"]`)?.click(), value);
  await wait(500);
}

/** Scroll the desk so a paper point sits at a screen spot. */
async function bring(page, wait, xIn, yIn, sx, sy) {
  const p = await toScreen(page, xIn, yIn);
  await page.evaluate(([dx, dy]) => {
    const desk = document.querySelector("[data-desk]");
    desk.scrollLeft += dx;
    desk.scrollTop += dy;
  }, [p.x - sx, p.y - sy]);
  await wait(400);
}

export async function run({ page, shot, check, wait, outDir, browser }) {
  const S = await loadSurvey();
  const rect = await page.evaluate(() => document.querySelector("[data-shape-layer] [data-shape-id]")?.getAttribute("data-shape-id"));
  const own = `[data-handle-shape="${rect}"]`;
  const pick = async () => {
    const edge = await toScreen(page, 4, 3.4);
    await page.mouse.click(edge.x, edge.y);
    await wait(350);
  };

  // Survey's speed: one mouse-wheel notch is x1.3; Ctrl + is x1.25; never smaller than Fit sheet.
  await choose(page, wait, "actual");
  await bring(page, wait, 6.5, 4.5, 720, 450);
  const z0 = await readout(page);
  await page.mouse.move(720, 450);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await wait(400);
  const z1 = await readout(page);
  check(near(z1 / z0, 1.3, 0.02), `one Ctrl + wheel notch zooms 1.3 times, as Survey (${z0}% to ${z1}%)`);
  await page.keyboard.press("Control+=");
  await wait(400);
  const z2 = await readout(page);
  check(near(z2 / z1, 1.25, 0.02), `Ctrl + steps 1.25 times, as Survey's toolbar (${z1}% to ${z2}%)`);
  await choose(page, wait, "fit-sheet");
  const fit = await readout(page);
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, 100);
    await page.keyboard.up("Control");
    await wait(150);
  }
  await wait(300);
  const out = await readout(page);
  check(out >= fit - 1, `zooming out past Fit sheet stops at Fit sheet, as Survey does (fit ${fit}%, after ${out}%)`);

  // Handles at four zooms, beside Survey's own code at the same paper size on screen.
  const rows = [];
  for (const choice of ["fit-sheet", "0.75", "1.5", "4"]) {
    await choose(page, wait, choice);
    await bring(page, wait, 4, 3, 420, 450);
    await pick();
    const z = (await readout(page)) / 100;
    const m = await page.evaluate((o) => {
      const size = (sel) => document.querySelector(sel)?.getBoundingClientRect();
      const dot = size(`.kit-dot${o}[data-handle="tl"]`);
      const pad = size(`.kit-pad${o}[data-handle="tl"]`);
      const rot = size(`.handle-rotate${o}`);
      return { dot: dot?.width ?? 0, pad: pad?.width ?? 0, rotY: rot ? rot.y + rot.height / 2 : 0 };
    }, own);
    // The stem starts on the frame: the pick box (0.02 in out) plus Survey's 2 points.
    const top = (await toScreen(page, 4, 3)).y - (0.02 + 2 / 72) * 96 * z;
    const s = z * (96 / 72);
    const ref = surveyOverlaySvg(S, { x: 0, y: 0, w: 360, h: 216 }, s);
    check(near(m.dot, ref.dotPx, 1.2), `at ${Math.round(z * 100)}% a corner dot is ${m.dot.toFixed(1)} px; Survey's code draws ${ref.dotPx.toFixed(1)} px`);
    // Survey's stem grows with the page; Plot stops it at 72 px (handle-kit.ts ARM_MAX_PX).
    const stem = Math.max(Math.min(ref.stemPx, 72), 18 * Math.sqrt(s));
    // Measured from the frame the handles sit on.
    check(near(top - m.rotY, stem, Math.max(4, stem * 0.12)), `at ${Math.round(z * 100)}% the rotate handle stands ${(top - m.rotY).toFixed(0)} px off (Survey ${ref.stemPx.toFixed(0)} px, Plot stops at 72)`);
    const corner = await toScreen(page, 4, 3);
    const a0 = await page.screenshot({ clip: { x: Math.round(corner.x - 120), y: Math.round(corner.y - 120), width: 240, height: 240 } });
    // Bring the top middle into view: at 400% it is off the window.
    await bring(page, wait, 6.5, 3, 720, 450);
    const midTop = await toScreen(page, 6.5, 3);
    const crop = (c) => ({ x: Math.round(c.x - 120), y: Math.round(c.y - 120), width: 240, height: 240 });
    const a = a0;
    const stemCrop = crop({ x: midTop.x, y: midTop.y - stem / 2 });
    const b = await page.screenshot({ clip: stemCrop });
    rows.push({ z, s, a: a.toString("base64"), b: b.toString("base64"), ref, midDx: 2.5 * 96 * z, cy: -Math.min(ref.stemPx, 200) / 2 });
    await page.keyboard.press("Escape");
  }
  await composite(browser, rows, path.join(outDir, "02-zoom-side-by-side.png"));
  await choose(page, wait, "fit-sheet");
  await shot("fit-sheet");
}

/** One picture: each zoom a row, Plot's screen beside Survey's code drawing the same box. */
async function composite(browser, rows, file) {
  const panel = (svg, cx, cy) =>
    `<svg width="240" height="240" viewBox="${cx - 120} ${cy - 120} 240 240" style="background:#fff">${svg}</svg>`;
  const html = rows.map((r) => `
    <div class="row"><p>Plot at ${Math.round(r.z * 100)}% (Survey ${Math.round(r.s * 100)}%: the same paper size on screen)</p>
      <figure><img src="data:image/png;base64,${r.a}"><figcaption>Plot, corner</figcaption></figure>
      <figure>${panel(r.ref.svg, 0, 0)}<figcaption>Survey's code, corner</figcaption></figure>
      <figure><img src="data:image/png;base64,${r.b}"><figcaption>Plot, rotate handle</figcaption></figure>
      <figure>${panel(r.ref.svg, r.midDx, r.cy)}<figcaption>Survey's code, rotate handle</figcaption></figure>
    </div>`).join("");
  const page = await browser.newPage({ viewport: { width: 1040, height: 300 * rows.length + 60 } });
  await page.setContent(`<style>body{font:13px system-ui;margin:12px;background:#f3f3f3}.row{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px}.row p{width:100%;margin:4px 0}figure{margin:0}figcaption{font-size:11px;color:#444}img{display:block;width:240px;height:240px}</style>
    <h3 style="margin:0 0 8px">Handles at four zooms. Left of each pair: Plot. Right: Survey's own sizing code (selectionHandleVisibility.js) drawing the same box.</h3>${html}`);
  await page.screenshot({ path: file, fullPage: true });
  await page.close();
}
