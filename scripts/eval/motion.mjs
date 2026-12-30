// How menus and windows come and go, frame by frame, against the Motion table in docs/suite/SUITE-RULES.md.
import { share, sleep } from "./kit.mjs";

const SKIP = /delete|^Home$|close|full screen|sign (in|up)|download|desktop|undo|redo|^Lock|^Snap is|^[A-Z]\d\d /i;
const EASE = { in: "cubic-bezier(0.33, 1, 0.68, 1)", out: "cubic-bezier(0.32, 0, 0.67, 0)" };

/** Keeps every move that starts, and where each open menu or window stands in each frame. */
const watch = (page) => page.evaluate(() => {
  // A menu or window that leaves is a still copy with no role, so the classes count too.
  const POP = "[role=dialog],[role=menu],[role=listbox],.popover,.dialog,.is-leaving,.is-leaving-pop,.pm-card,.view-card,.home-menu,.home-pop";
  // The search box grows out of its own button, on the panel's time.
  const PANEL = ".command-line, .left-panel, .props-panel, .schedule-dock, .home-preview, [data-panel]";
  globalThis.__evalPop ??= new WeakSet();
  const seen = new Set(), moves = [], places = [];
  let stop = false;
  const started = performance.now();
  const frame = () => {
    if (stop) return;
    for (const a of document.getAnimations()) {
      if (seen.has(a) || !a.effect?.target) continue;
      seen.add(a);
      const keys = a.effect.getKeyframes(), t = a.effect.getComputedTiming();
      moves.push({ target: a.effect.target, name: a.animationName ?? a.transitionProperty ?? "", ms: Math.round(t.duration), ease: t.easing === "linear" ? keys[0]?.easing : t.easing, props: [...new Set(keys.flatMap((k) => Object.keys(k)))].filter((k) => !/offset|easing|composite/i.test(k)) });
    }
    const now = [...document.querySelectorAll(POP)].filter((e) => !e.closest(PANEL) && e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 4);
    for (const e of now.filter((x) => !now.some((y) => y !== x && y.contains(x)))) { const r = e.getBoundingClientRect(); places.push({ e, at: performance.now() - started, x: r.x, y: r.y, w: r.width, h: r.height }); }
    requestAnimationFrame(frame);
  };
  frame();
  globalThis.__evalWatch = () => {
    stop = true;
    const pops = [...new Set(places.map((p) => p.e))];
    return pops.map((e) => {
      const mine = places.filter((p) => p.e === e), last = mine.at(-1);
      // The move may sit on the window or on the cover it stands in.
      const own = moves.filter((m) => m.target === e || (e.matches(".dialog-backdrop,.rw-backdrop,.home-dialog-scrim") && m.target.matches(".dialog,.rw-window,.home-dialog"))), all = moves.filter((m) => m.target === e || (m.target.contains(e) && m.target !== document.body && m.target.id !== "app"));
      const still = mine.filter((p) => p.at > mine[0].at + 260);
      return {
        name: e.id || String(e.className).split(" ").slice(0, 2).join("."),
        dialog: e.matches("[role=dialog][aria-modal=true],.dialog,.home-dialog,.home-dialog-scrim,.dialog-backdrop,.rw-backdrop"),
        own: own.map(({ target, ...m }) => m), all: all.map(({ target, ...m }) => m),
        jump: still.some((p) => Math.abs(p.x - last.x) + Math.abs(p.y - last.y) + Math.abs(p.w - last.w) + Math.abs(p.h - last.h) > 1),
        left: e.isConnected && e.checkVisibility({ visibilityProperty: true }),
      };
    });
  };
});
const seen = (page) => page.evaluate(() => globalThis.__evalWatch());

const wrongWith = (pop, way) => {
  const fades = pop.all.filter((m) => m.props.includes("opacity"));
  const want = pop.dialog ? { in: 150, out: 120 } : { in: 100, out: 80 };
  if (!fades.length) return "shows at once, no fade";
  const why = [];
  const off = fades.find((m) => m.ms !== want[way]);
  if (off) why.push(`${off.ms} ms, not ${want[way]}`);
  const curve = fades.find((m) => m.ease !== EASE[way]);
  if (curve) why.push(`curve ${curve.ease}`);
  // A menu fades where it stands as it goes, as in Survey.
  if ((pop.dialog || way === "in") && !pop.own.some((m) => m.props.some((p) => /^(transform|scale|translate)$/.test(p)))) why.push(pop.dialog ? "does not grow" : "does not slide");
  return why.join(", ");
};

export async function motion(bench, check) {
  const out = { opened: 0, came: [], went: [], jumped: [], shut: 0, moved: [] };
  const run = async (where, begin) => {
    const w = await bench.window();
    const { page } = w;
    await begin(w);
    const names = [...new Set(await page.evaluate(() => [...document.querySelectorAll("button:not(.device-mark,.home-row-main)")].filter((e) => e.getClientRects().length && !e.disabled).map((e) => (e.getAttribute("aria-label") || e.innerText).trim().replace(/\s+/g, " "))))].filter((name) => name && !SKIP.test(name));
    const spots = () => page.evaluate(() => [...document.querySelectorAll(".rail-btn,[data-desk-tool],.app-tab,.home-nav-row")].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("aria-label") || e.innerText, Math.round(r.x), Math.round(r.y), Math.round(r.width)].join(); }));
    // A right press opens the menus no button does.
    for (const name of [...names, ...["home-row-main", "app-tab-open", "sheet-tab"].map((one) => `right press .${one}`)]) {
      const before = await spots();
      await watch(page);
      const spot = await page.evaluate((want) => {
        const right = want.startsWith("right press ") && want.slice(12);
        const e = right ? [...document.querySelectorAll(right)].find((b) => b.getClientRects().length) : [...document.querySelectorAll("button")].find((b) => b.getClientRects().length && !b.disabled && (b.getAttribute("aria-label") || b.innerText).trim().replace(/\s+/g, " ") === want);
        const r = e?.getBoundingClientRect();
        return r && r.x >= 0 && r.right <= innerWidth && r.bottom <= innerHeight ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      }, name);
      if (!spot) { await seen(page); continue; }
      await page.mouse.click(spot.x, spot.y, { button: name.startsWith("right press ") ? "right" : "left" });
      await sleep(420);
      const came = (await seen(page)).filter((pop) => pop.left);
      const after = came.length ? await spots() : before;
      for (const pop of came) {
        out.opened += 1;
        if (process.env.SHOW) console.log(`${where} ${name}: ${pop.name}`);
        const why = wrongWith(pop, "in");
        if (why) out.came.push(`${where} ${name} (${pop.name}): ${why}`);
        if (pop.jump) out.jumped.push(`${where} ${name} (${pop.name})`);
      }
      if (after.length === before.length && after.some((spot, i) => spot !== before[i])) out.moved.push(`${where} ${name}: ${after.find((one, i) => one !== before[i])}`);
      if (came.length) {
        await watch(page);
        await page.keyboard.press("Escape");
        await sleep(300);
        const went = (await seen(page)).filter((one) => !one.left);
        if (went.length) {
          out.shut += 1;
          // Either it fades itself, or its still copy does.
          const whys = went.map((pop) => wrongWith(pop, "out"));
          if (whys.every(Boolean)) out.went.push(`${where} ${name} (${went.at(-1).name}): ${whys.at(-1)}`);
        }
      }
      await w.calm();
      // A press that led elsewhere (another list, another job) is taken back, so the next button is there.
      if ((await spots()).length !== before.length || !(await page.evaluate((job) => Boolean(document.querySelector(".app.has-project")) === job, where === "Job")) || (where === "Home" && /^(Projects|Templates|Library|Archive|Open file)/.test(name))) await begin(w);
    }
    await w.shut();
  };
  await Promise.all([run("Home", (w) => w.home()), run("Job", (w) => w.open())]);
  await check("Motion", "Menus and windows come in the suite's way", () => share(out.opened, out.came));
  await check("Motion", "Menus and windows go in the suite's way", () => share(out.shut, out.went));
  await check("Motion", "Nothing jumps once it is open", () => share(out.opened, out.jumped));
  await check("Motion", "A menu or window that opens moves no bar", () => share(out.opened, out.moved));
}
