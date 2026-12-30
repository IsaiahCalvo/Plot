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
  await narrowJob(bench, check);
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
