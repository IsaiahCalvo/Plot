// Two fingers zoom the plan and change nothing else: with each tool on, with a menu open, from a Device, and again
// after each. One finger still pans, picks and shuts a menu. A finger held on a row opens its menu. Real touches,
// through the browser's own input.
import { openPanel, sleep } from "./kit.mjs";

const NOW = () => ({
  zoom: Number.parseFloat(document.querySelector("[data-desk]").style.getPropertyValue("--desk-zoom")),
  picked: document.querySelectorAll(".device-mark.is-selected").length,
  // The words a point is set with, a started mark, a box being typed in.
  begun: document.querySelectorAll("[data-text-editor]").length + (document.body.hasAttribute("data-drafting") ? 1 : 0),
  marks: document.querySelectorAll("[data-desk] [data-shape-id], [data-desk] .device-mark").length,
  menus: [...document.querySelectorAll(".flyout, .canvas-menu, [role=dialog]")].filter((e) => e.checkVisibility()).length,
  left: Math.round(document.querySelector("[data-desk] [data-viewport]").getBoundingClientRect().left),
});

/** A spot on the bare plan with bare plan 50 px to each side. */
const BARE = () => {
  const r = document.querySelector("[data-viewport]").getBoundingClientRect();
  const free = (x, y) => { const e = document.elementFromPoint(x, y); return e?.closest("[data-viewport]") && !e.closest(".device-mark, [data-shape-id], button, .dock"); };
  for (let y = Math.max(r.y + 60, 120); y < Math.min(r.bottom, innerHeight - 140); y += 12) for (let x = Math.max(r.x + 60, 120); x < Math.min(r.right, innerWidth - 400); x += 12) if ([-50, -25, 0, 25, 50].every((d) => free(x + d, y))) return [x, y];
  return null;
};
const DEVICE = () => {
  const e = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].find((one) => { const r = one.getBoundingClientRect(); const [x, y] = [r.x + r.width / 2, r.y + r.height / 2]; return x > 160 && x < innerWidth - 400 && one.contains(document.elementFromPoint(x, y)); });
  const r = e?.getBoundingClientRect();
  return r ? [r.x + r.width / 2, r.y + r.height / 2] : null;
};

export async function fingers(bench, check) {
  await Promise.all([twoFingers(bench, check), heldRows(bench, check)]);
}

async function twoFingers(bench, check) {
  await check("fingers", "Two fingers zoom and change nothing else", async () => {
    const w = await bench.window({ width: 1180, height: 820, touch: true });
    const { page } = w;
    await w.open("Sample Two-Story School");
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, spots) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: spots.map(([x, y], id) => ({ x, y, id })) });
    const two = async ([x, y]) => {
      await touch("touchStart", [[x - 40, y]]);
      await sleep(40);
      await touch("touchStart", [[x - 40, y], [x + 40, y]]);
      for (let i = 1; i <= 8; i += 1) { await touch("touchMove", [[x - 40 - i * 3, y], [x + 40 + i * 3, y]]); await sleep(16); }
      await touch("touchEnd", []);
      await sleep(700);
    };
    const tap = async (at) => { const down = touch("touchStart", [at]); await sleep(40); await Promise.all([down, touch("touchEnd", [])]); await sleep(450); };
    const fit = async () => { await page.keyboard.press("Control+0"); await sleep(800); };
    const wrong = [];
    let looks = 0;
    const say = (bad, words) => { looks += 1; if (bad) wrong.push(words); };
    const zooms = async (what, from) => {
      const was = await page.evaluate(NOW);
      const at = from ?? (await page.evaluate(BARE));
      if (!at) throw new Error(`no bare plan for ${what}`);
      await two(at);
      const is = await page.evaluate(NOW);
      say(is.zoom < was.zoom * 1.2, `${what}: two fingers did not zoom`);
      say(is.marks !== was.marks || is.begun !== was.begun || is.picked !== was.picked || is.menus !== was.menus, `${what}: more than the zoom changed: ${JSON.stringify(was)} to ${JSON.stringify(is)}`);
    };
    const tools = await page.evaluate(() => [...new Set([...document.querySelectorAll("[data-desk-tool]")].map((e) => e.dataset.deskTool))]);
    for (const tool of ["select", "pan", "line", "rectangle", "circle", "polyline", "polygon", "arc", "pen", "erase", "text", "callout", "cloud", "measure"].filter((one) => tools.includes(one))) {
      await fit();
      await page.evaluate((t) => document.querySelector(`[data-desk-tool="${t}"]`).click(), tool);
      await sleep(200);
      await zooms(tool);
      await w.calm();
    }
    await page.evaluate(() => document.querySelector('[data-desk-tool="select"]').click());
    for (const menu of ["g-sets", "zoom", "bars"]) {
      await fit();
      await page.evaluate((m) => document.querySelector(`[data-flyout="${m}"]`).click(), menu);
      await sleep(250);
      await zooms(`the ${menu} menu`);
      await tap(await page.evaluate(BARE));
      say((await page.evaluate(NOW)).menus > 0, `the ${menu} menu: one finger beside it leaves it open`);
      await w.calm();
    }
    await fit();
    const device = await page.evaluate(DEVICE);
    await zooms("a Device under the first finger", [device[0] + 40, device[1]]);
    await fit();
    await tap(await page.evaluate(DEVICE));
    say((await page.evaluate(NOW)).picked !== 1, "a tap does not pick a Device after two fingers");
    await zooms("a picked Device");
    const was = await page.evaluate(NOW);
    const [x, y] = await page.evaluate(BARE);
    await touch("touchStart", [[x, y]]);
    for (let i = 1; i <= 8; i += 1) { await touch("touchMove", [[x + i * 8, y]]); await sleep(16); }
    await touch("touchEnd", []);
    await sleep(700);
    const is = await page.evaluate(NOW);
    say(Math.abs(is.left - was.left) < 40 || Math.abs(is.zoom - was.zoom) > 0.001, "one finger does not pan");
    for (const what of w.errors) wrong.push(`an error: ${what.slice(0, 160)}`);
    await w.shut();
    return { score: Math.max(0, 1 - wrong.length / looks), note: wrong.length ? wrong.join("; ") : `${looks} looks` };
  });
}

const MENUS = () => [...document.querySelectorAll(".canvas-menu, .home-menu, [role=menu]")].filter((e) => e.checkVisibility()).length;

/** An iPad sends no right-click for a held finger, so the browser's own is kept from the page: Plot has to make it. */
async function heldRows(bench, check) {
  await check("fingers", "A finger held on a row opens its menu, as a right-click does, and a tap still taps", async () => {
    const wrong = [];
    let looks = 0;
    const window = async () => {
      const w = await bench.window({ width: 1180, height: 820, touch: true });
      await w.context.addInitScript(() => addEventListener("contextmenu", (e) => { if (e.isTrusted) { e.preventDefault(); e.stopImmediatePropagation(); } }, true));
      const line = await w.context.newCDPSession(w.page);
      const press = async (sel, ms) => {
        const at = await w.page.evaluate((s) => {
          for (const e of document.querySelectorAll(s)) {
            const r = e.getBoundingClientRect(), x = r.x + Math.min(r.width / 2, 60), y = r.y + r.height / 2;
            if (e.checkVisibility() && e.contains(document.elementFromPoint(x, y))) return { x, y };
          }
          return null;
        }, sel);
        if (!at) return null;
        // Not waited for: a busy page answers late, and a tap would turn into a hold. A real finger lifts when it lifts.
        const down = line.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
        await sleep(ms);
        await Promise.all([down, line.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })]);
        await sleep(500);
        return w.page.evaluate(MENUS);
      };
      const held = async (name, sel, show = async () => {}) => {
        await show();
        looks += 2;
        const tapped = await press(sel, 60);
        if (tapped !== 0) wrong.push(`${name}: ${tapped === null ? "not there" : "a tap opens the menu"}`);
        await w.calm();
        await show();
        if (!(await press(sel, 700))) wrong.push(`${name}: a held finger opens no menu`);
        await w.calm();
      };
      return { ...w, press, held };
    };
    const home = async () => {
      const w = await window();
      await w.home();
      looks += 1;
      if (!(await w.press(".home-row[data-home-doc]", 700))) wrong.push("a file on Home: a held finger opens no menu");
      await w.home();
      await w.page.getByText("Projects", { exact: true }).first().click();
      await sleep(600);
      looks += 1;
      if (!(await w.press(".home-project-item", 700))) wrong.push("a project: a held finger opens no menu");
      wrong.push(...w.errors);
      await w.shut();
    };
    const job = async () => {
      const w = await window();
      await w.open();
      await w.held("a page tab", ".sheet-tab:nth-child(n+4)");
      await w.held("the document's tab", "[data-app-tab]");
      for (const [panel, name, sel] of [["Pages", "a Section", ".sl-head"], ["Pages", "a page", "[data-sheet-row]"], ["Layers", "a Layer", ".layer-row"], ["Blocks", "a Block", ".tile[data-block-id]"], ["Annotations", "an annotation", "[data-markup]"]]) {
        // Escape after a tap can shut the panel, so it is opened again before the hold.
        await w.held(name, sel, async () => { await openPanel(w.page, panel); await sleep(500); });
      }
      wrong.push(...w.errors);
      await w.shut();
    };
    await Promise.all([home(), job()]);
    return { score: Math.max(0, 1 - wrong.length / looks), note: wrong.length ? wrong.join("; ") : `${looks} looks` };
  });
}
