// The test site keeps tool settings in the browser: save one, reload, read it back.
import { chromium } from "playwright";

const [url] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(url, { waitUntil: "networkidle" });
const body = { settings: { version: 1, paint: { line: { stroke: { weightIn: 0.03, dash: [], color: "#d32f2f" } } }, toolSets: [{ id: "s", name: "Site walk", presets: [] }], activeSetId: "s" } };
await page.evaluate((b) => fetch("/api/tool-settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }), body);
await page.reload({ waitUntil: "networkidle" });
const back = await page.evaluate(() => fetch("/api/tool-settings").then((r) => r.json()));
console.log(JSON.stringify({ ok: back.settings?.paint?.line?.stroke?.color === "#d32f2f" && back.settings?.toolSets?.[0]?.name === "Site walk", errors }));
await browser.close();
