// HTML boxes in scripts/handles-v2-look.mjs: the Note: box and the placed camera schedule
// wear the same kit and follow Survey's tiers, with no two hit pads overlapping.
import { loadSurvey } from "./survey-kit-ref.mjs";
import { readJob, sheetOf, waitForJob } from "./match-lines-kit.mjs";

const readout = (page) => page.evaluate(() => Number.parseFloat(document.querySelector("[data-zoom-value]")?.textContent ?? "0"));

async function choose(page, wait, value) {
  await page.evaluate((v) => document.querySelector(`[data-zoom-choice="${v}"]`)?.click(), value);
  await wait(500);
}

/** What one picked HTML box shows: its tier, the grabbers on screen, and any two pads that overlap. */
function seen(page, selector) {
  return page.evaluate((sel) => {
    const box = document.querySelector(sel);
    if (!box) return null;
    const r = box.getBoundingClientRect();
    const zoom = Number.parseFloat(getComputedStyle(box).getPropertyValue("--desk-zoom")) || 1;
    const shown = [...box.querySelectorAll(":scope > [data-kit-handle]")].filter((el) => getComputedStyle(el).display !== "none");
    const pads = shown.map((el) => {
      const b = el.getBoundingClientRect();
      const w = Number(el.style.getPropertyValue("--pw") || 32);
      const h = Number(el.style.getPropertyValue("--ph") || 32);
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: Math.max(w, b.width), h: Math.max(h, b.height) };
    });
    let clash = 0;
    for (let i = 0; i < pads.length; i += 1) for (let j = i + 1; j < pads.length; j += 1) {
      const a = pads[i]; const c = pads[j];
      if (Math.abs(a.x - c.x) < (a.w + c.w) / 2 - 0.5 && Math.abs(a.y - c.y) < (a.h + c.h) / 2 - 0.5) clash += 1;
    }
    return { tier: box.dataset.kitTier, shown: shown.length, clash, w: r.width, h: r.height, zoom, picked: box.classList.contains("is-picked") };
  }, selector);
}

export async function run({ page, shot, check, wait, file }) {
  const S = await loadSurvey();
  const boxes = [
    { name: "Note: box", sel: "[data-notes-frame]", grab: ".notes-heading" },
    { name: "camera schedule", sel: "[data-sheet-table]", grab: "[data-sheet-table-move]" },
  ];
  for (const choice of ["fit-sheet", "0.75"]) {
    await choose(page, wait, choice);
    const z = (await readout(page)) / 100;
    for (const b of boxes) {
      await page.keyboard.press("Escape");
      const target = page.locator(`${b.sel} ${b.grab}`).first();
      if (!(await target.count())) {
        check(false, `${b.name} is on the Sheet`);
        continue;
      }
      await target.scrollIntoViewIfNeeded().catch(() => {});
      await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: "center", inline: "center" }), b.sel);
      await wait(300);
      const at = await target.boundingBox();
      await page.mouse.click(at.x + 6, at.y + at.height / 2);
      await wait(500);
      const s = await seen(page, b.sel);
      if (!s?.picked) {
        check(false, `${b.name} at ${Math.round(z * 100)}%: a click on it picks it`);
        continue;
      }
      const sv = z * (96 / 72);
      const spec = S.vis.getAdaptiveSelectionHandleSpec({ bboxWidth: s.w / sv, bboxHeight: s.h / sv, inverseScale: 1 / sv, padding: 0 });
      check(s.shown === spec.resizeHandles.length, `${b.name} at ${Math.round(z * 100)}%: ${s.shown} grabbers show (${s.tier}); Survey keeps ${spec.resizeHandles.length} for a box this size`);
      check(s.clash === 0, `${b.name} at ${Math.round(z * 100)}%: no two hit pads overlap`);
      const r = await page.locator(b.sel).first().boundingBox();
      const clip = { x: Math.max(0, Math.round(r.x - 40)), y: Math.max(0, Math.round(r.y - 40)), width: Math.min(700, Math.round(r.width + 80)), height: Math.min(500, Math.round(r.height + 80)) };
      await shot(`${b.name.replace(/[^a-z]+/gi, "-").toLowerCase()}-${Math.round(z * 100)}`, clip);
    }
  }
  // The schedule's top left grabber resizes it (its bottom right sits under the title block here), and the size is saved.
  const before = sheetOf(readJob(file), "B1").sheetTable;
  const br = await page.locator("[data-sheet-table] [data-kit-handle='tl']").first().boundingBox();
  if (br) {
    await page.mouse.move(br.x + br.width / 2, br.y + br.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i += 1) await page.mouse.move(br.x + br.width / 2 + i * 8, br.y + br.height / 2 + i * 6);
    await page.mouse.up();
    await waitForJob(file, (j) => sheetOf(j, "B1").sheetTable?.widthIn !== before?.widthIn);
    const t = sheetOf(readJob(file), "B1").sheetTable;
    check(t && before && t.widthIn < before.widthIn - 0.1 && t.heightIn < before.heightIn - 0.1, `the schedule's top left grabber resizes it, saved (${before?.widthIn?.toFixed(2)} x ${before?.heightIn?.toFixed(2)} to ${t?.widthIn?.toFixed(2)} x ${t?.heightIn?.toFixed(2)} in)`);
    await shot("camera-schedule-resized");
  } else check(false, "the picked schedule shows its top left grabber");
  await page.keyboard.press("Escape");
}
