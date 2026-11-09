// Proves the schedules checker's fixes (control check 2026-10-22) on the test site.
// Build: npm run site:build. Serve dist-site: (cd dist-site && python3 -m http.server 8824)
// Run:   node scripts/check-schedules-walk.mjs [http://localhost:8824]
import { chromium } from "playwright";

const BASE = (process.argv[2] ?? process.env.SITE ?? "http://localhost:8824").replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(BASE).origin });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const results = [];
const check = (label, ok, got) => { results.push(ok); console.log(`${ok ? "ok " : "NOT"} ${label}${ok ? "" : `  got ${JSON.stringify(got)}`}`); };
const wait = (ms) => page.waitForTimeout(ms);

async function fresh() {
  await page.goto(`${BASE}/index.html?reset`);
  await page.waitForSelector(".app.has-project");
  await wait(1500);
}
async function openSchedule(kind) {
  if (!(await page.locator(`[data-open-schedule="${kind}"]`).first().isVisible().catch(() => false))) {
    await page.click('[data-left-panel="schedules"]');
    await wait(300);
  }
  await page.click(`[data-open-schedule="${kind}"]`);
  await page.waitForSelector(`[data-schedule-grid="${kind}"] tbody td[data-x]`, { timeout: 8000 });
  await wait(400);
}
const G = '[data-schedule-grid="camera"]';
const cell = (x, y) => page.locator(`${G} tbody td[data-x="${x}"][data-y="${y}"]`);
const text = async (x, y) => ((await cell(x, y).textContent()) ?? "").trim();
const sinkHasKeys = () => page.evaluate(() => Boolean(document.activeElement?.classList.contains("sc-grid-sink")));
const menuFocus = () => page.evaluate(() => (document.activeElement?.closest(".canvas-menu") ? document.activeElement.textContent.trim().replace(/\s+/g, " ") : ""));
const paints = () => page.evaluate(() => ({ ...window.__plotPaints }));

await fresh();

// 1. The dock rises over the plan with no empty band, and the tool bar rides up with it.
{
  await page.click('[data-left-panel="schedules"]');
  await wait(300);
  await page.evaluate(() => {
    window.__rise = [];
    const look = () => {
      const html = document.documentElement;
      const desk = document.querySelector(".app.has-schedule .region-desk");
      const tools = document.querySelector(".region-tool-bar");
      if (html.classList.contains("is-dock-rising") && desk) {
        window.__rise.push({ margin: getComputedStyle(desk).marginBottom, tools: tools ? getComputedStyle(tools).animationName : "" });
      }
      if (window.__rise.length < 200) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.click('[data-open-schedule="camera"]');
  await page.waitForSelector(`${G} tbody td[data-x]`);
  await wait(600);
  const rise = await page.evaluate(() => window.__rise);
  check("dock rise: frames seen while rising", rise.length > 0, rise.length);
  check("dock rise: the plan keeps its full height (no empty band)", rise.every((r) => r.margin === "0px"), rise.slice(0, 3));
  check("dock rise: the tool bar rides up with the dock", rise.some((r) => r.tools.includes("sc-tool-ride-up")), rise.slice(0, 3));
  check("dock rise: class cleared when settled", !(await page.evaluate(() => document.documentElement.classList.contains("is-dock-rising"))), true);
}

// 2. Grid right-click menu: arrow keys walk it, Esc gives the keys back to the grid (Excel, Windows menus).
{
  await cell(3, 2).click({ button: "right" });
  await wait(400);
  // The menu's rows have grown since Oct 22 (New Note, Sort); the keys are what is checked, not the order.
  const firstItem = await menuFocus();
  check("menu: first item has the keys", firstItem.length > 0, firstItem);
  await page.keyboard.press("ArrowDown");
  check("menu: ArrowDown walks", (await menuFocus()) !== firstItem && (await menuFocus()).length > 0, await menuFocus());
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  check("menu: ArrowUp wraps to the last item", (await menuFocus()).startsWith("Pick"), await menuFocus());
  await page.keyboard.press("Home");
  check("menu: Home goes to the first item", (await menuFocus()) === firstItem, await menuFocus());
  await page.keyboard.press("End");
  check("menu: End goes to the last item", (await menuFocus()).startsWith("Pick"), await menuFocus());
  await page.keyboard.press("Escape");
  await wait(200);
  check("menu: Esc gives the keys back to the grid", await sinkHasKeys(), "");
}

// 3. Cut and Pick from list on the menu (Excel's cell menu has Cut and Pick From Drop-down List).
{
  await cell(3, 2).click({ button: "right" });
  await wait(300);
  await page.locator(".canvas-menu .menu-item", { hasText: /^Cut/ }).click();
  await wait(400);
  // A cut Location falls back to the plan's room, shown grey as automatic.
  check("Cut takes the typed words out", await cell(3, 2).evaluate((td) => td.textContent.trim() === "" || td.classList.contains("is-auto")), await text(3, 2));
  check("Cut puts the words on the clipboard", (await page.evaluate(() => navigator.clipboard.readText())).trim() === "Corridor", "");
  await page.keyboard.press("Control+z");
  await wait(400);
  check("Cut undoes", (await text(3, 2)) === "Corridor", await text(3, 2));
  await cell(9, 2).click({ button: "right" });
  await wait(300);
  await page.locator(".canvas-menu .menu-item", { hasText: "Pick from list" }).click();
  await wait(300);
  const items = await page.$$eval(".canvas-menu .menu-item", (els) => els.map((e) => e.textContent.trim()));
  check("Pick from list lists the column's words, A to Z", items.length > 1 && items.join() === [...items].sort((a, b) => a.localeCompare(b)).join(), items);
  await page.keyboard.press("ArrowDown");
  const want = await menuFocus();
  await page.keyboard.press("Enter");
  await wait(500);
  check("Pick from list: Enter writes the entry", (await text(9, 2)) === want, [want, await text(9, 2)]);
  check("Pick from list: the grid keeps the keys", await sinkHasKeys(), "");
  await page.keyboard.press("Control+z");
  await wait(400);
  await cell(3, 2).click();
  await page.keyboard.press("Alt+ArrowDown");
  await wait(300);
  check("Alt+Down on a free-text column opens Pick from list", (await page.locator(".canvas-menu").count()) === 1, "");
  await page.keyboard.press("Escape");
  await wait(200);
}

// 4. The dock edge: double-click or Enter puts the height back (fixed: it snapped to the dragged height).
{
  const top = () => page.evaluate(() => Math.round(document.querySelector(".schedule-dock").getBoundingClientRect().top));
  const t0 = await top();
  const edge = await page.locator("[data-schedule-dock-edge]").boundingBox();
  await page.mouse.move(edge.x + 200, edge.y + 3);
  await page.mouse.down();
  await page.mouse.move(edge.x + 200, edge.y - 100, { steps: 5 });
  await page.mouse.up();
  await wait(200);
  check("dock edge: drag makes it taller", (await top()) < t0, [t0, await top()]);
  await page.locator("[data-schedule-dock-edge]").dblclick();
  await wait(200);
  check("dock edge: double-click resets the height", (await top()) === t0, [t0, await top()]);
  await page.locator("[data-schedule-dock-edge]").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await wait(200);
  check("dock edge: Enter resets the height", (await top()) === t0, [t0, await top()]);
}

// 5. Esc stops a tool before it closes the dock (AutoCAD: Esc cancels the command first).
{
  await page.locator('.region-tool-bar .dock-btn[data-desk-tool="line"]:visible').first().click();
  await wait(300);
  await page.mouse.move(700, 250);
  await page.keyboard.press("Escape");
  await wait(400);
  check("Esc with a tool armed keeps the dock", await page.locator(G).isVisible(), "dock closed");
  await page.keyboard.press("Escape");
  await wait(600);
  check("the next Esc puts the dock away", (await page.locator(".schedule-dock:not(.is-leaving-pop)").count()) === 0, "still open");
  await openSchedule("camera");
}

// 6. Blank Locations show the plan's room (the Camera grid showed them blank), so Copy then Paste
// keeps every Location in sight: a pasted room equal to the plan's comes back automatic.
{
  const autos = () => page.$$eval(`${G} tbody td[data-x="3"].is-auto`, (t) => t.length);
  const words = () => page.$$eval(`${G} tbody td[data-x="3"]`, (t) => t.map((c) => c.textContent.trim()).join("|"));
  const before = await words();
  const more = async (sel) => { await page.click(".sc-actions .sc-more > summary"); await wait(200); await page.click(`.sc-actions ${sel}`); await wait(800); };
  await more("[data-copy-schedule]");
  await more("[data-paste-schedule]");
  check("Copy as text then paste keeps every Location shown", (await words()) === before, await words());
  check("the rooms it made automatic show in grey", (await autos()) > 0, await autos());
}

// 7. The Print panel updates in place: ticking a column is a patch, never a full paint.
{
  await page.click(".sc-actions .sc-print > summary");
  await wait(300);
  const p0 = await paints();
  await page.locator(".sc-actions .sc-print-menu [data-print-col=\"floor\"]").click();
  await wait(500);
  const p1 = await paints();
  check("Print panel: ticking a column is no full paint", p1.full === p0.full, [p0, p1]);
  check("Print panel stays open", await page.locator(".sc-actions .sc-print[open]").count() === 1, "closed");
  await page.locator(".sc-actions .sc-print-menu [data-print-col=\"floor\"]").click();
  await wait(300);
  await page.click(".sc-actions .sc-print > summary");
  await wait(200);
}

// 8. Header right-click menu: Esc closes it and the dock stays.
{
  await page.locator(`${G} thead td[data-x="3"]`).click({ button: "right" });
  await wait(300);
  check("header menu opens", (await page.locator(".canvas-menu").count()) === 1, "");
  await page.keyboard.press("Escape");
  await wait(300);
  check("header menu: Esc closes only the menu", (await page.locator(".canvas-menu").count()) === 0 && (await page.locator(G).isVisible()), "");
}

// 9. Double-click a printed table's row: the grid opens with that row picked and the keys in the grid.
for (const id of ["N1", "D1"]) {
  await page.click(`[data-sheet-tab="${id}"]`);
  await wait(1200);
  const hit = page.locator("[data-open-row]").nth(2);
  const want = await hit.getAttribute("data-open-row");
  const b = await hit.boundingBox();
  await page.mouse.dblclick(b.x + 5, b.y + b.height / 2);
  await wait(1000);
  const got = await page.evaluate(() => ({
    row: Boolean(document.querySelector("[data-schedule-grid] tbody td.highlight-selected")),
    keys: Boolean(document.activeElement?.classList.contains("sc-grid-sink")),
  }));
  check(`${id}: double-click row ${want} picks it in the grid`, got.row, got);
  check(`${id}: the grid has the keys`, got.keys, got);
  await page.click("[data-close-schedule]").catch(() => {});
  await wait(500);
}

// 10. End mode (Excel): End, then an arrow jumps to the data's edge; "End Mode" shows while it is on.
{
  await openSchedule("camera");
  const active = () => page.evaluate((G) => { const td = document.querySelector(`${G} tbody td.highlight-selected`); return td ? `${td.dataset.x},${td.dataset.y}` : ""; }, G);
  const rows = await page.$$eval(`${G} tbody tr`, (t) => t.length);
  await cell(3, 2).click();
  await wait(200);
  await page.keyboard.press("End");
  check("End shows End Mode", (await page.locator(".sc-end-mode").textContent().catch(() => "")) === "End Mode", "");
  await page.keyboard.press("ArrowDown");
  await wait(200);
  check("End then Down jumps to the last row", (await active()) === `3,${rows - 1}`, await active());
  check("End Mode goes off after the arrow", (await page.locator(".sc-end-mode").count()) === 0, "");
  await page.keyboard.press("End");
  await page.keyboard.press("Home");
  await wait(200);
  const cols = await page.$$eval(`${G} thead td[data-x]`, (t) => t.length);
  check("End then Home goes to the last cell", (await active()) === `${cols - 1},${rows - 1}`, await active());
}

// 11. List cells: typed words go in on Enter; Cable picks from the Cable Types.
{
  const heads = await page.$$eval(`${G} thead td[data-x]`, (t) => t.map((x) => x.textContent.trim()));
  const tx = heads.indexOf("Typical");
  const cx = heads.indexOf("Cable");
  await cell(tx, 1).click();
  await wait(200);
  await page.keyboard.type("n1");
  await page.keyboard.press("Enter");
  await wait(800);
  check("typed n1 in Typical goes in as N1", (await text(tx, 1)) === "N1", await text(tx, 1));
  await page.keyboard.press("Control+z");
  await wait(500);
  await cell(cx, 1).click();
  await wait(200);
  await page.keyboard.type("zz9");
  await page.keyboard.press("Enter");
  await wait(500);
  check("a code not in Cable Types is refused and the cell stays open", await page.evaluate((G) => Boolean(document.querySelector(`${G} tbody td.editor`)), G), "");
  await page.keyboard.press("Escape");
  await wait(300);
  check("Esc puts the Cable back", (await text(cx, 1)) === "A1", await text(cx, 1));
  await cell(cx, 1).click();
  await page.keyboard.press("Alt+ArrowDown");
  await wait(300);
  const items = await page.$$eval(".jdropdown-container .jdropdown-item", (t) => t.filter((e) => e.offsetParent).map((e) => e.textContent.trim()));
  check("Cable's list is the Cable Types codes", items[0] === "Same as its Typical" && items.includes("A1") && items.includes("TBD"), items.slice(0, 4));
  await page.keyboard.press("Escape");
  await wait(200);
}

// 12. A typed cell shows in the next frame; the Project's step follows.
{
  await cell(6, 3).click();
  await wait(200);
  await page.keyboard.type("Hall");
  await page.evaluate(() => {
    window.__first = 0;
    window.addEventListener("keydown", (e) => {
      if (e.key === "Enter") requestAnimationFrame(() => { window.__first = Math.round(performance.now() - e.timeStamp); });
    }, { capture: true, once: true });
  });
  await page.keyboard.press("Enter");
  await wait(800);
  const first = await page.evaluate(() => window.__first);
  check(`typed cell paints in the next frame (${first} ms)`, first > 0 && first < 100, first);
  check("and the edit is kept", (await text(6, 3)) === "Hall", await text(6, 3));
  await page.keyboard.press("Control+z");
  await wait(500);
}

check("no page errors", errors.length === 0, errors);
const bad = results.filter((ok) => !ok).length;
console.log(`\n${results.length - bad}/${results.length} ok`);
await browser.close();
process.exit(bad ? 1 : 0);
