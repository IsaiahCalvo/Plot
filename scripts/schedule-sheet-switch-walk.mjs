// With a Schedule open, a Sheet switch (a tab, Go to Sheet) changes the desk in
// place instead of redrawing the app: the grid is kept across paints and the
// in-place check reads past its inside (data-paint-kept="inside"). The grid
// still shows, and keeps the keys after a row pick that switched Sheets.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/schedule-sheet-switch-walk.mjs http://localhost:8811/
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const failed = [];
const check = (ok, what) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed.push(what); };
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(2500);
const fulls = () => page.evaluate(() => globalThis.__plotPaints.full);
const grid = () => page.evaluate(() => { const g = document.querySelector("[data-schedule-grid]"); return g ? { kind: g.dataset.scheduleGrid, rows: g.querySelectorAll("tbody tr").length, shown: g.getClientRects().length > 0 } : null; });
await page.click('[data-left-panel="schedules"]');
await wait(800);
await page.click('[data-open-schedule="camera"]');
await wait(1500);
let f0 = await fulls();
await page.click('[data-sheet-tab="B2"]');
await wait(900);
await page.click('[data-sheet-tab="B1"]');
await wait(900);
let g = await grid();
check(await fulls() === f0 && g?.kind === "camera" && g.rows > 0 && g.shown, `two tab clicks with the Camera Schedule open: no full repaint, the grid stays (${JSON.stringify(g)})`);
f0 = await fulls();
await page.click("[data-sc-print] > summary");
await wait(400);
await page.click("[data-put-schedule-sheets]");
await wait(1000);
g = await grid();
const desk = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? document.querySelector("[data-desk] [data-sheet-id]")?.getAttribute("data-sheet-id"));
check(await fulls() === f0 && g?.shown, `Go to Sheet: no full repaint, the grid stays (${JSON.stringify(g)}, desk ${desk})`);
// A row whose Device sits on another plan: picking it switches the Sheet, and the keys stay in the grid.
f0 = await fulls();
const G = '[data-schedule-grid="camera"]';
const heads = await page.$$eval(`${G} thead td[data-x]`, (t) => t.map((x) => x.textContent.trim()));
const tx = heads.indexOf("Typical");
const rows = await page.$$eval(`${G} tbody tr`, (t) => t.length);
const cell = page.locator(`${G} tbody td[data-x="${tx}"][data-y="${rows - 1}"]`);
await cell.click();
await wait(600);
const inGrid = await page.evaluate(() => Boolean(document.activeElement?.closest("[data-schedule-grid]")));
check(inGrid, "after a row pick the grid has the keys");
const before = (await cell.textContent())?.trim();
await page.keyboard.type("n1");
await page.keyboard.press("Enter");
await wait(800);
check((await cell.textContent())?.trim() === "N1" && (await page.$("[data-command-line]")) === null, `typed n1 goes in as N1, no command line (was ${before}, now ${(await cell.textContent())?.trim()})`);
check(await fulls() === f0, "no full repaint while picking and typing");
check(errors.length === 0, `no page errors ${JSON.stringify(errors)}`);
await browser.close();
console.log(JSON.stringify({ failed }));
process.exit(failed.length ? 1 : 0);
