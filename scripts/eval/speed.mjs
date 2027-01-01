// Speed: how long a person waits, on this computer, and whether the page keeps up while they draw and zoom.
import path from "node:path";
import { sleep, within } from "./kit.mjs";

const middle = (all) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)];

/** Runs `act` while counting the time between frames: the share of time spent in frames that came on time. */
async function frames(page, act) {
  await page.evaluate(() => {
    globalThis.evalGaps = [];
    let last = performance.now();
    const step = (now) => { globalThis.evalGaps.push(now - last); last = now; globalThis.evalFrame = requestAnimationFrame(step); };
    globalThis.evalFrame = requestAnimationFrame(step);
  });
  await act();
  const gaps = await page.evaluate(() => { cancelAnimationFrame(globalThis.evalFrame); return globalThis.evalGaps.slice(1); });
  const all = gaps.reduce((sum, gap) => sum + gap, 0), late = gaps.filter((gap) => gap > 34).reduce((sum, gap) => sum + gap, 0);
  return { score: all ? 1 - late / all : 0, note: `${gaps.length} frames, slowest ${Math.round(Math.max(...gaps))} ms, ${Math.round((100 * late) / all)}% of the time in late ones` };
}

export async function speed(bench, check) {
  const starts = [], paints = [], shifts = [];
  for (let i = 0; i < 3; i += 1) {
    const w = await bench.window();
    const from = Date.now();
    await w.page.goto(bench.start);
    await w.page.waitForSelector("html[data-booted]", { state: "attached" });
    await w.page.locator(".landing-row-title").first().waitFor();
    starts.push(Date.now() - from);
    paints.push(await w.page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 9999));
    shifts.push(await w.page.evaluate(() => new Promise((done) => new PerformanceObserver((list) => done(list.getEntries().reduce((sum, e) => sum + e.value, 0))).observe({ type: "layout-shift", buffered: true }) ?? setTimeout(() => done(0), 400))));
    await w.shut();
  }
  await check("Speed", "Nothing jumps while Plot starts", () => ({ score: Math.max(0, 1 - middle(shifts) / 0.1), note: `moved ${middle(shifts).toFixed(3)}, 0.1 is the most a good page moves` }));
  await check("Speed", "First words on the screen", () => within(middle(paints), 500));
  await check("Speed", "Home is ready", () => within(middle(starts), 1500));

  const w = await bench.window();
  const { page } = w;
  await w.home();
  await check("Speed", "A 24-page job opens", async () => {
    const from = Date.now();
    await page.locator('.landing-row-title:has-text("Sample Two-Story School")').first().dblclick();
    await page.waitForSelector(".app.has-project", { timeout: 60_000 });
    await page.waitForSelector("[data-underlay], .sheet-stage svg", { timeout: 30_000 });
    return within(Date.now() - from, 1200);
  });
  await sleep(2500);
  const timed = (selector) => page.evaluate(async (at) => {
    const from = performance.now();
    document.querySelector(at)?.click();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return performance.now() - from;
  }, selector);
  await check("Speed", "Turning to another page", async () => {
    const ids = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]:not([aria-selected=true])")].slice(0, 9).map((tab) => tab.dataset.sheetTab));
    const took = [];
    for (const id of ids) {
      const spot = await page.locator(`[data-sheet-tab="${id}"]`).boundingBox();
      await page.mouse.move(spot.x + spot.width / 2, spot.y + spot.height / 2);
      // From the press to the frame that shows the tab chosen.
      const shown = page.evaluate((want) => new Promise((done) => {
        const since = performance.now(), end = () => done(performance.now() - from);
        let from = since;
        addEventListener("pointerdown", () => { from = performance.now(); }, { capture: true, once: true });
        const look = () => {
          if (document.querySelector(`[data-sheet-tab="${want}"]`)?.getAttribute("aria-selected") === "true") requestAnimationFrame(end);
          else if (performance.now() - since > 4000) done(4000);
          else requestAnimationFrame(look);
        };
        look();
      }), id);
      await page.mouse.down();
      await page.mouse.up();
      took.push(await shown);
      await sleep(400);
    }
    return within(took.length ? middle(took) : 9999, 100);
  });
  await check("Speed", "A tool answers a press", async () => {
    const took = [];
    for (const tool of ["pen", "rectangle", "text", "line", "polygon", "select"]) { took.push(await timed(`[data-desk-tool="${tool}"]`)); await sleep(150); }
    return within(middle(took), 50);
  });
  await w.calm();
  await check("Speed", "Letting go of a dragged Device", async () => {
    await page.locator('[data-sheet-tab]:has-text("B01")').first().click();
    await sleep(1500);
    await page.evaluate(() => {
      globalThis.evalDrop = [];
      new PerformanceObserver((list) => globalThis.evalDrop.push(...list.getEntries().map((e) => e.duration))).observe({ type: "longtask" });
    });
    const longest = [];
    for (let i = 0; i < 6; i += 1) {
      const spot = await page.evaluate((nth) => {
        const all = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.x > 150 && r.right < 1000 && r.y > 150 && r.bottom < 700);
        const one = all[(nth * 3) % (all.length || 1)];
        return one ? [one.x + one.width / 2, one.y + one.height / 2] : null;
      }, i);
      if (!spot) return { score: 0, note: "no Device in view" };
      await page.mouse.move(...spot);
      await page.mouse.down();
      await page.mouse.move(spot[0] + 24, spot[1] + 6, { steps: 8 });
      await page.evaluate(() => { globalThis.evalDrop.length = 0; });
      await page.mouse.up();
      await sleep(500);
      longest.push(await page.evaluate(() => Math.max(0, ...globalThis.evalDrop)));
      await page.keyboard.press("Control+z");
      await sleep(400);
    }
    return within(middle(longest), 100);
  });
  await w.calm();
  await check("Speed", "Drawing with the pen keeps up", async () => {
    await page.evaluate(() => document.querySelector('[data-desk-tool="pen"]')?.click());
    await page.mouse.move(420, 300);
    await page.mouse.down();
    const got = await frames(page, async () => { for (let i = 0; i < 90; i += 1) await page.mouse.move(420 + i * 4, 380 + Math.sin(i / 6) * 90); });
    await page.mouse.up();
    return got;
  });
  await w.calm();
  await check("Speed", "The page is free for the next stroke", async () => {
    await page.evaluate(() => {
      globalThis.evalLong = [];
      new PerformanceObserver((list) => globalThis.evalLong.push(...list.getEntries().map((e) => e.duration))).observe({ type: "longtask" });
      document.querySelector('[data-desk-tool="pen"]')?.click();
    });
    await sleep(600);
    const longest = [];
    for (let i = 0; i < 6; i += 1) {
      await page.mouse.move(420 + i * 50, 300);
      await page.mouse.down();
      await page.mouse.move(450 + i * 50, 340, { steps: 6 });
      await page.evaluate(() => { globalThis.evalLong.length = 0; });
      await page.mouse.up();
      // The hand goes on to where the next stroke starts.
      for (let step = 0; step < 12; step += 1) { await page.mouse.move(450 + i * 50 + step, 340 - step * 3); await sleep(25); }
      longest.push(await page.evaluate(() => Math.max(0, ...globalThis.evalLong)));
    }
    return within(middle(longest), 60);
  });
  await w.calm();
  await check("Speed", "Zooming keeps up", async () => {
    await page.mouse.move(700, 450);
    return frames(page, async () => {
      await page.keyboard.down("Control");
      for (let i = 0; i < 50; i += 1) { await page.mouse.wheel(0, i % 20 < 10 ? -60 : 60); await sleep(16); }
      await page.keyboard.up("Control");
      await sleep(200);
    });
  });
  await check("Speed", "Moving the page keeps up", async () => frames(page, async () => {
    await page.keyboard.down("Space");
    await page.mouse.move(700, 450);
    await page.mouse.down();
    for (let i = 0; i < 90; i += 1) await page.mouse.move(700 + Math.sin(i / 8) * 200, 450 + Math.cos(i / 8) * 120);
    await page.mouse.up();
    await page.keyboard.up("Space");
  }));
  await check("Speed", "Undo and Redo answer", async () => {
    const took = [];
    // Control goes down first, as a hand does it: its own press waits a frame of its own.
    await page.keyboard.down("Control");
    for (const key of ["z", "y", "z", "y"]) {
      const from = Date.now();
      await page.keyboard.press(key);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      took.push(Date.now() - from);
      await sleep(300);
    }
    await page.keyboard.up("Control");
    return within(middle(took), 100);
  });
  await check("Speed", "PDF of 24 pages", async () => { const from = Date.now(); await w.save("Export PDF"); return within(Date.now() - from, 6000); });
  await w.calm();
  await check("Speed", "Excel of the whole job", async () => { const from = Date.now(); await w.save("Excel ("); return within(Date.now() - from, 3000); });
  await check("Speed", "A CAD floor plan comes in", async () => {
    const file = path.join(import.meta.dirname, "../../test/fixtures/dwg/xy-param-r2004.dwg");
    const from = Date.now();
    await w.bring(file);
    return within(Date.now() - from - 3000, 4000);
  });
  await w.shut();
}
