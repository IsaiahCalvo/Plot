// W1 step 5: drop 20 Devices of mixed types, the way Isaiah would (drag from the Stencil).
import { open, shot, log, wait, click, clickXY, drag, type, key, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
const T = t0();
const plan = [["Camera", 8], ["Card reader", 4], ["Door contact", 4], ["Motion", 2], ["Wireless AP", 1], ["Access panel", 1]];
const spots = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) spots.push({ x: 480 + c * 100, y: 260 + r * 90 });
let i = 0; let reopen = 0; let searched = 0; let scrolls = 0; const trail = [];
const tileVisible = (name) => page.evaluate((n) => { const t = [...document.querySelectorAll(".tile[data-block-id]")].find((e) => e.getClientRects().length && e.innerText.split("\n")[0].trim() === n); if (!t) return null; const r = t.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, inView: r.bottom < innerHeight - 10 && r.top > 0 }; }, name);
for (const [name, n] of plan) {
  for (let k = 0; k < n; k++) {
    let tile = await tileVisible(name);
    if (!tile) { // a filtered search hides the tile: clear the search box (a person would)
      const q = page.locator('input[type=search]:visible').first();
      if (await q.count() && (await q.inputValue())) { tally.clicks++; await q.click(); await key(page, "Control+a"); await key(page, "Backspace"); await wait(page, 200); tile = await tileVisible(name); }
      if (!tile) { await click(page, '[aria-label="Stencil"]'); reopen++; await wait(page, 300); tile = await tileVisible(name); }
    }
    if (tile && !tile.inView) { // scroll the panel like a person would, or search
      (tally.clicks++, await page.locator('input[type=search]:visible').first().click()); await key(page, "Control+a"); await type(page, name); searched++; await wait(page, 200); tile = await tileVisible(name);
    }
    if (!tile) { trail.push(`${name}: tile not found`); continue; }
    const s = spots[i++];
    await drag(page, tile, s, 12); await wait(page, 350);
    const status = await page.evaluate(() => document.querySelector(".toast, [data-status-line], .status-line")?.textContent?.trim());
    trail.push(`${name} -> ${status || "?"} (stencil open after: ${!!(await tileVisible(name))})`);
  }
}
await shot(page, "w1g-20-devices");
log("trail", trail);
log("devices on plan", await page.evaluate(() => [...document.querySelectorAll("[data-device-id]")].map((e) => e.textContent.trim()).filter(Boolean)));
log("stencil reopened", reopen); log("searched", searched);
log("tally", tally); log("time", secs(T)); log("errors", errors);
await browser.close();
const { execSync } = await import("node:child_process"); const { S } = await import("./lib.mjs");
execSync(`rm -rf "${S}/maple-20" && cp -r "${S}/wf-jobs/Maple Ave School" "${S}/maple-20"`);
