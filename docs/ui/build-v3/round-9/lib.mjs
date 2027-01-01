// Round 9 walk helpers. Run from the worktree root with the dev server on BASE and
// PLOT_JOBS_ROOT set to ROOT (a fresh temp folder; never the real jobs root).
import { readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

export const BASE = process.env.PLOT_BASE ?? "http://127.0.0.1:5991";
export const ROOT = process.env.PLOT_JOBS_ROOT;
export const DIR = "docs/ui/build-v3/round-9";
if (!ROOT) throw new Error("Set PLOT_JOBS_ROOT to the walk's temp jobs root");

export const results = [];
export function check(label, ok, detail = "") {
  results.push({ label, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
}

export async function open(width, height, o = {}) {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", headless: true });
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: o.touch ? 2 : 1, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errors.push("console: " + m.text()); });
  page.on("dialog", (d) => d.accept().catch(() => {}));
  await page.goto(BASE, { waitUntil: "networkidle" });
  return { browser, page, errors };
}

export async function openJob(page, name) {
  // A reload lands back on the job it was on.
  await page.waitForSelector("[data-open-path], [data-viewport]");
  if (await page.locator("[data-viewport]").count()) { await page.waitForTimeout(1500); return; }
  const target = page.locator(`[data-open-path*="${name}"]`).first();
  await target.click();
  await page.waitForSelector("[data-viewport]", { timeout: 20000 });
  await page.waitForTimeout(1500);
}

export const shot = (page, name) => page.screenshot({ path: `${DIR}/${name}.png` });
export const wait = (page, ms = 250) => page.waitForTimeout(ms);
export const readJob = (name) => JSON.parse(readFileSync(path.join(ROOT, name, `${name}.plt`), "utf8"));
export const tags = (name) => readJob(name).devices.map((d) => d.name);

export async function saved(page) {
  await page.waitForFunction(() => document.querySelector("[data-save-state]")?.textContent?.includes("Saved"), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
}

export const deviceTags = (page) => page.evaluate(() => [...new Set([...document.querySelectorAll("[data-device-id][aria-label]")].map((n) => n.getAttribute("aria-label").split(",")[0]).filter((t) => /^[A-Z]+-\d+-\d+$/.test(t)))].sort());
export const mark = (page, tag) => page.locator(`[data-device-id][aria-label^="${tag},"]`).first();

/** Client point of a spot in Viewport inches, from the frame's box (paper at the current zoom). */
export async function viewportPoint(page, xIn, yIn) {
  const box = await page.locator("[data-viewport]").boundingBox();
  const k = box.width / 32.6;
  return { x: box.x + xIn * k, y: box.y + yIn * k };
}

/** The Zone tags the desk drew: name, and its anchor in Viewport inches. */
export const zoneTags = (page) => page.evaluate(() => {
  const svg = document.querySelector("[data-shape-layer]");
  const px = svg ? svg.viewBox.baseVal.width / 32.6 : 96;
  return [...document.querySelectorAll(".zone-tag .zone-name")].map((t) => ({ name: t.textContent, xIn: +(Number(t.getAttribute("x")) / px).toFixed(2) }));
});

export async function deleteHighest(page, tag) {
  // A left panel laid over the canvas (1024) would take the click: shut it first.
  const openPanel = page.locator('[data-left-panel][aria-pressed="true"] >> visible=true');
  if ((await page.viewportSize()).width < 1300 && (await openPanel.count())) { await openPanel.first().click(); await page.waitForTimeout(300); }
  await mark(page, tag).click({ force: true });
  await wait(page, 200);
  await page.keyboard.press("Delete");
  await wait(page, 400);
  const gap = page.locator('[data-delete-mode="gap"] >> visible=true');
  if (await gap.count()) { await gap.first().click(); await wait(page, 400); }
}

/** Arm the Camera tile and drop one at a Viewport spot, then Esc. */
export async function dropCamera(page, xIn, yIn) {
  if (!(await page.locator('.tile[data-block-id="block-c"] >> visible=true').count())) {
    await page.locator('[data-left-panel="stencil"] >> visible=true').first().click();
    await page.waitForTimeout(400);
  }
  await page.locator('.tile[data-block-id="block-c"] >> visible=true').first().click();
  const p = await viewportPoint(page, xIn, yIn);
  await page.mouse.click(p.x, p.y);
  await wait(page, 400);
  await page.keyboard.press("Escape");
  await wait(page, 200);
}

/** pdf.js in Node: the page's words. */
export async function pdfWords(bytes) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const out = [];
  for (let i = 1; i <= pdf.numPages; i += 1) {
    const content = await (await pdf.getPage(i)).getTextContent();
    out.push(content.items.map((item) => item.str).filter((s) => s.trim()));
  }
  await pdf.destroy();
  return out;
}
export const count = (words, w) => words.filter((s) => s === w).length;
