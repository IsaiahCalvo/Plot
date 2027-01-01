// Shared helpers for the workflow audit probes. Run from the repo root: node docs/ui/audit-2026-09-28-workflow/wN.mjs
import { chromium } from "playwright";
export const BASE = "http://127.0.0.1:5542";
export const DIR = "docs/ui/build-v3/workflow-b";
export const S = "/tmp/claude-0/-home-user-Plot/d133591a-8e93-5b8b-a5b6-482118a9600f/scratchpad/wb";
export const PDF = "/home/user/Plot/scripts/demo/demo-floor-plan.pdf";
// Click / key counter: every probe gesture goes through these so the tally is honest.
export const tally = { clicks: 0, keys: 0, typed: 0, drags: 0, waits: [] };
export async function open(width = 1440, height = 900, o = {}) {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", headless: true });
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message) + " @ " + String(e.stack).split("\n").slice(1, 4).join(" <- ")));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  page.on("dialog", (d) => { errors.push("native dialog: " + d.type() + " " + d.message()); d.accept().catch(() => {}); });
  await page.goto(BASE, { waitUntil: "networkidle" });
  return { browser, page, errors, ctx };
}
export const shot = (page, name) => page.screenshot({ path: `${DIR}/${name}.png` });
export function log(l, v) { console.log(`${l}: ${typeof v === "string" ? v : JSON.stringify(v)}`); }
export const wait = (p, ms = 200) => p.waitForTimeout(ms);
export async function click(page, sel, o = {}) { tally.clicks++; await page.click(sel, o); }
export async function clickXY(page, x, y, o = {}) { tally.clicks += o.clickCount ?? 1; await page.mouse.click(x, y, o); }
export async function key(page, k) { tally.keys++; await page.keyboard.press(k); }
export async function type(page, t) { tally.typed += t.length; await page.keyboard.type(t); }
export async function drag(page, a, b, steps = 8) { tally.drags++; await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps }); await page.mouse.up(); }
export const visibleText = (page) => page.evaluate(() => document.body.innerText);
export const rect = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2) }; }, sel);
export const buttons = (page) => page.evaluate(() => [...document.querySelectorAll("button,[role=button],a,input,select,[role=menuitem]")].filter((e) => e.getClientRects().length).map((e) => (e.getAttribute("aria-label") || e.innerText || e.value || e.title || e.tagName).trim().replace(/\s+/g, " ").slice(0, 40)).filter(Boolean));
export function freshJobs(name = "wf-jobs") {
  return import("node:child_process").then(({ execSync }) => { execSync(`rm -rf "${S}/${name}"/* && cp -r "${S}/jobs/Woodland Park Library" "${S}/${name}/"`); });
}
export async function openJob(o = {}) {
  const r = await open(o.w ?? 1440, o.h ?? 900, o);
  await r.page.waitForSelector("[data-open-path]");
  if (o.touch) await r.page.tap("[data-open-path]"); else await r.page.click("[data-open-path]");
  await r.page.waitForSelector("[data-viewport]", { timeout: 15000 });
  await r.page.waitForTimeout(1200);
  return r;
}
export const t0 = () => Date.now();
export const secs = (t) => ((Date.now() - t) / 1000).toFixed(1) + "s";
