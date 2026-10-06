// The steps of scripts/audit-ui-8-look.mjs, kept apart so each file stays short.

async function views(page, wait, label) {
  await page.click("[data-split-menu]");
  await wait(250);
  await page.click(`.canvas-menu .menu-item:has-text("${label}")`);
  await wait(2000);
}

async function closetCard({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "G2");
  await page.keyboard.press("Escape");
  await wait(600);
  const hit = page.locator('[data-open-closet="closet-mdf"]').first();
  const box = await hit.boundingBox();
  check(Boolean(box), "G02: the MDF column is there");
  if (!box) return;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 3);
  await page.waitForSelector(".closet-card", { timeout: 4000 });
  await wait(300);
  const row = page.locator(".closet-card tr", { has: page.locator('th span:text-is("UPS-1")') });
  await row.locator("select[data-ce-model]").selectOption("__typed");
  await wait(500);
  const m = await page.evaluate(() => {
    const card = document.querySelector(".closet-card").getBoundingClientRect();
    const tabs = document.querySelector("[data-sheet-tabs-host]").getBoundingClientRect();
    const wrap = document.querySelector(".closet-card .ce-wrap");
    const cut = [...document.querySelectorAll(".closet-card select[data-ce-model]")].filter((s) => s.getBoundingClientRect().right > wrap.getBoundingClientRect().right + 1).length;
    return { cardTop: Math.round(card.top), tabsBottom: Math.round(tabs.bottom), sideways: wrap.scrollWidth - wrap.clientWidth, cut };
  });
  console.log("closet card:", JSON.stringify(m));
  check(m.cardTop >= m.tabsBottom, "closet card: clear of the page tabs");
  check(m.sideways <= 1 && m.cut === 0, "closet card: the Equipment table fits, no Model menu cut");
  await shot("d05-closet-card-typed");
  await page.keyboard.press("Escape");
  await wait(300);
}

export async function run(kit) {
  const { page, wait, check, shot } = kit;
  // 1. The whole set grid opens with every page above the dock.
  await views(page, wait, "Whole set: grid");
  await wait(1500);
  const grid = await page.evaluate(() => {
    const dock = document.querySelector("[data-dock-slot]")?.getBoundingClientRect();
    const tabs = document.querySelector("[data-sheet-tabs-host]")?.getBoundingClientRect();
    const pages = [...document.querySelectorAll("[data-ws-page]")].map((p) => p.getBoundingClientRect());
    return { dockTop: Math.round(dock.top), tabsBottom: Math.round(tabs.bottom), top: Math.round(Math.min(...pages.map((r) => r.top))), lowest: Math.round(Math.max(...pages.map((r) => r.bottom))), count: pages.length };
  });
  console.log("whole set grid:", JSON.stringify(grid));
  check(grid.count > 20 && grid.lowest <= grid.dockTop, "whole set grid: every page above the dock");
  check(grid.top >= grid.tabsBottom, "whole set grid: the first row under the page tabs");
  await shot("d01-whole-set-grid");
  await views(page, wait, "Whole set: one column");
  await views(page, wait, "One view");

  // 2. Split left and right: one header row, papers in line.
  await views(page, wait, "Split left and right");
  await wait(800);
  const split = await page.evaluate(() => {
    const inPanes = [...document.querySelectorAll(".split-paper")].map((h) => h.shadowRoot?.querySelector(".paper-slot")).filter(Boolean);
    const papers = [...document.querySelectorAll("[data-desk] .paper-slot"), ...inPanes].filter((p) => p.getBoundingClientRect().width > 0).map((p) => Math.round(p.getBoundingClientRect().top));
    const heads = [document.querySelector("[data-sheet-tabs-host] [data-sheet-tab-rail]"), ...document.querySelectorAll("[data-split-pane] .split-head")].filter(Boolean).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; });
    return { papers, heads };
  });
  console.log("split:", JSON.stringify(split));
  check(split.papers.length >= 2 && Math.max(...split.papers) - Math.min(...split.papers) <= 2, "split: the papers line up");
  check(split.heads.length >= 2 && new Set(split.heads.map((x) => x.join())).size === 1, "split: every pane has the same header row");
  await shot("d02-split");
  // The floating header's buttons still work: the pencil moves the desk there, the cross closes the pane.
  await page.click('[data-split-pane="1"] [data-split-work]');
  await wait(1200);
  check(await page.evaluate(() => document.querySelector('[data-split-pane="1"]')?.classList.contains("is-active")), "split: the pencil moves the desk to that pane");
  await page.click('[data-split-pane="0"] [data-split-close]');
  await wait(1200);
  check(await page.evaluate(() => document.querySelectorAll("[data-split-pane]").length <= 1), "split: the cross closes the pane");
  await views(page, wait, "One view");

  // 3 and 4. The closet card with the typed-part form open.
  await closetCard(kit);
}
