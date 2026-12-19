// Flash hunt by film (Nov 9 2026): on each Sheet kind, press every control
// outside the desk (top bar, rail, panes, right panel, dock, status strip) and
// film every painted frame of the press. A flash is counted only where the
// screen ends as it began: pixels that are the same before and after the press
// but differ in a frame between (scripts/flash-still-diff.py). What the press
// means to change (a menu fading in, a pane sliding) is left out by that rule.
//   node scripts/flash-film-sweep.mjs http://localhost:8811/ <out dir> [A1,B1,...] [pane]
// The fourth word opens a left pane first (schedules, typicals, ...), so its
// rows are pressed too. Frames are kept only for presses that flashed.
// PREP=device goes into the Viewport and picks a Device first (the right panel
// of a picked thing); PREP=schedule opens the Camera Schedule's dock first.
import { chromium } from "playwright";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const [base = "http://localhost:8811/", out = "flash-film-sweep", sheetList = "A1,A2,A3,B1,C1,D1,G1,G2,G4,H1,I1,K1,L1,N1,O1,T1", pane = ""] = process.argv.slice(2);
// Sheet tabs are left out too: the presses stay on the Sheet kind under test.
const SKIP = /issue|delete|detach|remove|print|export|download|save|open|new |import|replace|close project|sign|reset|clear|duplicate|add front|place floor|choose|upload|attach|rename|share/i;
const DIFF = fileURLToPath(new URL("./flash-still-diff.py", import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const found = [];
for (const sheet of sheetList.split(",")) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("ERR", sheet, e.message));
  page.on("dialog", (d) => d.dismiss());
  await page.goto(base, { waitUntil: "commit" });
  await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), sheet);
  await page.waitForTimeout(1500);
  if (pane) { await page.evaluate((p) => document.querySelector(`[data-left-panel="${p}"]`)?.click(), pane); await page.waitForTimeout(900); }
  // PREP=device: into the Viewport and a Device picked. Run again before a press when the pick is gone.
  const pickDevice = async () => {
    if (await page.evaluate(() => document.querySelectorAll(".device-mark.is-selected").length)) return;
    await page.keyboard.press("Escape").catch(() => {});
    if ((await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus)) !== "viewport") {
      const vp = await page.locator("[data-viewport]").first().boundingBox();
      await page.mouse.dblclick(vp.x + vp.width * 0.08, vp.y + vp.height * 0.9);
      await page.waitForTimeout(700);
    }
    const at = await page.evaluate(() => {
      const v = document.querySelector("[data-viewport]").getBoundingClientRect();
      const r = [...document.querySelectorAll(".device-mark")].map((n) => n.getBoundingClientRect()).filter((b) => b.x > v.x + 100 && b.y > v.y + 100 && b.right < v.right - 100 && b.bottom < v.bottom - 100)[3];
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    });
    if (at) await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(700);
  };
  if (process.env.PREP === "device") {
    await pickDevice();
    console.log(sheet, "prep: picked", await page.evaluate(() => document.querySelectorAll(".device-mark.is-selected").length));
  }
  if (process.env.PREP === "schedule") {
    await page.evaluate(() => document.querySelector('[data-left-panel="schedules"]')?.click());
    await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelector('[data-open-schedule="camera"]')?.click());
    await page.waitForTimeout(1500);
    console.log(sheet, "prep: grid", await page.evaluate(() => Boolean(document.querySelector("[data-schedule-grid]"))));
  }
  const cdp = await ctx.newCDPSession(page);
  let frames = [];
  let live = false;
  cdp.on("Page.screencastFrame", async (f) => { if (live) frames.push(f.data); await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
  // REGION=right-rail keeps the presses to one region of the app.
  const tag = () => page.evaluate((region) => {
    const out = [];
    const seen = new Map();
    for (const el of document.querySelectorAll("button, select, input[type=checkbox], [role=tab], [role=menuitem], summary")) {
      if (el.closest('[data-region="desk"]') || (region && (!el.closest(`[data-region="${region}"]`) || el.matches("[data-pp-fold], summary"))) || el.hasAttribute("data-sheet-tab") || el.disabled || !el.getClientRects().length) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const label = (el.getAttribute("aria-label") || el.title || el.getAttribute("data-tip") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 50);
      const k = seen.get(label) ?? 0;
      seen.set(label, k + 1);
      const id = `${label}#${k}`;
      el.setAttribute("data-fs", id);
      out.push({ id, label, tag: el.tagName });
    }
    return out;
  }, process.env.REGION ?? "");
  const done = new Set();
  let n = 0;
  for (let guard = 0; guard < 500; guard += 1) {
    if (process.env.PREP === "device") await pickDevice();
    const c = (await tag()).find((item) => !done.has(item.id) && !SKIP.test(item.label));
    if (!c) break;
    done.add(c.id);
    const el = page.locator(`[data-fs="${c.id.replace(/"/g, '\\"')}"]`).first();
    // Rest on it first, so its tooltip is up before the film starts.
    try { await el.hover({ timeout: 1500 }); } catch { continue; }
    await page.waitForTimeout(900);
    const dir = `${out}/${sheet}${pane ? "-" + pane : ""}${process.env.PREP ? "-" + process.env.PREP : ""}/${String(n).padStart(3, "0")}-${c.label.replace(/[^\w]+/g, "-").slice(0, 40)}`;
    mkdirSync(dir, { recursive: true });
    await page.evaluate(() => { window.__p0 = { ...globalThis.__plotPaints }; window.__w0 = (globalThis.__plotPaintWhy ?? []).length; });
    await page.screenshot({ path: `${dir}/start.png` });
    frames = [];
    live = true;
    await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
    await page.waitForTimeout(100);
    try {
      if (c.tag === "SELECT") {
        const opts = await el.evaluate((s) => [...s.options].map((o) => o.value));
        const now = await el.inputValue();
        const other = opts.find((o) => o !== now);
        if (other !== undefined) await el.selectOption(other, { timeout: 1500 });
      } else await el.click({ timeout: 1500 });
    } catch {}
    await page.waitForTimeout(1000);
    live = false;
    await cdp.send("Page.stopScreencast").catch(() => {});
    await page.screenshot({ path: `${dir}/end.png` });
    frames.forEach((data, i) => writeFileSync(`${dir}/f${String(i).padStart(3, "0")}.png`, Buffer.from(data, "base64")));
    n += 1;
    const r = await page.evaluate(() => ({ full: globalThis.__plotPaints.full - window.__p0.full, why: (globalThis.__plotPaintWhy ?? []).slice(window.__w0) }));
    let verdict = "";
    try { verdict = execFileSync("python3", [DIFF, dir], { encoding: "utf8" }).trim(); } catch (e) { verdict = `diff failed ${String(e.message).slice(0, 80)}`; }
    const flashed = /FLASH|MOVE/.test(verdict) || r.full > 0;
    if (flashed) {
      const line = `${sheet}${pane ? "/" + pane : ""} [${c.id}] full ${r.full} ${verdict} ${dir}`;
      found.push(line);
      console.log(line);
      for (const w of r.why) console.log("     why:", w.slice(0, 200));
    } else rmSync(dir, { recursive: true, force: true });
    // Leave whatever it opened, as he would, and let it fade away before the next film.
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(500);
  }
  console.log(sheet, "pressed", n);
  await ctx.close();
}
console.log(`${found.length} presses flashed`);
await browser.close();
