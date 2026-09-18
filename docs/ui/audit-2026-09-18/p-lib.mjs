// Audit driver helpers. Read-only against a running dev server.
import { chromium } from "playwright";
export { clickFirst, ensureOpen, dismissDialogs, onScreen } from "../../../scripts/lib/chrome-doors.mjs";
import { clickFirst as click, ensureOpen as ensure } from "../../../scripts/lib/chrome-doors.mjs";

export const BASE = process.env.PROBE_URL ?? "http://127.0.0.1:5420";
export const SHOTS = "docs/ui/audit-2026-09-18";

export async function open(width = 1440, height = 900) {
  const browser = await chromium
    .launch({ channel: "chrome", headless: true })
    .catch(() => chromium.launch({ headless: true }));
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  return { browser, page, errors };
}

export async function newJob(page, name = "Woodland Park Public Library") {
  await page.waitForSelector("[data-desk='empty']", { timeout: 15000 });
  await page.click("[data-empty-create]");
  await page.fill("#job-folder", `Audit-${Date.now()}`);
  await page.fill("#project-name", name);
  await page.click("#create");
  await page.waitForTimeout(500);
}

export async function addSheet(page, section = "B") {
  const first = await click(page, `[data-add-sheet="${section}"]`);
  if (!first.ok) {
    await ensure(page, '[data-toggle-chrome="sheets"]', ".sheet-popover");
    await click(page, `[data-add-sheet="${section}"]`);
  }
  await page.waitForSelector("[data-desk='sheet']", { timeout: 15000 });
  await page.waitForTimeout(500);
}

export const box = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: +r.x.toFixed(2), y: +r.y.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
  }, sel);

export const cs = (page, sel, props) =>
  page.evaluate(
    ([s, p]) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const c = getComputedStyle(el);
      return Object.fromEntries(p.map((k) => [k, c[k]]));
    },
    [sel, props],
  );

export const camera = (page) =>
  page.evaluate(() => {
    const d = document.querySelector(".desk");
    if (!d) return null;
    return {
      zoom: Number.parseFloat(getComputedStyle(d).getPropertyValue("--desk-zoom")) || 1,
      left: d.scrollLeft,
      top: d.scrollTop,
      sw: d.scrollWidth,
      sh: d.scrollHeight,
      cw: d.clientWidth,
      ch: d.clientHeight,
      focus: d.dataset.focus,
    };
  });

export async function vpPoint(page, dx = 0, dy = 0) {
  const b = await page.locator("[data-viewport]").boundingBox();
  return { x: b.x + b.width / 2 + dx, y: b.y + b.height / 2 + dy };
}

export async function drag(page, from, to, o = {}) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button: o.button ?? "left" });
  if (o.shift) await page.keyboard.down("Shift");
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  if (o.escape) await page.keyboard.press("Escape");
  if (!o.hold) await page.mouse.up({ button: o.button ?? "left" });
  if (o.shift) await page.keyboard.up("Shift");
  await page.waitForTimeout(o.wait ?? 180);
}

export const shapeCount = (page) => page.locator("[data-shape-id], [data-text-shape]").count();

export function log(label, value) {
  console.log(`${label}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
}
