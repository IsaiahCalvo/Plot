// W1 step 3-4: place the floor-plan PDF, then find Calibrate.
import { open, shot, log, wait, buttons, visibleText, click, clickXY, type, key, tally, t0, secs, PDF } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 1500);
let T = t0();
const [chooser] = await Promise.all([page.waitForEvent("filechooser", { timeout: 5000 }).catch(() => null), (tally.clicks++, page.getByText('Place floor plan', { exact: true }).last().click())]);
log("filechooser opened by button", !!chooser);
if (chooser) await chooser.setFiles(PDF); else await page.setInputFiles('input[type=file][aria-label="Place floor plan"]', PDF);
await wait(page, 3000);
log("place time", secs(T));
await shot(page, "w1d-placed");
log("text", (await visibleText(page)).slice(0, 600));
log("status", await page.evaluate(() => document.querySelector("[data-status-mode]")?.textContent));
// find a way to calibrate
log("scale-ish controls", await page.evaluate(() => [...document.querySelectorAll("button,[role=button],[role=menuitem]")].filter((e) => /scale|calib/i.test((e.getAttribute("aria-label") || "") + e.innerText + (e.title || ""))).map((e) => (e.getAttribute("aria-label") || e.innerText).trim())));
T = t0();
await click(page, 'button[aria-label="Zoom and Drawing Scale"]'); await wait(page, 500);
await shot(page, "w1d-scale-menu");
log("menu text", await page.evaluate(() => [...document.querySelectorAll("[role=menu],[role=menuitem],.menu,.popover")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | ")).join(" || ")));
log("errors", errors);
await browser.close();
