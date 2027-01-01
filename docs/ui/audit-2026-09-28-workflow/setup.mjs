// Fresh "Maple Ave School" Project: create, Add Sheet, place the PDF, calibrate. Snapshot for later probes.
import { open, wait, log, click, clickXY, type, key, tally, t0, secs, PDF, S } from "./lib.mjs";
import { execSync } from "node:child_process";
execSync(`rm -rf "${S}/wf-jobs/Maple Ave School"`);
const { browser, page, errors } = await open();
const T = t0();
await click(page, "[data-empty-create]"); await wait(page, 300);
await type(page, "Maple Ave School"); await key(page, "Tab"); await type(page, "Maple Ave School"); await key(page, "Enter");
await page.waitForSelector("[data-desk]"); await wait(page, 800);
await click(page, 'button:has-text("Add Sheet") >> nth=-1'); await wait(page, 800);
const [chooser] = await Promise.all([page.waitForEvent("filechooser"), (tally.clicks++, page.getByText("Place floor plan", { exact: true }).last().click())]);
await chooser.setFiles(PDF); await wait(page, 2500);
await click(page, '[aria-label="Calibrate Drawing Scale"] >> visible=true'); await wait(page, 300);
await clickXY(page, 444, 211); await wait(page, 150); await clickXY(page, 975, 211); await wait(page, 300);
await click(page, "[data-calibrate-length]"); await type(page, "120'"); await key(page, "Enter"); await wait(page, 1200);
log("setup tally", tally); log("setup time (incl. waits)", secs(T)); log("errors", errors);
await browser.close();
execSync(`rm -rf "${S}/maple-snap" && cp -r "${S}/wf-jobs/Maple Ave School" "${S}/maple-snap"`);
