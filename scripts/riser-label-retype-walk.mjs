// A riser label typed over in place, as Visio edits a shape's text (Microsoft, "Add, edit, move,
// or rotate text"): double-click a label on C01, type, leave with Esc (Plot keeps the words, as
// its text boxes do), the page prints them, a reload keeps them, and Ctrl+Z puts Plot's back.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/riser-label-retype-walk.mjs http://localhost:8811/ <out dir>
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const [base = "http://localhost:8811/", out = "."] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const failed = [];
const check = (name, ok, detail = "") => {
  if (!ok) failed.push(name);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const boot = async () => {
  await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
  await wait(1500);
  await page.click('[data-sheet-tab="C1"]');
  await wait(1200);
};
const labelWords = (key) => page.evaluate((k) => [...document.querySelectorAll(`.riser-sheet text[data-riser-label="${CSS.escape(k)}"]`)].map((n) => n.textContent).join(" / "), key);

await page.goto(base, { waitUntil: "commit" });
await boot();
const key = await page.evaluate(() => document.querySelector(".riser-sheet text[data-riser-label]")?.dataset.riserLabel ?? "");
const was = await labelWords(key);
const box = await page.locator(`.riser-sheet text[data-riser-label="${key}"]`).first().boundingBox();
await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
await wait(500);
const editor = await page.locator("[data-text-editor] textarea").count();
check("double-click a label opens its words in place", editor === 1, `label "${was}"`);
await page.screenshot({ path: `${out}/1-editing.png` });
await page.keyboard.press("Control+a");
await page.keyboard.type("To lobby cameras");
await page.keyboard.press("Escape");
await wait(900);
check("Esc keeps the words and the page prints them", (await labelWords(key)) === "To lobby cameras", await labelWords(key));
await page.screenshot({ path: `${out}/2-retyped.png` });
await page.keyboard.press("Control+z");
await wait(900);
check("Ctrl+Z puts Plot's words back", (await labelWords(key)) === was, await labelWords(key));
await page.keyboard.press("Control+Shift+z");
await wait(900);
check("redo types them again", (await labelWords(key)) === "To lobby cameras", await labelWords(key));
await page.reload({ waitUntil: "commit" });
await boot();
check("a reload keeps them", (await labelWords(key)) === "To lobby cameras", await labelWords(key));
check("no page errors", errors.length === 0, errors.join(" | "));
console.log(failed.length ? `${failed.length} failed` : "all passed");
await browser.close();
