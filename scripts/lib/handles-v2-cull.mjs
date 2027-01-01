// Culling steps of scripts/handles-v2-look.mjs: Survey's tiers as you zoom out, and no two
// grabbers' hit pads ever overlap, beside Survey's own code drawing the same boxes.
import path from "node:path";
import { toScreen } from "./match-lines-kit.mjs";
import { loadSurvey, surveyOverlaySvg } from "./survey-kit-ref.mjs";

const readout = (page) => page.evaluate(() => Number.parseFloat(document.querySelector("[data-zoom-value]")?.textContent ?? "0"));
const BOXES = [
  { name: "big", x: 4, y: 3, w: 5, h: 3 },
  { name: "small", x: 11, y: 8, w: 0.3, h: 0.2 },
  { name: "tiny", x: 12, y: 8, w: 0.1, h: 0.08 },
];

async function choose(page, wait, value) {
  await page.evaluate((v) => document.querySelector(`[data-zoom-choice="${v}"]`)?.click(), value);
  await wait(500);
}

export async function run({ page, check, wait, outDir, browser }) {
  const S = await loadSurvey();
  const rows = [];
  for (const choice of ["fit-sheet", "0.5", "1.5", "4"]) {
    await choose(page, wait, choice);
    const z = (await readout(page)) / 100;
    const s = z * (96 / 72);
    const cells = [];
    for (const b of BOXES) {
      // Bring the box to the middle of the desk, pick it by its left edge.
      const p = await toScreen(page, b.x, b.y + b.h / 2);
      await page.evaluate(([dx, dy]) => { const d = document.querySelector("[data-desk]"); d.scrollLeft += dx; d.scrollTop += dy; }, [p.x - 700, p.y - 470]);
      await wait(300);
      await page.keyboard.press("Escape");
      const edge = await toScreen(page, b.x, b.y + b.h / 2);
      await page.mouse.click(edge.x, edge.y);
      await wait(350);
      const seen = await page.evaluate(() => {
        const layer = document.querySelector("[data-handle-layer]");
        if (!layer) return null;
        const count = (sel) => layer.querySelectorAll(sel).length;
        const pads = [...layer.querySelectorAll(".kit-pad")].map((el) => el.getBoundingClientRect()).map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }));
        let clash = 0;
        for (let i = 0; i < pads.length; i += 1) for (let j = i + 1; j < pads.length; j += 1) {
          const a = pads[i]; const c = pads[j];
          if (Math.abs(a.x - c.x) < (a.w + c.w) / 2 - 0.5 && Math.abs(a.y - c.y) < (a.h + c.h) / 2 - 0.5) clash += 1;
        }
        const id = layer.getAttribute("data-handle-layer");
        const body = document.querySelector(`[data-shape-layer] [data-shape-id="${CSS.escape(id ?? "")}"]`)?.getBoundingClientRect();
        return { dots: count(".kit-dot"), pills: count(".kit-pill"), rotate: count(".handle-rotate"), clash, w: body?.width ?? 0, h: body?.height ?? 0 };
      });
      // The same box in Survey's points: Plot's pick box (the shape plus 0.02 in, shapes.ts shapeBox) and Survey's 2-point frame padding.
      const spec = S.vis.getAdaptiveSelectionHandleSpec({ bboxWidth: (b.w + 0.04) * 72, bboxHeight: (b.h + 0.04) * 72, inverseScale: 1 / s, padding: 2 });
      const want = spec.resizeHandles.length;
      const got = (seen?.dots ?? 0) + (seen?.pills ?? 0);
      check(got === want, `${b.name} box at ${Math.round(z * 100)}%: Plot shows ${got} grabbers, Survey's tiers keep ${want} (${spec.tier})`);
      check(seen !== null && seen.clash === 0 && seen.rotate === 1, `${b.name} box at ${Math.round(z * 100)}%: no two hit pads overlap, and the rotate handle stays (${JSON.stringify(seen)})`);
      const mid0 = b.name === "big" && z > 1 ? await toScreen(page, b.x, b.y) : await toScreen(page, b.x + b.w / 2, b.y + b.h / 2);
      // The big box at 400% is wider than the window: show its left end.
      const mid = { x: Math.min(Math.max(mid0.x, 110), 1440 - 110), y: Math.min(Math.max(mid0.y, 130), 900 - 90) };
      const shot = await page.screenshot({ clip: { x: Math.round(mid.x - 110), y: Math.round(mid.y - 130), width: 220, height: 220 } });
      const ref = surveyOverlaySvg(S, { x: 0, y: 0, w: (b.w + 0.04) * 72, h: (b.h + 0.04) * 72 }, s);
      const corner = b.name === "big" && z > 1;
      cells.push({ b, img: shot.toString("base64"), svg: ref.svg, cx: corner ? 0 : ((b.w + 0.04) * 72 * s) / 2, cy: corner ? -20 : ((b.h + 0.04) * 72 * s) / 2 - 20 });
      await page.keyboard.press("Escape");
    }
    rows.push({ z, s, cells });
  }
  await composite(browser, rows, path.join(outDir, "03-culling-side-by-side.png"));
}

async function composite(browser, rows, file) {
  const panel = (c) => `<svg width="220" height="220" viewBox="${c.cx - 110} ${c.cy - 110} 220 220" style="background:#fff">${c.svg}</svg>`;
  const html = rows.map((r) => `<div class="row"><p>Plot at ${Math.round(r.z * 100)}% (Survey ${Math.round(r.s * 100)}%)</p>${r.cells
    .map((c) => `<figure><img src="data:image/png;base64,${c.img}"><figcaption>Plot, ${c.b.name} box</figcaption></figure><figure>${panel(c)}<figcaption>Survey's code, ${c.b.name} box</figcaption></figure>`)
    .join("")}</div>`).join("");
  const page = await browser.newPage({ viewport: { width: 1400, height: 290 * rows.length + 60 } });
  await page.setContent(`<style>body{font:13px system-ui;margin:12px;background:#f3f3f3}.row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}.row p{width:100%;margin:4px 0}figure{margin:0}figcaption{font-size:11px;color:#444}img{display:block;width:220px;height:220px}</style>
    <h3 style="margin:0 0 8px">Handles drop as the box gets small on screen: edge pills first, then all corners but the bottom right one. Left of each pair: Plot. Right: Survey's own code.</h3>${html}`);
  await page.screenshot({ path: file, fullPage: true });
  await page.close();
}
