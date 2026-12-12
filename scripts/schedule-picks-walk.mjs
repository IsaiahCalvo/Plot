// Pick lists on columns of fixed answers (2026-10-21): Termination Schedule's
// Position (each row its own panel's boards), Access Control's Termination
// Enclosure and Typical Wiring Detail, AV's Type. Prints what each list offers,
// that the cells still read as before, and films a pick for flash-film-diff.py.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811)
//   node scripts/schedule-picks-walk.mjs [out dir]   (default /tmp/film/picks)
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] ?? "/tmp/film/picks";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const ws = ".schedule-dock .jss_worksheet";

async function film(name, step, settle = 700) {
  const dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await step();
  await wait(settle);
  await cdp.send("Page.stopScreencast");
  frames.forEach((data, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(data, "base64")));
  // Taken after the film: a screenshot during a screencast films false frames.
  await page.screenshot({ path: `${dir}/999.png` });
  console.log(name, "frames", frames.length);
}

await page.goto("http://localhost:8811/index.html?reset");
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(1500);
await page.click('[data-left-panel="schedules"]');
await wait(500);

async function open(kind) {
  await page.locator(`[data-open-schedule="${kind}"]`).first().click();
  await wait(900);
  return page.evaluate(() => [...document.querySelectorAll(".schedule-dock .jss_worksheet thead td")].map((t) => t.textContent.trim()));
}
const cell = (x, y) => page.locator(`${ws} tbody td[data-x="${x}"][data-y="${y}"]`);
const column = (x) => page.locator(`${ws} tbody td[data-x="${x}"]`).evaluateAll((tds) => tds.map((td) => td.textContent).slice(0, 6).join(" | "));
async function list(x, y) {
  await cell(x, y).click();
  await cell(x, y).dblclick();
  await wait(300);
  const items = await page.evaluate(() => [...document.querySelectorAll(".schedule-dock td.editor .jdropdown-item")].map((i) => i.textContent.trim()));
  const header = await page.evaluate(() => document.querySelector(".schedule-dock td.editor .jdropdown-header")?.value);
  return { items, header };
}

for (const [kind, head] of [["termination", "Position"], ["access", "Termination Enclosure"], ["access", "Typical Wiring Detail"], ["av", "Type"]]) {
  const heads = await open(kind);
  const x = heads.indexOf(head) - 1;
  if (x < 0) console.log(kind, "headers", heads);
  const before = await column(x);
  const one = await list(x, 0);
  await page.screenshot({ path: `${out}-${kind}-${x}.png` });
  await page.keyboard.press("Escape");
  await wait(300);
  console.log(`${kind} / ${head}: cells ${before} | list ${one.items.join(", ")} | shows ${JSON.stringify(one.header)} | after Esc ${(await column(x)) === before ? "same" : "CHANGED"}`);
}

// Pick board B on a Termination row, then Ctrl+Z.
const heads = await open("termination");
const px = heads.indexOf("Position") - 1;
const was = await cell(px, 0).textContent();
const dx = heads.indexOf("Door") - 1;
const door = await cell(dx, 0).textContent();
/** The Position of the door picked, wherever its row moved to. */
const positionOf = () => page.evaluate(([dx, px, door]) => {
  const rows = [...document.querySelectorAll(".schedule-dock .jss_worksheet tbody tr")];
  const row = rows.find((tr) => tr.querySelector(`td[data-x="${dx}"]`)?.textContent === door);
  return row?.querySelector(`td[data-x="${px}"]`)?.textContent;
}, [dx, px, door]);
const opened = await list(px, 0);
const other = opened.items.find((item) => item !== was);
if (other) {
  await film("position-pick", () => page.locator(".schedule-dock td.editor .jdropdown-item", { hasText: other }).first().click(), 900);
  console.log("Position of", door, was, "->", await positionOf(), "| said", await page.evaluate(() => [...document.querySelectorAll(".toast, [role=status], [role=alert]")].map((e) => e.textContent.trim()).filter(Boolean).join(" / ")));
  await page.keyboard.press("Control+z");
  await wait(600);
  console.log("Ctrl+Z ->", await positionOf());
} else console.log("only one board on row 0", opened.items);
console.log("errors", errors);
await browser.close();
