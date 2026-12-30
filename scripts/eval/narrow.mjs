import { listed, runAction } from "./actions.mjs";
import { share, sleep } from "./kit.mjs";

// Home in a narrow window: every button whole and in reach, every name with room to read, the page's title on one line.
const HOME_PAGES = [["Documents", ""], ["Projects", ""], ["Templates", "Job templates"], ["Templates", "Blocks"], ["Templates", "Typicals"]];
export async function narrow(bench, check) {
  const w = await bench.window({ still: true });
  const { page } = w;
  await w.open("Sample Two-Story School");
  await page.locator('.app-tab,[aria-label="Home"]').first().click();
  await sleep(600);
  const wrong = [];
  let all = 0;
  for (const width of [640, 760, 960]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [place, tab] of HOME_PAGES) {
      await page.locator(".home-nav-row", { hasText: place }).first().click();
      if (tab) await page.getByText(tab, { exact: true }).first().click();
      await sleep(350);
      const seen = await page.evaluate(() => {
        const bad = [];
        let count = 0;
        for (const e of document.querySelectorAll(".home-shell :is(button, input, a, .landing-row-title)")) {
          const r = e.getBoundingClientRect();
          if (!r.width || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
          count += 1;
          let left = 0, right = innerWidth;
          for (let up = e.parentElement; up && up !== document.body; up = up.parentElement) {
            if (getComputedStyle(up).overflowX === "visible") continue;
            const box = up.getBoundingClientRect();
            left = Math.max(left, box.left);
            right = Math.min(right, box.right);
          }
          const name = (e.getAttribute("aria-label") || e.textContent || e.className).trim().slice(0, 30);
          if (r.left < left - 1 || r.right > right + 1) bad.push(`${name} is cut off`);
          else if (e.matches(".landing-row-title") && e.scrollWidth > e.clientWidth && r.width < 90) bad.push(`${name} has ${Math.round(r.width)} px`);
        }
        const title = document.querySelector(".home-head-title .landing-title");
        if (title && title.getBoundingClientRect().height > 24) bad.push("the title breaks");
        return { count, bad };
      });
      all += seen.count;
      wrong.push(...seen.bad.map((words) => `${width} px, ${tab || place}: ${words}`));
    }
  }
  await check("Narrow", "Home: every button in reach, every name with room", () => share(Math.max(1, all), wrong));
  await w.shut();
  await Promise.all([narrowJob(bench, check), besidePanel(bench, check)]);
}

/** An open job in a narrow window: what floats at the left stands clear of the tools, whatever rows they take. */
async function narrowJob(bench, check) {
  const wrong = { panel: [], over: [], find: [] };
  let panels = 0, finds = 0, cards = 0;
  await Promise.all([[1100, 800], [1024, 768], [911, 700], [800, 640]].map(async ([width, height]) => {
    const w = await bench.window({ width, height, still: true });
    const { page } = w;
    await w.open();
    const cover = (what) => page.evaluate((selector) => {
      const e = [...document.querySelectorAll(selector)].find((one) => one.checkVisibility());
      if (!e) return null;
      const r = e.getBoundingClientRect(), bars = document.querySelector("[data-dock-slot]").getBoundingClientRect();
      return Math.round(Math.min(r.bottom, bars.bottom) - Math.max(r.top, bars.top)) * (r.left < bars.right && r.right > bars.left ? 1 : 0);
    }, what);
    const names = await page.locator(".icon-rail [data-left-panel]").evaluateAll((list) => [...new Set(list.filter((e) => e.checkVisibility()).map((e) => e.dataset.leftPanel))]);
    for (const name of names) {
      await page.locator(`.icon-rail [data-left-panel="${name}"]`).click();
      await sleep(250);
      panels += 1;
      if ((await cover("[data-left-panel-host]")) > 1) wrong.panel.push(`${width} px, ${name}`);
      if (name === "layers") {
        // A tool brings its settings row and its own rows over the dock.
        await page.keyboard.press("t");
        await sleep(350);
        panels += 1;
        if ((await cover("[data-left-panel-host]")) > 1) wrong.panel.push(`${width} px, ${name} with the text tool`);
        await page.keyboard.press("Escape");
        await sleep(200);
      }
    }
    await page.locator(`.icon-rail [data-left-panel="${names.at(-1)}"]`).click();
    await w.calm();
    await page.keyboard.press("Control+k");
    await sleep(300);
    finds += 1;
    const field = await page.locator("[data-command-input]").evaluate((e) => e.getBoundingClientRect().width);
    if (field < 140) wrong.find.push(`${width} px: ${Math.round(field)} px`);
    await w.calm();
    await page.getByRole("button", { name: "Calibrate Drawing Scale" }).first().click();
    await sleep(500);
    cards += 1;
    const over = await cover(".calibrate-card");
    if (over === null || over > 1) wrong.over.push(`${width} px: ${over}`);
    await w.shut();
  }));
  await check("Narrow", "A side panel ends above the tools, with a tool's settings on too", () => share(Math.max(1, panels), wrong.panel));
  await check("Narrow", "The command search has room to read what is typed", () => share(Math.max(1, finds), wrong.find));
  await check("Narrow", "The drawing scale card stands clear of the tools", () => share(Math.max(1, cards), wrong.over));
}

/** With a side panel open, or the window split, what the desk shows him is whole and on top: at 900 px messages and the scale card lay under the panel. */
async function besidePanel(bench, check) {
  const wrong = [], rows = [];
  let all = 0, tables = 0;
  await Promise.all([[1024, 768], [900, 620], [820, 640]].map(async ([width, height]) => {
    const w = await bench.window({ width, height, still: true });
    const { page } = w;
    await w.open();
    /** Hidden or cut parts of what matches: five points of each must meet it first. */
    const see = async (where, selector, must = 1, middle = false) => {
      const got = await page.evaluate(([q, one]) => {
        const list = [...document.querySelectorAll(q)].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width);
        return { count: list.length, bad: list.filter((e) => {
          const was = e.style.pointerEvents;
          e.style.pointerEvents = "auto";
          const r = e.getBoundingClientRect(), x = Math.min(6, r.width / 3), y = Math.min(6, r.height / 3);
          const met = [[r.left + x, r.top + y], [r.right - x, r.top + y], [r.left + x, r.bottom - y], [r.right - x, r.bottom - y], [r.left + r.width / 2, r.top + r.height / 2]].slice(one ? -1 : 0).every(([px, py]) => { const top = document.elementFromPoint(px, py); return top && (e.contains(top) || top.contains(e) && getComputedStyle(e).display === "inline"); });
          e.style.pointerEvents = was;
          return !met;
        }).map((e) => (e.getAttribute("aria-label") || e.innerText || e.className).trim().slice(0, 40)) };
      }, [selector, middle]);
      all += Math.max(must, got.count);
      if (got.count < must) wrong.push(`${width} px, ${where}: nothing to see`);
      wrong.push(...got.bad.map((name) => `${width} px, ${where}: ${name}`));
    };
    const trim = (await listed(page, ["t"])).find(([, label]) => label === "Trim margins")?.[0];
    await w.calm();
    await page.locator('.icon-rail button[aria-label^="Annotations"]').first().click();
    await sleep(400);
    await see("page strip", ".sheet-tab-rail > button, .tab-views");
    await runAction(page, trim, "Trim margins");
    await sleep(400);
    await see("a message", ".toast");
    await runAction(page, "calibrate", "Calibrate Drawing Scale");
    await sleep(600);
    await see("scale card", ".calibrate-card");
    await see("Viewport", ".mode-strip :is(.mode-pill, button)", 2);
    await page.keyboard.press("Escape");
    await w.calm();
    await page.locator(".tab-views").first().click();
    await sleep(250);
    await page.getByText("Whole set: one column", { exact: true }).click();
    await sleep(900);
    await runAction(page, "calibrate", "Calibrate Drawing Scale");
    await sleep(600);
    await see("scale card in the whole set", ".calibrate-card");
    await page.keyboard.press("Escape");
    await w.calm();
    await page.locator(".tab-views").first().click();
    await sleep(250);
    await page.getByText("One view", { exact: true }).click();
    await sleep(500);
    await w.open();
    await page.locator('[data-flyout="g-sets"]').first().click();
    await sleep(400);
    await see("Saved tools", ".dock-sets");
    await see("the rail beside it", ".rail-account button, .icon-rail > button", 1, true);
    await w.calm();
    await runAction(page, "add-sheet", "Add a Page");
    await sleep(700);
    await page.evaluate(() => document.querySelector(".left-pane:not([hidden]) [data-left-close]")?.click());
    await sleep(300);
    for (const way of ["Split left and right", "Split top and bottom"]) {
      await page.locator(".tab-views").first().click();
      await sleep(250);
      await page.getByText(way, { exact: true }).click();
      await sleep(900);
      const cut = await page.evaluate(() => {
        const box = document.querySelector("[data-viewport-empty]").getBoundingClientRect(), card = document.querySelector(".viewport-empty-card").getBoundingClientRect();
        return Math.round(Math.max(box.left - card.left, card.right - box.right, box.top - card.top, card.bottom - box.bottom));
      });
      all += 1;
      if (cut > 1) wrong.push(`${width} px, ${way}: the plan's card is cut by ${cut} px`);
    }
    // The split is still open, then one view.
    const cameras = (await listed(page, ["c"])).find(([, label]) => label === "Camera Schedule")?.[0];
    await w.calm();
    for (const way of ["split", "one view"]) {
      if (way === "one view") { await page.locator(".tab-views").first().click(); await sleep(250); await page.getByText("One view", { exact: true }).click(); await sleep(500); }
      await runAction(page, cameras, "Camera Schedule");
      await sleep(700);
      const got = await page.evaluate(() => {
        const card = document.querySelector(".schedule-card").getBoundingClientRect(), tools = Math.min(...[...document.querySelectorAll("[data-dock],[data-bottom-strip]")].map((e) => e.getBoundingClientRect()).filter((r) => r.top > card.top).map((r) => r.top), card.bottom);
        const grid = [...document.querySelectorAll(".sc-grid tbody tr")];
        let clip = tools;
        for (let up = grid[0]?.parentElement; up && up !== document.body; up = up.parentElement) if (getComputedStyle(up).overflowY !== "visible") clip = Math.min(clip, up.getBoundingClientRect().bottom);
        return grid.filter((e) => e.getBoundingClientRect().bottom <= clip + 1).length;
      });
      tables += 1;
      if (got < 3) rows.push(`${width} by ${height}, ${way}: ${got}`);
      await page.locator("[data-close-schedule]").first().click();
      await sleep(400);
    }
    await w.shut();
  }));
  await check("Narrow", "A Schedule in a low window shows three rows or more", () => share(Math.max(1, tables), rows));
  await check("Narrow", "Beside a side panel, or in a split, what he needs is whole and on top", () => share(all, wrong));
}
