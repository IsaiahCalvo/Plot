import { chromium } from "playwright";
export const BASE = process.env.BASE ?? "http://127.0.0.1:5521";
export const DIR = "/tmp/claude-0/-home-user-Plot/d133591a-8e93-5b8b-a5b6-482118a9600f/scratchpad/w5521/shots";
export async function open(width = 1440, height = 900, o = {}) {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", headless: true });
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.goto(BASE, { waitUntil: "networkidle" });
  return { browser, page, errors, ctx };
}
export const shot = (page, name) => page.screenshot({ path: `${DIR}/${name}.png` });
export function log(l, v) { console.log(`${l}: ${typeof v === "string" ? v : JSON.stringify(v)}`); }
export const wait = (p, ms = 200) => p.waitForTimeout(ms);
export async function openJob(o = {}) {
  const { execSync } = await import("node:child_process");
  const S = "/tmp/claude-0/-home-user-Plot/d133591a-8e93-5b8b-a5b6-482118a9600f/scratchpad/w5521";
  execSync(`cp "${S}/orig/Woodland Park Public Library.plt" "${S}/jobs/Woodland Park Library/"`);
  const r = await open(o.w ?? 1440, o.h ?? 900, o);
  await r.page.waitForSelector("[data-open-path]");
  if (o.touch) await r.page.tap("[data-open-path]"); else await r.page.click("[data-open-path]");
  await r.page.waitForSelector("[data-viewport]", { timeout: 15000 });
  await r.page.waitForTimeout(1200);
  return r;
}
export const state = (page) => page.evaluate(() => {
  const d = document.querySelector("[data-desk]");
  const vis = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length > 0);
  return {
    focus: d?.getAttribute("data-focus"), tool: d?.getAttribute("data-tool"),
    mode: document.querySelector("[data-status-mode]")?.textContent?.trim(),
    selDev: vis("[data-device-id].is-selected,[data-device-id][aria-selected=true],[data-device-id][data-selected]").map((e) => e.dataset.deviceId),
    selShape: vis("[data-shape-id].is-selected,[data-shape-id][data-selected]").map((e) => e.dataset.shapeId),
    handles: vis("[data-handle]").length,
    active: document.activeElement?.tagName + "." + (document.activeElement?.className || "") ,
    hint: document.querySelector(".desk-hint")?.textContent?.trim(),
    undo: vis("[data-history=undo]")[0]?.getAttribute("aria-label"), redo: vis("[data-history=redo]")[0]?.getAttribute("aria-label"),
    toast: document.querySelector(".toast")?.textContent,
  };
});
export const rect = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2) }; }, sel);
// Frame timer: installs rAF counter + longtask observer
export const startFrames = (page) => page.evaluate(() => { window.__f = { t: [], long: [] }; let last = performance.now(); const loop = (n) => { window.__f.t.push(n - last); last = n; if (window.__f) window.__f.raf = requestAnimationFrame(loop); }; window.__f.raf = requestAnimationFrame(loop); try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__f?.long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: false }); } catch {} });
export const stopFrames = (page) => page.evaluate(() => { const f = window.__f; cancelAnimationFrame(f.raf); window.__f = null; const t = f.t.slice(1).sort((a, b) => a - b); const p = (q) => Math.round(t[Math.floor(q * (t.length - 1))] || 0); return { n: t.length, p50: p(0.5), p95: p(0.95), max: Math.round(t[t.length - 1] || 0), long: f.long }; });
export async function timeClick(page, x, y) { const t0 = Date.now(); await page.mouse.click(x, y); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); return Date.now() - t0; }
