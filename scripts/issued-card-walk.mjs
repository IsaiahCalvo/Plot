// The Next card after an issue (2026-11-10): the starter job opens as "Revision 0 is out"; a typed edit makes it
// "Issue the changes"; Ctrl+Z brings "Revision 0 is out" back (the desk's bubble memory, written outside undo,
// once kept it at "Issue the changes"); looking around (Sheets, zoom) changes nothing. Exits 1 on a miss.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811)
//   node scripts/issued-card-walk.mjs [url]   (default http://localhost:8811/index.html?reset)
import { chromium } from "playwright";
const url = process.argv[2] ?? "http://localhost:8811/index.html?reset";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 })).newPage();
const wait = (ms) => page.waitForTimeout(ms);
const card = async () => {
  await wait(500);
  return page.evaluate(() => document.querySelector(".pp-next")?.innerText.replace(/\s+/g, " ").trim() ?? "");
};
const misses = [];
const expectCard = async (step, want) => {
  const got = await card();
  const ok = got.includes(want);
  console.log(ok ? "ok  " : "MISS", step, "|", got.slice(0, 60));
  if (!ok) misses.push(step);
};

await page.goto(url);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(2000);
await expectCard("opens", "is out");
const name = page.locator("[data-props-body] input").first();
const before = await name.inputValue();
await name.click();
await page.keyboard.press("End");
await page.keyboard.type(" A");
await page.keyboard.press("Enter");
await expectCard("Sheet renamed", "Issue the changes");
await page.keyboard.press("Control+z");
await expectCard("rename undone", "is out");
if ((await name.inputValue()) !== before) misses.push("name back");
await page.keyboard.press("Control+y");
await expectCard("rename redone", "Issue the changes");
await page.keyboard.press("Control+z");
await expectCard("undone again", "is out");
const tabs = await page.locator("button").evaluateAll((all) => all.filter((b) => /^[A-Z]\d\d$/.test(b.textContent.trim()) && b.getBoundingClientRect().width > 0).map((b) => b.textContent.trim()));
for (const tab of [...tabs.slice(0, 6), tabs.find((t) => t.startsWith("B")) ?? tabs[0]]) {
  await page.locator("button", { hasText: new RegExp(`^\\s*${tab}\\s*$`) }).first().click();
  await wait(400);
}
await page.mouse.move(760, 450);
await page.mouse.wheel(0, -300);
await wait(400);
await page.mouse.wheel(0, 300);
await expectCard("after looking around", "is out");
await browser.close();
if (misses.length) {
  console.log("missed:", misses.join(", "));
  process.exit(1);
}
