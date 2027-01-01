// Build walk, phone 390x844 touch: open Maple on B1 with a Schedule left open, Find C-2-04, read its card,
// fix its description, tap marker 4 for the note, long-press for Info / Move / Delete.
import { open, shot, log, wait, S } from "./lib.mjs";
import { execSync } from "node:child_process";
execSync(`rm -rf "${S}/wf-jobs/Maple Ave School" && cp -r "${S}/maple-dup" "${S}/wf-jobs/Maple Ave School"`);
const { browser, page, errors } = await open(390, 844, { touch: true });
let taps = 0;
const tap = async (sel) => { taps++; await page.tap(sel); await wait(page, 450); };
await tap('[data-open-path*="Maple"]'); await page.waitForSelector("[data-viewport]"); await wait(page, 1200);
log("schedule card on open", await page.locator(".schedule-card").count());
await shot(page, "p1-open");
await tap('.phone-bottom [data-open-find]');
await page.keyboard.type("c204"); await wait(page, 300);
log("hits", await page.evaluate(() => [...document.querySelectorAll(".find-hit")].map((e) => e.innerText.replace(/\n/g, " "))));
await shot(page, "p2-find");
await tap(".find-hit >> nth=0"); await wait(page, 500);
const card = () => page.evaluate(() => document.querySelector("[data-device-card]")?.innerText.replace(/\n+/g, " | ") ?? "none");
log("card", await card());
log("chip", await page.evaluate(() => document.querySelector(".phone-chip b")?.textContent));
log("mark in view", await page.evaluate(() => { const m = [...document.querySelectorAll(".device-mark")].find((e) => e.textContent.trim() === "C-2-04"); const r = m?.getBoundingClientRect(); const c = document.querySelector("[data-device-card]")?.getBoundingClientRect(); return r ? { x: Math.round(r.x), y: Math.round(r.y), cardTop: Math.round(c?.top ?? 0) } : null; }));
await shot(page, "p3-card");
await tap('[data-dc-field="description"]');
await page.keyboard.type("PTZ over loading dock");
await page.keyboard.press("Enter"); await wait(page, 700);
log("toast", await page.evaluate(() => document.querySelector(".toast")?.textContent ?? ""));
log("card after edit", await card());
await shot(page, "p4-edited");
await tap("[data-dc-close]");
const marker = await page.evaluate(() => [...document.querySelectorAll("[data-marker-id]")].map((e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }).find((b) => b.x > 0 && b.x < 390 && b.y > 60 && b.y < 700));
if (marker) { taps++; await page.touchscreen.tap(marker.x, marker.y); await wait(page, 600); }
log("note card", await card());
await shot(page, "p5-note");
await page.evaluate(() => document.querySelector("[data-dc-close]")?.click()); await wait(page, 200);
const d = await page.evaluate(() => { const e = [...document.querySelectorAll(".device-mark")].find((x) => x.textContent.trim() === "C-2-03"); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
const cdp = await page.context().newCDPSession(page);
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: d.x, y: d.y }] }); await wait(page, 800);
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await wait(page, 600);
log("long-press menu", await page.evaluate(() => [...document.querySelectorAll("[data-canvas-menu]")].map((e) => e.innerText.replace(/\n/g, " | "))));
await shot(page, "p6-longpress");
const info = page.locator('[data-canvas-item="info"]');
if (await info.count()) { await info.tap(); await wait(page, 400); log("info card", await card()); }
log("taps", taps);
log("errors", errors);
await browser.close();
