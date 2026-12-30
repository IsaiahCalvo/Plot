// A page with 1,500 drawn marks: each stop is the longest the page stood still from the press on, and in the seconds after it.
import { sleep, within } from "./kit.mjs";

const MARKS = 1500, ACROSS = 50;

export async function marks(bench, check) {
  const w = await bench.window();
  const { page } = w;
  const m = page.mouse;
  await w.open();
  const tab = async () => { await page.locator(".sheet-tab", { hasText: "A03" }).first().click(); await sleep(900); };
  const arm = (tool) => page.evaluate((name) => document.querySelector(`[data-desk-tool="${name}"]`)?.click(), tool);
  const stroke = async (points) => { await m.move(...points[0]); await m.down(); for (const point of points.slice(1)) { await m.move(...point); await sleep(12); } await m.up(); };
  await tab();
  // One of each kind by hand, then the same marks over and over.
  const wave = (x, y) => Array.from({ length: 24 }, (_, i) => [x + i * 2, y + Math.sin(i / 2) * 7]);
  for (const [tool, points] of [["pen", wave(300, 480)], ["highlighter", wave(300, 520)], ["line", [[300, 560], [340, 575]]], ["arrow", [[300, 600], [340, 615]]], ["rectangle", [[380, 480], [400, 490], [425, 505]]], ["circle", [[380, 520], [400, 530], [425, 545]]], ["cloud", [[380, 560], [400, 570], [425, 585]]]]) {
    await w.calm(); await arm(tool); await sleep(150); await stroke(points); await sleep(350);
  }
  await w.calm();
  const swell = (job) => {
    const page = job.sections.flatMap((section) => section.sheets).find((sheet) => sheet.name.startsWith("A03") || sheet.shapes?.length >= 7);
    const own = page.shapes, spots = [];
    const walk = (x, on) => { if (Array.isArray(x)) x.forEach((one) => walk(one, on)); else if (x && typeof x === "object") { if (typeof x.xIn === "number") on(x); Object.values(x).forEach((one) => walk(one, on)); } };
    const more = Array.from({ length: MARKS - own.length }, (_, i) => {
      const shape = JSON.parse(JSON.stringify(own[i % own.length]));
      spots.length = 0; walk(shape.geom, (spot) => spots.push(spot));
      const left = Math.min(...spots.map((s) => s.xIn)), top = Math.min(...spots.map((s) => s.yIn));
      for (const spot of spots) { spot.xIn += 1.4 + (i % ACROSS) * 0.27 - left; spot.yIn += 5.2 + Math.floor(i / ACROSS) * 0.17 - top; }
      return { ...shape, id: crypto.randomUUID() };
    });
    page.shapes = [...own, ...more];
    return { ...job, project: { ...job.project, id: crypto.randomUUID(), name: "Very marked school" } };
  };
  const body = JSON.stringify({ jobFolder: "Very marked", document: swell(await w.job()), create: true, lean: true });
  await page.evaluate((text) => fetch("/api/plots/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: text }), body);
  await sleep(4000);
  await page.goto(bench.start);
  await sleep(2500);
  await page.locator('.app-tab,[aria-label="Home"]').first().click();
  await page.locator('.landing-row-title:has-text("Very marked school")').first().dblclick();
  await page.waitForSelector(".app.has-project");
  await sleep(2500);
  await page.evaluate(() => {
    globalThis.evalTasks = [];
    new PerformanceObserver((list) => globalThis.evalTasks.push(...list.getEntries().map((e) => e.duration))).observe({ type: "longtask" });
  });
  const stop = async (act, target, ms = 1500) => {
    await page.evaluate(() => { globalThis.evalTasks.length = 0; });
    await act();
    await sleep(ms);
    return within(await page.evaluate(() => Math.max(0, ...globalThis.evalTasks)), target);
  };
  const say = "1,500 marks on a page";
  await check(say, "Turning to the page", () => stop(tab, 300, 2500));
  const count = await page.locator("[data-desk] .shape-mark").count();
  await check(say, "They are all there", async () => ({ score: count >= MARKS ? 1 : 0, note: `${count} drawn` }));
  if (process.env.PIC) await page.screenshot({ path: process.env.PIC });
  await arm("pen");
  await sleep(500);
  await check(say, "While a stroke is drawn", () => stop(async () => { await m.move(300, 180); await m.down(); for (const p of wave(760, 420)) { await m.move(...p); await sleep(16); } }, 50, 0));
  await check(say, "Letting go of it, and the seconds after", () => stop(() => m.up(), 200, 3000));
  await w.calm();
  await arm("rectangle");
  await stroke([[760, 460], [790, 480], [830, 500]]);
  await sleep(2500);
  await w.calm();
  await check(say, "Picking one", () => stop(() => m.click(760, 480), 200));
  await check(say, "While it moves", () => stop(async () => { await m.move(760, 480); await m.down(); for (let i = 1; i <= 14; i += 1) { await m.move(760 + i * 4, 480 + i * 2); await sleep(30); } }, 100, 0));
  await check(say, "Letting go of it there", () => stop(() => m.up(), 200, 3000));
  await check(say, "Delete", () => stop(() => page.keyboard.press("Delete"), 200, 2500));
  await check(say, "Undo", () => stop(() => page.keyboard.press("Control+z"), 200, 2500));
  await page.keyboard.press("Escape");
  await check(say, "Picking every one", () => stop(() => page.keyboard.press("Control+a"), 500, 2500));
  await page.keyboard.press("Escape");
  await check(say, "Zooming in", () => stop(async () => { await m.move(600, 500); await page.keyboard.down("Control"); for (let i = 0; i < 5; i += 1) { await m.wheel(0, -120); await sleep(80); } await page.keyboard.up("Control"); }, 100));
  // Only the marks that changed are drawn again: after a run of edits the page must look as a fresh paint draws it.
  await check(say, "After a run of edits it shows what a fresh paint draws", async () => {
    const look = async () => {
      await w.calm();
      await m.move(720, 700);
      await sleep(500);
      return page.evaluate(() => ["[data-shape-layer]", "[data-highlight-layer]", "[data-text-layer]"].map((name) => {
        const layer = document.querySelector(`[data-desk] ${name}`)?.cloneNode(true);
        layer?.querySelectorAll(".shape-halo").forEach((halo) => halo.remove());
        return layer ? [...layer.querySelectorAll("*")].map((node) => `${node.tagName} ${[...node.attributes].map((a) => `${a.name}=${a.name === "class" ? [...node.classList].sort().join(" ") : a.value}`).sort().join(" ")} ${node.childElementCount ? "" : node.textContent}`) : [];
      }));
    };
    const drag = async (from, to) => { await stroke([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], to]); await sleep(250); };
    await arm("rectangle"); await stroke([[600, 350], [640, 370], [680, 400]]); await sleep(300); await w.calm();
    await m.click(600, 370); await sleep(200);
    await drag([600, 370], [640, 390]);
    await m.move(620, 410); await page.keyboard.down("Control"); await m.wheel(0, -120); await page.keyboard.up("Control"); await sleep(500);
    await drag([500, 400], [700, 560]);
    await page.keyboard.press("ArrowRight"); await sleep(150); await page.keyboard.press("ArrowDown"); await sleep(250);
    await page.keyboard.press("Control+d"); await sleep(400);
    await page.keyboard.press("Control+z"); await sleep(400);
    await page.keyboard.press("Control+Shift+z"); await sleep(400);
    await arm("highlighter"); await stroke(wave(560, 460)); await sleep(300); await w.calm();
    await arm("cloud"); await stroke([[540, 380], [600, 420], [640, 450]]); await sleep(300); await w.calm();
    await page.keyboard.press("Control+z"); await sleep(400);
    await m.click(640, 390); await sleep(200); await page.keyboard.press("Delete"); await sleep(400);
    const shown = await look();
    await page.locator(".sheet-tab").first().click(); await sleep(900);
    await tab();
    const fresh = await look();
    let marks = 0;
    const off = shown.flatMap((rows, i) => { marks += rows.length; return Math.abs(rows.length - fresh[i].length) ? [`${rows.length} parts against ${fresh[i].length}`] : rows.filter((row, at) => row !== fresh[i][at]).slice(0, 2).map((row) => row.slice(0, 160)); });
    return { score: marks > MARKS && off.length === 0 ? 1 : 0, note: off.join(" | ") || `${marks} parts the same` };
  });
  await w.shut();
}
