import { openJob, shot, log, wait, state } from "./lib.mjs";
const { browser, page, errors, ctx } = await openJob();
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://127.0.0.1:5502" });
const card = () => page.evaluate(() => [...document.querySelectorAll("[data-schedule-field],[data-patching-field]")].filter(e => e.getClientRects().length).length);
const cur = () => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}:${a.dataset?.scheduleField || a.dataset?.patchingField || a.className}:${a.dataset?.deviceId?.slice(0, 6) || ""}=${a.value ?? ""}` : null; });
const vals = () => page.evaluate(() => [...document.querySelectorAll("input[data-schedule-field], [data-patching-field]")].slice(0, 4).map(e => e.value));
await page.click('[data-toggle-chrome="schedules"], [aria-label="Schedules"]'); await wait(page, 300);
await page.click("[data-open-schedule]"); await wait(page, 500);
const inputs = () => page.$$("input[data-schedule-field]");
let f = await inputs();
await f[0].click(); await page.keyboard.type("ABC"); await page.keyboard.press("Enter"); await wait(page, 400);
log("Enter commit", { cur: await cur(), vals: await vals(), card: await card(), undo: (await state(page)).undo });
await page.keyboard.press("Control+z"); await wait(page, 400);
log("ctrl+z after enter", { cur: await cur(), vals: await vals(), card: await card() });
await shot(page, "p13-after-undo");
f = await inputs();
if (!f.length) { await page.click("[data-open-schedule]"); await wait(page, 500); f = await inputs(); log("reopened", await vals()); }
// Ctrl+Z inside input while typing
await f[1].click(); await page.keyboard.type("XYZ"); await page.keyboard.press("Control+z"); await wait(page, 300);
log("ctrl+z inside input", { cur: await cur(), vals: await vals(), card: await card() });
await page.keyboard.press("Escape"); await wait(page, 300);
log("esc in input", { cur: await cur(), vals: await vals(), card: await card() });
// Paste TSV
f = await inputs();
await page.evaluate(() => navigator.clipboard.writeText("A1\tB1\nA2\tB2\nA3\tB3"));
await f[2].click(); await page.keyboard.press("Control+v"); await page.keyboard.press("Tab"); await wait(page, 400);
log("paste TSV", { vals: await vals(), card: await card() });
await shot(page, "p13-paste");
// Paste dialog
await page.evaluate(() => { const b = document.querySelector("[data-paste-schedule]"); b?.click(); });
await wait(page, 400);
log("paste dialog", await page.evaluate(() => document.querySelector("[data-schedule-paste-dialog]")?.innerText.replace(/\n+/g, " | ")));
await shot(page, "p13-paste-dialog");
await page.keyboard.press("Escape"); await wait(page, 300);
log("esc paste dialog", await page.evaluate(() => !!document.querySelector("[data-schedule-paste-dialog]")));
// header sort
const heads = await page.$$("th");
const hs = []; for (const h of heads) { if (await h.isVisible()) hs.push(h); }
const rows = () => page.evaluate(() => [...document.querySelectorAll("tbody tr")].filter(r => r.getClientRects().length).slice(0, 4).map(r => r.innerText.replace(/\s+/g, " ").slice(0, 20)));
const b0 = await rows();
for (const h of hs) { const t = await h.innerText(); if (t === "Description") { await h.click(); await wait(page, 300); } }
log("sort by Description click", { b0, after: await rows() });
// Escape on card (focus on body)
await page.mouse.click(700, 180); await wait(page, 300);
log("click canvas while card open", { card: await card(), st: (await state(page)).focus });
await page.keyboard.press("Escape"); await wait(page, 300);
log("esc", { card: await card() });
log("errors", errors);
await browser.close();
