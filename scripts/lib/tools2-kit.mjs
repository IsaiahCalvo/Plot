// Shared pieces of the Tools 2 walk (`scripts/tools2-walk.mjs`): picking a
// Device in Viewport mode, putting a Typical on it, reading the panel and the
// coverage layer, all the way Isaiah would in the browser.
import { readJob } from "./pathways-kit.mjs";
import { panelText } from "./tools-checks.mjs";

export { panelText, readJob };

export const settle = (page, ms = 300) => page.waitForTimeout(ms);

/** Viewport mode on B1: double-click empty plan, so Devices pick on a click. */
export async function enterViewport(page) {
  const box = await page.locator("[data-viewport]").boundingBox();
  if (await page.locator(".viewport-hit.is-live").count()) return;
  await page.mouse.dblclick(box.x + box.width * 0.93, box.y + box.height * 0.08);
  await settle(page, 400);
}

/** A Device's glyph center on screen. */
export async function markCenter(page, tag) {
  const box = await page.locator(`.device-mark[aria-label^="${tag},"]`).first().boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

export async function pick(page, tag) {
  await page.keyboard.press("Escape");
  await enterViewport(page);
  const at = await markCenter(page, tag);
  if (!at) return false;
  await page.mouse.click(at.x, at.y);
  await settle(page);
  return (await page.locator("[data-pp-sect='selection']").count()) > 0;
}

/** Put the Typical whose option starts with `code` on the picked Device. */
export async function putTypical(page, tag, code) {
  if (!(await pick(page, tag))) return null;
  const select = page.locator("[data-link-select='typical']").first();
  const value = await select.evaluate((s, c) => [...s.options].find((o) => new RegExp(`^${c}\\b`).test(o.textContent.trim()))?.value ?? null, code);
  if (value) await select.selectOption(value);
  await settle(page, 500);
  return value;
}

/** Type into a panel field by its data-pp-edit and press Enter. */
export async function typeField(page, edit, text) {
  const field = page.locator(`[data-pp-edit="${edit}"]`).first();
  await field.fill(text);
  await field.press("Enter");
  await settle(page, 400);
}

export function coverageFacts(page) {
  return page.evaluate(() => ({
    shapes: [...document.querySelectorAll("[data-range-layer] .range-shape")].map((n) => ({ device: n.getAttribute("data-range-device"), beam: n.classList.contains("is-beam") })),
    misses: [...document.querySelectorAll("[data-range-layer] [data-range-miss]")].map((n) => n.querySelector("title")?.textContent ?? ""),
    handle: document.querySelectorAll("[data-range-handle]").length,
  }));
}

/** The circle's center against the Device's glyph center, in screen px (two cameras: both ride the plan). */
export function circleOffset(page, deviceId) {
  return page.evaluate((id) => {
    const path = document.querySelector(`[data-range-device="${CSS.escape(id)}"]`);
    const mark = document.querySelector(`.device-mark[data-device-id="${CSS.escape(id)}"]`);
    if (!path || !mark) return null;
    const box = path.getBoundingClientRect();
    const m = mark.getBoundingClientRect();
    return { dx: Math.abs(box.left + box.width / 2 - (m.left + m.width / 2)), dy: Math.abs(box.top + box.height / 2 - (m.top + m.height / 2)), w: box.width };
  }, deviceId);
}

export function deviceOf(file, tag) {
  return readJob(file).devices.find((device) => device.name === tag);
}

/** Wait until the saved job says what we want, or return what it says. */
export async function waitDevice(file, tag, done, ms = 5000) {
  const until = Date.now() + ms;
  let device = deviceOf(file, tag);
  while (!done(device) && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 150));
    device = deviceOf(file, tag);
  }
  return device;
}

/** Copy Typicals from the library into the job through the Typicals pane, then close it. */
export async function copyFromLibrary(page, ids) {
  await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
  await settle(page, 300);
  const lib = page.locator("details[data-ty-fold=library]");
  if (!(await lib.evaluate((el) => el.open))) await page.click("details[data-ty-fold=library] > summary");
  await settle(page, 200);
  for (const id of ids) {
    const add = page.locator(`[data-ty-copy="${id}"]`);
    if (await add.isEnabled()) await add.click();
    await settle(page, 300);
  }
  await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
  await settle(page, 300);
}

export async function issueText(page) {
  await page.mouse.move(5, 5);
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-set-list]", { timeout: 5000 }).catch(() => {});
  const text = ((await page.textContent("[data-print-set-list]").catch(() => "")) ?? "").replace(/\s+/g, " ");
  return text;
}
