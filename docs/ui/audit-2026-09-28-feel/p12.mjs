import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors, ctx } = await openJob();
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://127.0.0.1:5502" });
await page.click('[data-toggle-chrome="schedules"], [aria-label="Schedules"]'); await wait(page, 400);
log("schedule list", await page.evaluate(() => [...document.querySelectorAll("[data-open-schedule]")].map(e => e.dataset.openSchedule + ":" + e.innerText.replace(/\n/g, " "))));
await page.click("[data-open-schedule]"); await wait(page, 600);
await shot(page, "p12-schedule");
const info = await page.evaluate(() => { const f = [...document.querySelectorAll("[data-schedule-field],[data-patching-field]")]; return { n: f.length, first: f.slice(0, 4).map(e => e.tagName + ":" + (e.dataset.scheduleField || e.dataset.patchingField) + "=" + e.value), heads: [...document.querySelectorAll(".sc-card th, [data-schedule] th, table th")].filter(e=>e.getClientRects().length).map(e => e.innerText + (e.querySelector("button") ? "[btn]" : "")) }; });
log("fields", info);
const fields = await page.$$("[data-schedule-field]:not(select), [data-patching-field]");
const f0 = fields[0];
await f0.click(); await wait(page, 100);
const cur = () => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}:${a.dataset?.scheduleField || a.dataset?.patchingField || a.className}:${a.dataset?.deviceId?.slice(0, 6) || ""}=${a.value ?? ""}` : null; });
log("focus f0", await cur());
await page.keyboard.type("TEST1"); await page.keyboard.press("Tab"); await wait(page, 400);
log("after Tab", await cur());
await page.keyboard.type("X"); await page.keyboard.press("Enter"); await wait(page, 400);
log("after Enter", await cur());
await page.keyboard.press("ArrowDown"); await wait(page, 200);
log("after ArrowDown", await cur());
// click first field again, arrow down
const fs2 = await page.$$("[data-schedule-field]:not(select), [data-patching-field]");
await fs2[0].click(); await page.keyboard.press("ArrowDown"); await wait(page, 200);
log("ArrowDown from cell", await cur());
await page.keyboard.press("Enter"); await wait(page, 300);
log("Enter from cell", await cur());
// type into non-focused cell? Excel: select cell, typing replaces
await shot(page, "p12-after-typing");
// was the value kept? undo?
log("undo label", (await state(page)).undo);
await page.keyboard.press("Control+z"); await wait(page, 400);
log("after ctrl+z (focus body)", { u: (await state(page)).undo, v: await page.evaluate(() => document.querySelector("[data-schedule-field]:not(select), [data-patching-field]")?.value) });
// paste multi-row TSV into a cell
await page.evaluate(() => navigator.clipboard.writeText("A1\tB1\nA2\tB2\nA3\tB3"));
const fs3 = await page.$$("[data-schedule-field]:not(select), [data-patching-field]");
await fs3[0].click(); await page.keyboard.press("Control+a"); await page.keyboard.press("Control+v"); await wait(page, 400);
log("paste TSV into cell", await page.evaluate(() => [...document.querySelectorAll("[data-schedule-field]:not(select), [data-patching-field]")].slice(0, 6).map(e => e.value)));
await shot(page, "p12-paste");
// sort by clicking header
const th = await page.$$("th"); 
if (th[1]) { const before = await page.evaluate(() => [...document.querySelectorAll("tbody tr")].slice(0, 5).map(r => r.innerText.split("\n")[0])); await th[1].click(); await wait(page, 300); log("sort click", { before, after: await page.evaluate(() => [...document.querySelectorAll("tbody tr")].slice(0, 5).map(r => r.innerText.split("\n")[0])) }); }
// Escape closes card? restores?
await page.keyboard.press("Escape"); await wait(page, 300);
log("esc", await page.evaluate(() => !!document.querySelector(".sc-card, [data-schedule-card]")?.getClientRects().length));
log("errors", errors);
await browser.close();
