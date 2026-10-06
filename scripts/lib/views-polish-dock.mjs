// Split view polish: the tool dock fits a narrow active pane (folds, then wraps; never cut off), and
// pasting new rows past the last Device into a table pane works as in the schedule strip.

const dockFacts = (page) =>
  page.evaluate(() => {
    const dock = document.querySelector("[data-dock]");
    const pane = document.querySelector("[data-split-pane].is-active");
    const d = dock?.getBoundingClientRect();
    const p = pane?.getBoundingClientRect();
    return {
      dock: d ? { l: Math.round(d.left), r: Math.round(d.right), h: Math.round(d.height) } : null,
      pane: p ? { l: Math.round(p.left), r: Math.round(p.right) } : null,
      fold: dock?.classList.contains("is-fold") ?? false,
      wrap: dock?.classList.contains("is-wrap") ?? false,
      cut: dock ? dock.scrollWidth > dock.clientWidth + 1 : true,
      pageScroll: document.documentElement.scrollWidth > innerWidth,
    };
  });

const inside = (f) => f.dock && f.pane && f.dock.l >= f.pane.l - 1 && f.dock.r <= f.pane.r + 1 && !f.cut && !f.pageScroll;

async function nudge(kit, axis, times) {
  const { page } = kit;
  await page.locator(`[data-split-gutter="${axis}"]`).first().focus();
  for (let i = 0; i < times; i++) await page.keyboard.press(axis === "col" ? "Shift+ArrowLeft" : "Shift+ArrowUp");
  await kit.wait(900);
}

const paneRows = (page, pane) => page.locator(`[data-split-pane="${pane}"] .jss_worksheet tbody tr`).count();

export async function dockPart(kit) {
  const { page, wait, shot, check } = kit;
  await page.click('[data-sheet-tab="B1"]');
  await wait(600);
  await kit.menuPick("Split in four");
  let f = await dockFacts(page);
  check(inside(f), `four panes: the dock fits the active pane (${JSON.stringify(f)})`);
  await shot("dock-1-quad");
  await kit.menuPick("Split left and right");
  await nudge(kit, "col", 4);
  f = await dockFacts(page);
  check(inside(f) && f.fold, `a narrow left pane: the dock folds its groups and fits (${JSON.stringify(f)})`);
  await shot("dock-2-narrow");
  await nudge(kit, "col", 4);
  f = await dockFacts(page);
  check(inside(f), `narrower still: the dock wraps and fits (${JSON.stringify(f)})`);
  await shot("dock-3-narrower");
  await page.keyboard.press("Enter");
  await wait(800);

  // Pasting new rows past the last Device into a table pane, as the strip does.
  await kit.paneShows(1, "table:Camera Schedule");
  const before = await paneRows(page, 1);
  await page.click('[data-split-pane="1"] .jss_worksheet tbody tr:nth-child(1) td[data-x="0"]');
  await wait(300);
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "Tag\tType\tSheet\tDescription\nC-9-01\tC\t\tPasted in a pane\n");
    (document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await wait(1500);
  // A review of the import may ask which rows to take: take them all.
  const take = page.locator(".review-import [data-review-apply], [data-import-review] button:has-text('Apply')").first();
  if (await take.count()) {
    await take.click();
    await wait(1200);
  }
  // The grid draws only the rows in sight: scroll the pane to its end first.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('[data-split-pane="1"] *')) if (el.scrollHeight > el.clientHeight + 4) el.scrollTop = el.scrollHeight;
  });
  await wait(600);
  const strip = await page.evaluate(() => document.querySelector(".app")?.classList.contains("has-schedule") ?? false);
  check(!strip, "a paste in a pane leaves the schedule strip closed");
  const after = await paneRows(page, 1);
  const words = await page.locator(".toast-stack").innerText().catch(() => "");
  const found = await page.locator('[data-split-pane="1"] .jss_worksheet tbody td', { hasText: "C-9-01" }).count();
  check(found > 0, `a new row pasted past the last Device lands in the pane (${before} -> ${after} rows; ${words.replace(/\s+/g, " ").slice(0, 120)})`);
  await shot("dock-4-pasted");
}
