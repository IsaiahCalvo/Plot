// Quick Select on Device facts and Delete duplicates on doubled Devices (KAL-749).
// Paste the whole plan in place, run OVERKILL: the copies go in one step, Undo brings them back, a reload
// keeps the result. Then QSELECT picks Devices by Category and by an empty Closet. Light and dark.
//   npm run site:build && (cd dist-site && python3 -m http.server 8867) &
//   node scripts/qselect-doubles-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, onSheet, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8867", out = "qselect-doubles-shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (name, ok, detail = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`); };
const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) });
const count = async (want, ms = 6000) => {
  const until = Date.now() + ms;
  let n = onSheet((await jobs(page))[SCHOOL], "B1").length;
  while (want !== undefined && n !== want && Date.now() < until) { await wait(250); n = onSheet((await jobs(page))[SCHOOL], "B1").length; }
  return n;
};
const picked = () => page.evaluate(() => document.querySelectorAll(".device-mark.is-selected").length);
const toast = () => page.evaluate(() => document.querySelector(".toast")?.textContent?.trim() ?? "");
const typeCmd = async (word) => { await page.keyboard.type(word); await page.keyboard.press("Space"); await wait(600); };
const theme = (t) => page.evaluate((v) => { document.documentElement.dataset.theme = v; document.documentElement.style.colorScheme = v; }, t);

await page.goto(`${base.replace(/\/$/, "")}/index.html?reset`, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await openSheetTab(page, "B1");
const vp = await page.locator("[data-viewport]").boundingBox();
await page.mouse.dblclick(vp.x + vp.width * 0.08, vp.y + vp.height * 0.9);
await wait(800);

const n = await count();
check("B1 has Devices", n > 0, `${n}`);
await page.keyboard.press("Control+a");
await wait(300);
await page.keyboard.press("Control+c");
await wait(300);
await page.keyboard.press("Control+Shift+v");
await wait(1200);
check("paste in place doubles the Devices", (await count(n * 2)) === n * 2, `${await count()}`);
await page.keyboard.press("Escape");
await wait(300);

for (const t of ["light", "dark"]) {
  await theme(t);
  await typeCmd("OVERKILL");
  const row = page.locator('[data-overkill] [data-ok="doubles"]');
  check(`${t}: the dialog offers the doubles`, (await row.isChecked()) && /Doubled Blocks \((\d+)\)/.test(await page.locator("[data-overkill]").innerText()), (await page.locator("[data-overkill] .overkill-doubles").innerText().catch(() => "")).slice(0, 80));
  await shot(`overkill-${t}`);
  await page.locator("[data-overkill] [data-ok-go]").hover();
  await wait(250);
  await page.locator("[data-overkill] .dialog").screenshot({ path: path.join(out, `overkill-ok-hover-${t}.png`) });
  await page.locator('[data-overkill] label:has([data-ok="doubles"])').hover();
  await page.mouse.down();
  await wait(100);
  await page.locator("[data-overkill] .dialog").screenshot({ path: path.join(out, `overkill-check-pressed-${t}.png`) });
  // Let go on the dialog's own title: off the control cancels its click, and the dialog stays open.
  await page.locator("[data-overkill] h2").hover();
  await page.mouse.up();
  await wait(150);
  if (!(await row.isChecked())) await row.check();
  if (t === "light") { await page.keyboard.press("Escape"); await wait(300); }
}
await page.locator("[data-overkill] [data-ok-go]").click();
await wait(1200);
check("OK deletes the copies", (await count(n)) === n, `${await count()} | ${await toast()}`);
await shot("overkill-done-dark");
await page.keyboard.press("Control+z");
await wait(1200);
check("one Undo brings them all back", (await count(n * 2)) === n * 2, `${await count()}`);
await page.keyboard.press("Control+y");
await wait(1200);
check("Redo deletes them again", (await count(n)) === n, `${await count()}`);
await wait(1500);
await page.reload({ waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
check("a reload keeps one of each", (await count(n)) === n, `${await count()}`);

await openSheetTab(page, "B1");
await page.mouse.dblclick(vp.x + vp.width * 0.08, vp.y + vp.height * 0.9);
await wait(800);
for (const t of ["light", "dark"]) {
  await theme(t);
  await typeCmd("QSELECT");
  await page.selectOption('[data-qselect] [data-qs="kind"]', "device");
  await page.selectOption('[data-qselect] [data-qs="prop"]', "category");
  const cats = await page.locator('[data-qselect] [data-qs="value"] option').allInnerTexts();
  check(`${t}: Category lists the job's Categories`, cats.length > 0, cats.join(", "));
  await page.selectOption('[data-qselect] [data-qs="value"]', cats.includes("Cameras") ? "Cameras" : cats[0]);
  await shot(`qselect-category-${t}`);
  await page.selectOption('[data-qselect] [data-qs="prop"]', "closet");
  const ops = await page.locator('[data-qselect] [data-qs="op"] option').allInnerTexts();
  check(`${t}: Closet takes Is empty`, ops.includes("Is empty"), ops.join(" / "));
  await page.selectOption('[data-qselect] [data-qs="op"]', "empty");
  await page.locator("[data-qselect] .dialog").screenshot({ path: path.join(out, `qselect-closet-empty-${t}.png`) });
  await page.selectOption('[data-qselect] [data-qs="prop"]', "category");
  await page.selectOption('[data-qselect] [data-qs="value"]', cats.includes("Cameras") ? "Cameras" : cats[0]);
  await page.locator("[data-qselect] [data-qs-ok]").click();
  await wait(800);
  const got = await picked();
  check(`${t}: OK picks those Devices`, got > 0 && got < n, `${got} of ${n} | ${await toast()}`);
  await shot(`qselect-picked-${t}`);
  await page.keyboard.press("Escape");
  await wait(300);
}
check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
process.exit(failures ? 1 : 0);
