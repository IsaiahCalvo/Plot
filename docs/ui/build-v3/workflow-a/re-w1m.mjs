// Re-run of the audit probe w1m.mjs against the fixed build.
// W1 step 7b: fill the title block and revision row 1 with Tab, then Issue.
import { open, shot, log, wait, click, clickXY, type, key, tally, t0, secs, visibleText } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.keyboard.press("Escape"); await wait(page, 150); await page.keyboard.press("Escape"); await page.keyboard.press("Control+0"); await wait(page, 500);
const T = t0();
const f = await page.evaluate(() => { const e = document.querySelector('[data-title-block] [data-field="systemsDescription"]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await clickXY(page, f.x, f.y, { clickCount: 2 }); await wait(page, 500);
await type(page, "Security and Access Control");
const cur = () => page.evaluate(() => document.activeElement?.dataset?.field);
const fill = { projectName: "Maple Avenue Elementary School", site: "Maple Ave School", address: "120 Maple Ave, Hackensack NJ", drawingTitle: "First Floor Security Plan", "revision-0-number": "0", "revision-0-date": "09/28/26", "revision-0-description": "Issued for review", "revision-0-by": "IC" };
const readOnlyStops = [];
let guard = 0;
while (Object.keys(fill).length && guard++ < 30) {
  await key(page, "Tab"); await wait(page, 100);
  const name = await cur();
  if (fill[name] !== undefined) { await key(page, "Control+a"); await type(page, fill[name]); delete fill[name]; }
  else readOnlyStops.push(name);
}
log("Tab stops that were not needed", readOnlyStops);
await shot(page, "re-w1m-1-filled");
await key(page, "Escape"); await wait(page, 600);
log("tb text", (await page.evaluate(() => document.querySelector("[data-title-block]")?.innerText.replace(/\n/g, " | "))).slice(0, 600));
log("tb tally", { ...tally }); log("tb time", secs(T));
const T2 = t0(); const c0 = tally.clicks;
await click(page, 'button:has-text("Issue")'); await wait(page, 800);
await shot(page, "re-w1m-2-issue-dialog");
log("issue dialog", await page.evaluate(() => [...document.querySelectorAll("dialog,[role=dialog],.dialog,.popover,.issue")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | ")).join(" || ")));
log("errors", errors);
await browser.close();
const { execSync } = await import("node:child_process"); const { S } = await import("./lib.mjs");
execSync(`rm -rf "${S}/re-maple-tb" && cp -r "${S}/wf-jobs/Maple Ave School" "${S}/re-maple-tb"`);
