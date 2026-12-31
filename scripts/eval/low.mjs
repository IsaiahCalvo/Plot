import { listed, LETTERS, runAction, SKIP } from "./actions.mjs";
import { openPanel, PANELS, rest, share, sleep } from "./kit.mjs";

/** Each control whose middle lies outside the window, or outside a box that does not scroll to it; and a hidden box that slid. */
const outOfReach = () => {
  const out = [];
  for (const el of document.querySelectorAll('button, a[href], input, select, textarea, [role="tab"], [role^="menuitem"], [role="option"]')) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('[inert], [aria-hidden="true"], [data-desk], .ws-labels')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    let cut = x < 0 || y < 0 || x > innerWidth || y > innerHeight, reached = false;
    for (let up = el.parentElement; up; up = up.parentElement) {
      const s = getComputedStyle(up), box = up.getBoundingClientRect();
      const offY = y < box.top || y > box.bottom, offX = x < box.left || x > box.right;
      if ((offY && /auto|scroll/.test(s.overflowY) && up.scrollHeight > up.clientHeight + 1) || (offX && /auto|scroll/.test(s.overflowX) && up.scrollWidth > up.clientWidth + 1)) { reached = true; break; }
      if ((offY && s.overflowY !== "visible") || (offX && s.overflowX !== "visible")) cut = true;
      if (s.position === "fixed") break;
    }
    if (cut && !reached) out.push((el.getAttribute("aria-label") || el.innerText || el.className || el.tagName).toString().trim().replace(/\s+/g, " ").slice(0, 40));
  }
  for (const e of document.querySelectorAll("*")) if (e.scrollTop > 0 && !e.matches(".desk") && getComputedStyle(e).overflowY === "hidden") out.push(`${e.classList[0]} slid up ${Math.round(e.scrollTop)} px`);
  return out;
};

/** A small laptop with large text: every button on every page, panel and window is in the window, or in something that scrolls to it. */
export async function low(bench, check) {
  for (const [width, height] of [[911, 512], [683, 384]]) {
    const wrong = new Map();
    let all = 0;
    const look = async (page, where) => {
      await sleep(200);
      await rest(page);
      all += 1;
      let names = await page.evaluate(outOfReach);
      // What is still on its way out is not a fault: look once more.
      if (names.length) { await sleep(700); const still = await page.evaluate(outOfReach); names = names.filter((name) => still.includes(name)); }
      for (const name of names) if (!wrong.has(name)) wrong.set(name, where);
    };
    await Promise.all(LETTERS.map(async (letters, lane) => {
      const w = await bench.window({ width, height, still: true });
      const { page } = w;
      page.on("filechooser", () => {});
      if (lane === 0) {
        await w.home();
        for (const place of ["Documents", "Projects", "Templates", "Library", "Archive"]) {
          await page.locator(".home-shell button", { hasText: place }).first().evaluate((e) => e.click());
          await look(page, `Home, ${place}`);
        }
      }
      await w.open();
      if (lane === 1 && width >= 768) for (const name of PANELS) { await openPanel(page, name); await look(page, `the ${name} panel`); }
      if (lane === 2) { for (let i = 0; i < 80; i += 1) await page.keyboard.press("Tab"); await look(page, "Tab"); }
      await w.calm();
      // So narrow, the tools sit in one bar at the foot.
      if (width < 768) {
        for (const name of lane === 1 ? ["Find", "Pages", "Blocks"] : lane === 3 ? ["Tools", "Layers", "File"] : []) {
          await page.getByRole("button", { name, exact: true }).filter({ visible: true }).last().click();
          await look(page, name);
          await page.keyboard.press("Escape");
          await sleep(200);
        }
        await w.shut();
        return;
      }
      const found = [...new Map(await listed(page, letters))].filter(([id]) => !SKIP.test(id));
      const mine = found.filter(([id]) => [...id].reduce((sum, one) => sum + one.charCodeAt(0), 0) % LETTERS.length === lane);
      for (const [id, label] of mine) {
        if (await runAction(page, id, label) === "ran") await look(page, label);
        await w.calm();
        if (!(await page.locator(".app.has-project").count())) await w.open();
      }
      await w.shut();
    }));
    await check("Low", `Every button in reach (${width} by ${height})`, () => share(all, [...wrong].map(([name, where]) => `${where}: ${name}`)));
  }
}
