// CPU profile of one Sheet switch on a big job (gap S35). Writes switch.cpuprofile and prints the heaviest functions.
//   node scripts/perf/big-switch-profile.mjs <job/file.plt> <from tab> <to tab> [out dir]
import { writeFileSync } from "node:fs";
import * as P from "./perf-lib.mjs";

const [rel, from, to, out = "."] = process.argv.slice(2);
const { browser, page } = await P.launch();
await P.openPlot(page, rel, 3000);
await page.click(`[data-sheet-tab="${to}"]`);
await page.waitForTimeout(1500);
await page.click(`[data-sheet-tab="${from}"]`);
await page.waitForTimeout(1500);
const cdp = await page.context().newCDPSession(page);
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
await cdp.send("Profiler.start");
await page.click(`[data-sheet-tab="${to}"]`);
await page.waitForTimeout(1500);
const { profile } = await cdp.send("Profiler.stop");
writeFileSync(`${out}/switch.cpuprofile`, JSON.stringify(profile));
await browser.close();
