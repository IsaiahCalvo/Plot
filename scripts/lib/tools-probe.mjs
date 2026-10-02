// A quick look for the tools walk: open the demo office, arm a tool, print the panel and console errors.
import { chromium } from "playwright";
import { openJob } from "./oss-walk-kit.mjs";
import { armTool, panelText } from "./tools-checks.mjs";

const [baseUrl, tool = "line", shot = ""] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
page.on("pageerror", (e) => console.log("pageerror:", e.message));
await openJob(page, baseUrl);
if (tool !== "select") await armTool(page, tool);
console.log(await panelText(page));
if (shot) await page.screenshot({ path: shot });
await browser.close();
