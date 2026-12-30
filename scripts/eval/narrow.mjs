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
}
