// Bughunt 8 shared pieces: open a job from the dev server's jobs root, read the saved PLT from disk,
// pick Devices on the plan, and time frames while the mouse works.
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

export function readJob(file) {
  const raw = readFileSync(file);
  const text = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw).toString("utf8") : raw.toString("utf8");
  const parsed = JSON.parse(text);
  return parsed.document ?? parsed;
}

export function jobPaths(root, folder, name) {
  return { file: path.join(root, folder, `${name}.plt`), url: `/?plot=${encodeURIComponent(`${folder}/${name}.plt`)}` };
}

/** Wait until the PLT on disk passes `done`, polling. */
export async function waitDisk(file, done, ms = 8000) {
  const until = Date.now() + ms;
  let doc = readJob(file);
  while (!done(doc) && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 250));
    doc = readJob(file);
  }
  return doc;
}

export const byName = (doc, name) => doc.devices.find((d) => d.name === name);

export async function enterViewport(page) {
  if (await page.locator(".app.is-viewport-mode, [data-mode='viewport']").count()) return;
  const box = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(box.x + 30, box.y + box.height - 30);
  await page.waitForTimeout(400);
}

export async function pick(page, id, add = false) {
  const el = page.locator(`.device-mark[data-device-id="${id}"], [data-device-id="${id}"]`).first();
  await el.click({ force: true, modifiers: add ? ["Shift"] : [] });
  await page.waitForTimeout(250);
}

/** Frame times (ms) while `work` runs: the worst and the 95th percentile. */
export async function frames(page, work) {
  await page.evaluate(() => {
    const w = window;
    w.__bh8 = [];
    let last = performance.now();
    const tick = (t) => { w.__bh8.push(t - last); last = t; if (w.__bh8on) requestAnimationFrame(tick); };
    w.__bh8on = true;
    requestAnimationFrame(tick);
  });
  const t0 = Date.now();
  await work();
  const wall = Date.now() - t0;
  const list = await page.evaluate(() => { window.__bh8on = false; return window.__bh8.slice(1); });
  const sorted = [...list].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  return { frames: list.length, worst: Math.round(sorted.at(-1) ?? 0), p95: Math.round(p95), wall };
}
