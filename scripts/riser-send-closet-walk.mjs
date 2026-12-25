// Send Devices to another closet from the riser, the right panel and the Patching Schedule
// (thread "Auto-build riser diagrams", Nov 13). Build and serve the test site first:
//   npm run site:build && (cd dist-site && python3 -m http.server 8822)
//   node scripts/riser-send-closet-walk.mjs [base url] [picture dir]
// Prints one line per check and exits 1 when any check fails.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:8822";
const shots = process.argv[3] ?? "/tmp/riser-send-closet";
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--disable-partial-raster"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failed = 0;
const check = (label, ok, got = "") => { if (!ok) failed++; console.log(`${ok ? "ok " : "NOT"} ${label}${ok ? "" : `  got ${JSON.stringify(got)}`}`); };
const wait = (ms = 350) => page.waitForTimeout(ms);
const say = () => page.evaluate(() => [...document.querySelectorAll(".toast-stack, .desk-say, .edit-say, [role=status]")].map((e) => e.innerText.trim()).filter(Boolean).join(" | "));
const centre = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

async function openRiser() {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector('[data-sheet-tab="C1"]', { timeout: 30000 });
  await page.click('[data-sheet-tab="C1"]');
  await page.waitForSelector("svg.riser-sheet [data-riser-group]");
  await wait(800);
}
/** Each closet's id and the groups drawn running to it, read off the page's group keys. */
async function groupsAt() {
  return page.evaluate(() => [...new Set([...document.querySelectorAll("svg.riser-sheet .rs-label-box[data-riser-group]")].map((e) => e.getAttribute("data-riser-group")))]);
}

await openRiser();
const closets = await page.$$eval("svg.riser-sheet rect.rs-hit[data-open-closet]", (els) => [...new Set(els.map((e) => e.getAttribute("data-open-closet")))]);
check("C1 draws two closets", closets.length >= 2, closets);
const before = await groupsAt();
// A camera group at the first closet (its key names the closet it runs to).
const key = before.find((k) => k.includes(`|${closets[0]}|`) && /video/.test(k)) ?? before.find((k) => k.includes(`|${closets[0]}|`));
check("found a group at the first closet", !!key, before);
const label = `svg.riser-sheet [data-riser-group="${key}"].rs-label-box`;

// 1. Drag the label onto the other closet's box: a dashed mark shows, and letting go sends the Devices there.
{
  const from = await centre(label);
  const to = await centre(`svg.riser-sheet rect.rs-hit[data-open-closet="${closets[1]}"]`);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12); await wait(30); }
  await wait(200);
  const mark = await page.locator("svg.riser-sheet .rs-drop").count();
  const hint = await say();
  await page.screenshot({ path: `${shots}/1-drag-over-closet.png` });
  check("a dashed mark shows on the closet under the pointer", mark === 1, mark);
  check("the hint says what letting go does", /Let go to send/.test(hint), hint);
  await page.mouse.up();
  await wait(900);
  const after = await groupsAt();
  await page.screenshot({ path: `${shots}/2-dropped.png` });
  check("the group left the first closet", !after.includes(key), after);
  check("a group now runs to the other closet", after.length >= 1 && after.some((k) => k.includes(`|${closets[1]}|`) && !before.includes(k)), after);
  check("the mark is gone after the drop", (await page.locator("svg.riser-sheet .rs-drop").count()) === 0);
  await page.keyboard.press("Control+z");
  await wait(900);
  check("Ctrl+Z puts the group back", (await groupsAt()).includes(key), await groupsAt());
}

// 2. Esc mid-drag keeps the Devices where they are.
{
  const from = await centre(label);
  const to = await centre(`svg.riser-sheet rect.rs-hit[data-open-closet="${closets[1]}"]`);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8); await wait(30); }
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await wait(700);
  check("Esc mid-drag sends nothing", (await groupsAt()).includes(key) && (await page.locator("svg.riser-sheet .rs-drop").count()) === 0, await groupsAt());
}

// 3. The group's right-click menu has Send to closet.
{
  const at = await centre(label);
  await page.mouse.click(at.x, at.y, { button: "right" });
  await wait(400);
  const menu = await page.evaluate(() => document.querySelector(".canvas-menu")?.innerText.replace(/\s+/g, " ") ?? "");
  check("the group's menu offers Send to closet", /Send to closet/.test(menu), menu);
  await page.hover('.canvas-menu [data-menu-id="riser-send"], .canvas-menu :text("Send to closet")');
  await wait(400);
  await page.screenshot({ path: `${shots}/3-menu.png` });
  const rows = await page.$$eval(".canvas-menu [role=menuitem], .canvas-menu button", (els) => els.map((e) => e.innerText.trim()));
  const target = rows.find((r) => /IDF/.test(r) && !/Send/.test(r));
  check("the sub list names the other closet", !!target, rows);
  if (target) await page.click(`.canvas-menu :text-is("${target}")`);
  await wait(900);
  check("picking it sends the group", !(await groupsAt()).includes(key), await groupsAt());
  await page.keyboard.press("Control+z");
  await wait(900);
}

// 4. The right panel shows a Closet row for the picked group.
{
  const at = await centre(label);
  await page.mouse.click(at.x, at.y);
  await wait(500);
  const select = page.locator('[data-link-select="closet"]');
  const n = await select.count();
  check("the right panel has a Closet row", n === 1, n);
  if (n === 1) {
    const opts = await select.locator("option").allInnerTexts();
    check("it lists Plot's pick, each closet and No closet", /Plot's pick/.test(opts[0]) && opts.some((o) => /IDF/.test(o)) && opts.includes("No closet"), opts);
    const idf = await select.locator("option").evaluateAll((els) => els.find((e) => /IDF/.test(e.textContent))?.value);
    await select.selectOption(idf);
    await wait(900);
    await page.screenshot({ path: `${shots}/4-panel.png` });
    check("picking a closet there sends the group", !(await groupsAt()).includes(key), await groupsAt());
    await page.keyboard.press("Control+z");
    await wait(900);
  }
}

// 5. The Patching Schedule's Closet column takes a closet's name.
{
  if (!(await page.locator('[data-open-schedule="patching"]').first().isVisible().catch(() => false))) {
    await page.click('[data-left-panel="schedules"]');
    await wait(300);
  }
  await page.click('[data-open-schedule="patching"]');
  await page.waitForSelector('[data-schedule-grid="patching"] tbody td[data-x]', { timeout: 8000 });
  await wait(500);
  const G = '[data-schedule-grid="patching"]';
  const head = await page.$$eval(`${G} thead td, ${G} thead th`, (els) => els.map((e) => e.innerText.trim()));
  const col = head.filter(Boolean).indexOf("Closet");
  check("the Patching grid leads with Closet", col === 0, head);
  const cells = await page.$$eval(`${G} tbody td[data-x="0"]`, (els) => els.map((e) => e.innerText.trim()));
  const y = cells.findIndex((c) => /MDF/.test(c));
  const other = cells.find((c) => c && !/MDF/.test(c) && !/No closet/.test(c));
  check("rows show their closet", y >= 0 && !!other, cells.slice(0, 12));
  const cell = page.locator(`${G} tbody td[data-x="0"][data-y="${y}"]`);
  const tagBefore = await page.locator(`${G} tbody td[data-x="1"][data-y="${y}"]`).innerText();
  await cell.click();
  await wait(200);
  await page.keyboard.type(other.replace(/\s*\(.*\)$/, ""));
  await page.keyboard.press("Enter");
  await wait(1200);
  await page.screenshot({ path: `${shots}/5-schedule.png` });
  const rows = await page.$$eval(`${G} tbody tr`, (trs) => trs.map((tr) => [...tr.querySelectorAll("td[data-x]")].slice(0, 2).map((td) => td.innerText.trim())));
  const moved = rows.find((r) => r[1] === tagBefore.trim());
  check("typing a closet's name there sends the row's Device", moved && moved[0] === other, { tagBefore, moved, other });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await wait(900);
}

check("no page errors", errors.length === 0, errors);
await browser.close();
process.exit(failed ? 1 : 0);
