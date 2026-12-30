// Things that lie on each other: every tool, a pick of each kind and a side panel are tried together, in three window
// sizes, and each button and grabber must be free to press. Also: the mouse says what a press on a grabber does while
// the tool that made the mark is still on, and Fit page puts the page in the middle of the free room. The idea and
// its shape are Survey's (scripts/evals/areas/clash.mjs).
import { sleep } from "./kit.mjs";

/** Every button and grabber something else covers, as words. */
const COVERED = () => {
  const bad = [];
  const name = (e) => `${e.getAttribute("aria-label") || e.innerText || [...e.attributes].find((a) => a.name.startsWith("data-"))?.name || e.className?.baseVal || e.className || e.tagName}`.trim().replace(/\s+/g, " ").slice(0, 36);
  // The part of a box its scrolling parents leave in sight.
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    let [l, t, x, b] = [Math.max(0, r.left), Math.max(0, r.top), Math.min(innerWidth, r.right), Math.min(innerHeight, r.bottom)];
    for (let up = e.parentElement; up; up = up.parentElement) {
      const s = getComputedStyle(up);
      if (s.overflowX === "visible" && s.overflowY === "visible") continue;
      const u = up.getBoundingClientRect();
      l = Math.max(l, u.left); t = Math.max(t, u.top); x = Math.min(x, u.right); b = Math.min(b, u.bottom);
    }
    return x - l > 6 && b - t > 6 ? { l, t, x, b } : null;
  };
  const LAYERS = "[role=dialog],[role=menu],[role=listbox],[data-selection-bar],[data-turn-pill],[data-minimap],.command-card,.command-bar,.dock,.sheet-tabs,.left-panel,.props-panel,.icon-rail,.right-strip,.bottom-strip,.top-bar,[data-schedule],.toast";
  const layer = (e) => e.closest(LAYERS) || e;
  for (const e of document.querySelectorAll("button,[role=menuitem],[role=tab],input,select,[data-handle]")) {
    // What stands on the plan can lie under the bar over a pick, on purpose.
    if (e.closest(".device-mark,[data-shape-id],.paper button:not([data-handle])")) continue;
    if (e.closest("[inert],[aria-hidden=true],[data-paint-kept].is-leaving-pop") || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.disabled || getComputedStyle(e).pointerEvents === "none") continue;
    const s = seen(e);
    if (!s) continue;
    const dots = [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]].map(([x, y]) => document.elementFromPoint(s.l + (s.x - s.l) * x, s.t + (s.b - s.t) * y));
    const over = dots.filter((d) => d && d !== e && !e.contains(d) && !d.contains(e) && layer(d) !== layer(e));
    if (over.length < 2) continue;
    if (e.matches("[data-handle]") && over.every((d) => d.closest("[data-handle]"))) continue;
    // A mark drawn half under a bar has its grabbers there: he moves the page, as in any such app.
    if (e.matches("[data-handle]") && over.every((d) => d.closest(".dock,.sheet-tabs,.left-panel,.props-panel,.command-bar,.command-card,[data-dock-slot]"))) continue;
    // A panel that floats over a narrow window covers the desk's own things.
    if (over.every((d) => d.closest(".left-panel")) && e.closest(".region-desk,.sheet-tabs")) continue;
    bad.push(`${name(e)} under ${name(layer(over[0]))}${over.length < 5 ? ` (${over.length} of 5 points)` : ""}`);
  }
  for (const e of document.querySelectorAll("[data-selection-bar],[data-turn-pill],.command-card,.command-bar,.dock,.toast,.props-panel,.left-panel")) {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = e.getBoundingClientRect();
    if (r.width && (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)) bad.push(`${name(e)} out of the window`);
  }
  // A tool's choices stay inside their card: beside a side panel Measure's last two ran under its edge.
  for (const card of document.querySelectorAll(".command-card,.command-bar")) {
    if (!card.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const c = card.getBoundingClientRect();
    for (const e of card.querySelectorAll("button,input")) {
      const r = e.getBoundingClientRect();
      if (r.width && !e.closest(".popover,[role=menu]") && (r.right > c.right + 1 || r.left < c.left - 1)) bad.push(`${name(e)} runs out of its card`);
    }
  }
  return [...new Set(bad)];
};

/** A drop-down says its value: what it shows is in what a screen reader is told. */
const UNSAID = () => [...document.querySelectorAll("button[aria-haspopup=listbox],button[role=combobox],[data-select-button]")].filter((e) => e.checkVisibility() && e.innerText.trim() && e.getAttribute("aria-label")).filter((e) => {
  const said = `${e.getAttribute("aria-label")} ${e.getAttribute("aria-valuetext") ?? ""} ${(e.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ")}`.toLowerCase();
  return !said.includes(e.innerText.trim().toLowerCase().replace(/\s+/g, " "));
}).map((e) => `${e.getAttribute("aria-label")} does not say “${e.innerText.trim().slice(0, 30)}”`);

const SIZES = [[1440, 900], [1180, 820], [920, 760]];
const PANELS = ["no panel", "Pages", "Layers"];
const MAKES = ["rectangle", "circle", "line", "cloud", "text", "callout", "polyline"];

export async function clash(bench, check) {
  const only = process.env.SIZE ? SIZES.filter(([w]) => String(w) === process.env.SIZE) : SIZES;
  const rounds = only.flatMap(([width, height]) => PANELS.map((panel) => ({ width, height, panel })));
  // Five windows at a time: nothing here is timed.
  await Promise.all([0, 1, 2, 3, 4].map(async () => { for (let round = rounds.shift(); round; round = rounds.shift()) {
    const { width, height, panel } = round;
    await check("Nothing in the way", `${width} by ${height}, ${panel}`, async () => {
      const w = await bench.window({ width, height, light: panel === "Layers" });
      const { page } = w;
      const m = page.mouse;
      await w.open("Sample Two-Story School");
      const wrong = [];
      let looks = 0;
      const look = async (when) => {
        looks += 1;
        const bad = await page.evaluate(COVERED);
        if (!bad.length) return;
        wrong.push(`${when}: ${bad.slice(0, 4).join(", ")}${bad.length > 4 ? ` and ${bad.length - 4} more` : ""}`);
        if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/clash-${width}-${panel}-${when.replace(/\W+/g, "-")}.png` });
      };
      if (panel !== "no panel") { await page.locator(`.icon-rail button[aria-label^="${panel}"]`).first().click(); await sleep(600); }
      const room = () => page.evaluate(() => {
        const d = document.querySelector("[data-desk]").getBoundingClientRect(), p = document.querySelector("[data-desk] .paper-slot").getBoundingClientRect();
        const r = document.querySelector(".left-panel")?.getBoundingClientRect();
        // In a narrow window the panel floats over the plan on purpose: the page keeps the middle of the whole desk.
        const floats = r?.width && document.querySelector(".region-desk").getBoundingClientRect().left < r.left;
        const left = floats ? d.left : Math.max(d.left, r?.width ? r.right : 0);
        return { left, right: d.right, top: d.top, bottom: d.bottom, page: [p.left, p.right] };
      });
      await look("nothing picked");
      // A Device, a corner of the page at a time.
      const devices = await page.evaluate(() => {
        const all = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })
          .filter(([x, y]) => document.elementFromPoint(x, y)?.closest(".device-mark"));
        const far = (f) => [...all].sort((a, b) => f(a) - f(b))[0];
        return [...new Set([far(([x, y]) => x + y), far(([x, y]) => -x + y), far(([x, y]) => x - y), far(([x, y]) => -x - y)])];
      });
      for (const [i, at] of devices.entries()) { await m.click(...at); await m.move(at[0] + 3, at[1] + 70); await sleep(450); await look(`a Device picked, corner ${i + 1}`); await w.calm(); }
      // Each tool makes its mark. The tool is still on: the mouse over a grabber says what a press there does.
      const box = await room();
      const x0 = box.left + (box.right - box.left) * 0.42, y0 = box.top + (box.bottom - box.top) * 0.4;
      for (const tool of MAKES) {
        await page.evaluate((id) => document.querySelector(`[data-desk-tool="${id}"]`)?.click(), tool);
        // A panel makes room for the tool's cards in a glide of 200 ms.
        await sleep(450);
        await look(`${tool} on`);
        await m.move(x0, y0); await m.down(); await m.move(x0 + 60, y0 + 40, { steps: 4 }); await m.move(x0 + 130, y0 + 70, { steps: 4 }); await m.up();
        if (tool === "polyline") { await m.click(x0 + 130, y0 + 70); await page.keyboard.press("Enter"); }
        await sleep(350);
        if (await page.evaluate(() => document.activeElement?.matches("textarea,[contenteditable=true],[contenteditable='']"))) { await page.keyboard.type("Door 4"); await page.keyboard.press("Escape"); }
        await sleep(500);
        await look(`${tool} drawn`);
        const grips = await page.evaluate(() => [...document.querySelectorAll("[data-desk] [data-handle]")].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, e.dataset.handle]; }));
        // A dot half way along a line adds a point there: its cross says so.
        const shapes = [];
        for (const [x, y, id] of grips) {
          await m.move(x, y);
          await sleep(30);
          const cursor = await page.evaluate(([px, py]) => { const e = document.elementFromPoint(px, py); return e?.closest("[data-handle]") ? getComputedStyle(e).cursor : null; }, [x, y]);
          if (cursor && !/^m\d/.test(id) && /^(crosshair|text|default|auto|none)$/.test(cursor)) shapes.push(`${id} ${cursor}`);
        }
        looks += 1;
        if (shapes.length) wrong.push(`${tool} drawn: the mouse does not say a grabber is one: ${shapes.slice(0, 4).join(", ")}`);
        await w.calm();
      }
      for (const tool of ["measure", "dimension", "wall", "opening", "pathway", "array"]) {
        await page.evaluate((id) => document.querySelector(`[data-desk-tool="${id}"]`)?.click(), tool);
        await sleep(450);
        await look(`${tool} on`);
        await w.calm();
      }
      looks += 1;
      const quiet = await page.evaluate(UNSAID);
      if (quiet.length) wrong.push(quiet.slice(0, 5).join("; "));
      // A Schedule open under the plan, then a tool: the tool's own bars stand over the plan, never over the rows.
      await page.locator('.icon-rail button[aria-label^="Schedules"]').first().click();
      await page.locator(".left-panel button:visible", { hasText: "Camera Schedule" }).first().click();
      await sleep(900);
      await page.evaluate(() => document.querySelector('[data-desk-tool="rectangle"]')?.click());
      await sleep(600);
      looks += 1;
      const lies = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect();
        const table = document.querySelector(".schedule-dock"), tools = document.querySelector("[data-dock]");
        if (!table?.checkVisibility()) return "the Schedule did not open";
        const bars = [...document.querySelectorAll("[data-dock-slot] .command-bar,[data-dock-slot] .command-card,[data-dock-slot] .style-row")].filter((e) => e.checkVisibility());
        if (!bars.length) return "the tool shows no bar";
        if (bars.some((e) => box(e).bottom > box(table).top + 0.5)) return "the tool's bars lie on the Schedule's rows";
        const panel = document.querySelector(".left-panel:not([hidden])");
        return panel?.checkVisibility() && getComputedStyle(panel).position === "absolute" && box(panel).bottom > box(table).top + 0.5 && box(tools).width ? "the side panel ends under the Schedule" : "";
      });
      if (lies) wrong.push(`Schedule and rectangle: ${lies}`);
      await page.keyboard.press("Escape");
      await page.locator(".schedule-dock").getByRole("button", { name: /^Close/ }).first().click();
      await sleep(600);
      if (panel !== "no panel" && width > 1024) { await page.locator(`.icon-rail button[aria-label^="${panel}"]`).first().click(); await sleep(600); }
      // The whole page in view stands in the middle of the room the panels leave.
      await page.keyboard.press("Control+0");
      await sleep(900);
      const far = await room();
      looks += 1;
      const off = Math.round((far.page[0] + far.page[1]) / 2 - (far.left + far.right) / 2);
      if (Math.abs(off) > 12) wrong.push(`Fit page leaves the page ${off} px off the middle of the free room`);
      if (process.env.LOG) console.log(width, panel, "page off the middle by", off, JSON.stringify(far));
      for (const what of w.errors) wrong.push(`an error: ${what.slice(0, 160)}`);
      if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/clash-${width}-${panel}-far.png` });
      await w.shut();
      return { score: Math.max(0, 1 - wrong.length / looks), note: wrong.length ? wrong.join("; ") : `${looks} looks` };
    });
  } }));
}
