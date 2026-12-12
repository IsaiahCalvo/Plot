// Round 5 walk, desk 1440x900: paper-sized text, casing on a Colour aerial, rename, B01 numbers, Door Schedule, Issue.
import { execSync } from "node:child_process";
import { open, openJob, shot, log, wait } from "./lib.mjs";
const JOBS = process.env.R5_JOBS;
execSync(`cp "${process.env.R5_DEMO}" "${JOBS}/Demo Office/Demo Office.plt" && rm -f "${JOBS}/Demo Office/"*.pdf`);
const { browser, page, errors } = await open(1440, 900);
await openJob(page, "Demo Office");
await page.click('[data-sheet-tab="B2"]'); await wait(page, 1200);
const texts = () => page.evaluate(() => [...document.querySelectorAll(".shape-text")].map((n) => {
  const body = n.querySelector(".shape-text-body"); const b = n.getBoundingClientRect(); const t = body.getBoundingClientRect();
  return { text: body.textContent.slice(0, 18), box: [Math.round(b.width), Math.round(b.height)], words: [Math.round(t.width), Math.round(t.height)], fits: t.bottom <= b.bottom + 0.5 && t.right <= b.right + 0.5, font: getComputedStyle(body).fontSize };
}));
log("tabs", await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.textContent)));
log("text at Fit", await texts());
await shot(page, "01-site-plan-fit-1440");
// Viewport mode: double-click the plan.
const vp = await page.evaluate(() => { const b = document.querySelector("[data-viewport]").getBoundingClientRect(); return { x: b.x + b.width * 0.55, y: b.y + b.height * 0.85 }; });
await page.mouse.dblclick(vp.x, vp.y); await wait(page, 700);
log("text in Viewport mode", await texts());
await shot(page, "02-viewport-mode-1440");
// The walled room on the roof, zoomed: casing on walls, door, Zone edge and the desk.
const room = await page.evaluate(() => { const z = document.querySelector(".zone-fill").getBoundingClientRect(); return { x: z.x + z.width / 2, y: z.y + z.height / 2 }; });
await page.mouse.move(room.x, room.y);
await page.keyboard.down("Control"); for (let i = 0; i < 6; i += 1) { await page.mouse.wheel(0, -120); await wait(page, 60); } await page.keyboard.up("Control"); await wait(page, 700);
log("casing groups", await page.evaluate(() => document.querySelectorAll(".plan-casing-plain, .plan-casing").length));
await shot(page, "06-casing-room-1440");
await page.keyboard.down("Control"); for (let i = 0; i < 6; i += 1) { await page.mouse.wheel(0, 120); await wait(page, 60); } await page.keyboard.up("Control"); await wait(page, 700);
// Zoom about the callout: Ctrl+wheel.
const callout = await page.evaluate(() => { const n = [...document.querySelectorAll(".shape-text")].find((e) => e.textContent.startsWith("Main")); const b = n.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
await page.mouse.move(callout.x, callout.y);
await page.keyboard.down("Control"); for (let i = 0; i < 5; i += 1) { await page.mouse.wheel(0, -120); await wait(page, 60); } await page.keyboard.up("Control"); await wait(page, 600);
log("text zoomed in", await texts());
await shot(page, "03-text-zoomed-1440");
// Type more words into the callout: the box grows as he types.
const c2 = await page.evaluate(() => { const n = [...document.querySelectorAll(".shape-text")].find((e) => e.textContent.startsWith("Main")); const b = n.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
await page.mouse.dblclick(c2.x, c2.y); await wait(page, 400);
await page.keyboard.press("End"); await page.keyboard.type(". Pull a second cable to the gate intercom for the night shift."); await wait(page, 300);
log("editor while typing", await page.evaluate(() => { const n = document.querySelector("[data-text-editor]"); const f = n?.querySelector("textarea"); return n ? { box: Math.round(n.getBoundingClientRect().height), field: f.scrollHeight, clip: f.scrollHeight > f.clientHeight + 1 } : null; }));
await shot(page, "04-typing-grows-1440");
await page.keyboard.press("Escape"); await wait(page, 700);
log("after typing", await texts());
await shot(page, "05-typed-kept-1440");
await page.keyboard.press("Escape"); await wait(page, 300);
await page.keyboard.press("Escape"); await wait(page, 300);
// Rename B02 from its tab: double-click, type, Enter.
await page.mouse.dblclick(...Object.values(await page.evaluate(() => { const b = document.querySelector('[data-sheet-tab="B2"]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }))); await wait(page, 300);
log("rename field", await page.evaluate(() => { const i = document.querySelector("[data-sheet-rename]"); return i ? { value: i.value, focused: document.activeElement === i } : null; }));
await page.keyboard.type("Site Plan North"); await wait(page, 150);
await shot(page, "07-rename-tab-1440", { x: 44, y: 0, width: 520, height: 60 });
await page.keyboard.press("Enter"); await wait(page, 700);
const named = () => page.evaluate(() => ({ tip: document.querySelector('[data-sheet-tab="B2"]')?.getAttribute("data-tip"), panel: document.querySelector('[data-pp-edit="sheet-name"]')?.value, titleBlock: [...document.querySelectorAll("[data-title-field], .val")].map((n) => n.textContent.trim()).filter((t) => t.includes("North") || t === "B02") }));
log("after tab rename", await named());
// Esc leaves a rename as it was.
await page.mouse.dblclick(...Object.values(await page.evaluate(() => { const b = document.querySelector('[data-sheet-tab="B2"]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }))); await wait(page, 300);
await page.keyboard.type("Throw away"); await page.keyboard.press("Escape"); await wait(page, 500);
log("after Esc", await named());
// The right panel's Name, then Ctrl+Z back to the tab rename.
await page.click('[data-pp-edit="sheet-name"]'); await page.keyboard.press("Control+a"); await page.keyboard.type("Parking and Roof"); await page.keyboard.press("Enter"); await wait(page, 700);
log("after panel rename", await named());
await shot(page, "08-renamed-panel-1440");
await page.keyboard.press("Escape"); await page.click("[data-desk]", { position: { x: 5, y: 5 } }).catch(() => {}); await page.keyboard.press("Control+z"); await wait(page, 600);
log("after Ctrl+Z", await named());
// Door Schedule on B01: the door with its reader, contact and push button.
await page.click('[aria-label="Schedules"]'); await wait(page, 300);
await page.locator('[data-open-schedule="door"]').click(); await wait(page, 1500);
log("door rows", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent).join(" | "))));
await shot(page, "09-door-schedule-1440");
await page.keyboard.press("Escape");
// Issue the set: the PDF lands next to the job.
await page.getByRole("button", { name: "Issue", exact: true }).click(); await wait(page, 600);
await page.click("[data-print-confirm]"); await wait(page, 6000);
log("toast", await page.evaluate(() => document.querySelector(".toast")?.textContent ?? ""));
log("errors", errors);
await browser.close();
