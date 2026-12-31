// Steady: nothing works while nobody touches it, what keeps one size keeps it in every frame of a zoom, and a bar goes with its mark.
import { runAction } from "./actions.mjs";
import { openPanel, PANELS, sleep } from "./kit.mjs";

const UNDER = 15;
const ZOOM_PARTS = ".kit-dot, .handle-rotate, .handle-pin, .handle-endpoint, .handle-pad, .text-tick, .selection-bar, .text-edit-bar";

export async function steady(bench, check) {
  const w = await bench.window({ light: true });
  const { page } = w;
  const cdp = await w.context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const work = async () => (await cdp.send("Performance.getMetrics")).metrics.find((one) => one.name === "TaskDuration").value * 1000;
  const busy = {};
  /** The least work in any one second, given up to eight: saving and getting the next page ready come first. */
  const atRest = async (name) => {
    await sleep(900);
    const seconds = [];
    for (let i = 0; i < 8 && !(Math.min(...seconds) < UNDER); i += 1) { const was = await work(); await sleep(1000); seconds.push(await work() - was); }
    busy[name] = Math.min(...seconds);
  };
  const tab = async (name) => { await page.locator(".sheet-tab", { hasText: name }).first().click(); await sleep(900); };
  const arm = async (tool) => { await w.calm(); await page.evaluate((name) => document.querySelector(`[data-desk-tool="${name}"]`)?.click(), tool); await sleep(250); };
  const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(...to, { steps: 4 }); await page.mouse.up(); await sleep(500); };
  const zoom = async (at, steps, wait = 60) => { await page.mouse.move(...at); await page.keyboard.down("Control"); for (const step of steps) { await page.mouse.wheel(0, step); await sleep(wait); } await page.keyboard.up("Control"); await sleep(600); };
  const press = (label) => page.evaluate((words) => { const found = [...document.querySelectorAll("button[aria-label]")].find((one) => words.includes(one.getAttribute("aria-label")) && one.getBoundingClientRect().width); found?.click(); return !!found; }, [label].flat());
  /** What every frame showed, read right after it was drawn: a read inside the frame would see the app half way through. */
  const film = async (act, look, arg) => {
    await page.evaluate(([body, given]) => {
      const read = new Function("arg", `return (${body})(arg)`), line = new MessageChannel();
      window.__frames = []; window.__filming = true;
      line.port1.onmessage = () => window.__frames.push(read(given));
      const next = () => { line.port2.postMessage(0); if (window.__filming) requestAnimationFrame(next); };
      requestAnimationFrame(next);
    }, [look.toString(), arg]);
    await act();
    await sleep(500);
    return page.evaluate(() => { window.__filming = false; return window.__frames; });
  };

  /** How much the parts changed size while the page grew, and by how much the page did. */
  const sizes = async (at) => {
    // From a little nearer than Fit: on a page far away the handles shrink with it, as Survey's do.
    await zoom(at, [-120]);
    const frames = await film(() => zoom(at, [-120, -120, -120, 120, 120, 120]), (parts) => {
      const seen = {}, count = {};
      for (const node of document.querySelectorAll(parts)) {
        const r = node.getBoundingClientRect(), name = String(node.className.baseVal ?? node.className);
        count[name] = (count[name] ?? 0) + 1;
        if (r.width) seen[`${name} ${count[name]}`] = Math.max(r.width, r.height);
      }
      return { page: document.querySelector("[data-viewport]").getBoundingClientRect().width, seen };
    }, ZOOM_PARTS);
    const by = {};
    for (const { seen } of frames) for (const [name, size] of Object.entries(seen)) (by[name] ??= []).push(size);
    const grew = Math.max(...frames.map((one) => one.page)) / Math.min(...frames.map((one) => one.page));
    const off = Object.entries(by).map(([name, all]) => [name, Math.max(...all) - Math.min(...all)]).filter(([, by]) => by > 1);
    return { ok: Object.keys(by).length > 0 && grew > 1.3 && off.length === 0, note: `${Object.keys(by).length} parts, page grew ${grew.toFixed(1)} times${off.length ? `; ${off[0][0]} by ${off[0][1].toFixed(1)} px` : ""}` };
  };

  /** Frames where the bar was off its mark, and whether it ended beside it. A bar held in by the edge of the view may stand off. */
  const stays = async (act, mark, bar) => {
    const frames = (await film(act, ([one, other]) => {
      const box = (which) => [...document.querySelectorAll(which)].map((node) => node.getBoundingClientRect()).find((r) => r.width);
      const a = box(one), b = box(other), desk = document.querySelector("[data-desk]").getBoundingClientRect();
      return a && b ? { at: a.left + a.width / 2, off: Math.abs(b.left + b.width / 2 - a.left - a.width / 2), held: b.left - desk.left < 12 || desk.right - b.right < 12 } : null;
    }, [mark, bar]));
    const both = frames.filter(Boolean), moved = both.length ? Math.max(...both.map((one) => Math.abs(one.at - both[0].at))) : 0;
    const late = both.filter((one) => one.off > 1.5 && !one.held).length;
    return { ok: moved > 5 && late === 0 && both.length > frames.length * 0.9, note: `moved ${moved.toFixed(0)} px, ${late} of ${both.length} frames late` };
  };
  const both = (all) => ({ score: all.filter((one) => one.ok).length / all.length, note: all.map((one) => `${one.name}: ${one.note}`).join("; ") });

  // A picture drawn in the window puts its fonts in the page, and the browser lays the whole list out again for each.
  await page.addInitScript(() => { window.__fonts = []; document.fonts?.addEventListener("loadingdone", (event) => window.__fonts.push(...event.fontfaces.map((one) => one.family))); });
  await w.home();
  await sleep(4000);
  const pictures = await page.evaluate(() => { const rows = [...document.querySelectorAll("[data-home-thumb]")]; return { all: rows.length, shown: rows.filter((one) => one.querySelector("img")).length, fonts: window.__fonts.filter((one) => !one.includes("Geist")) }; });
  await check("Steady", "Home's small pictures come without laying the list out again", async () => ({ score: pictures.all > 0 && pictures.shown === pictures.all && pictures.fonts.length === 0 ? 1 : 0, note: `${pictures.shown} of ${pictures.all} pictures, ${pictures.fonts.length} of their fonts put in the page${pictures.fonts.length ? `: ${pictures.fonts.slice(0, 3)}` : ""}` }));
  await atRest("Home");
  await w.open();
  await tab("B01");
  await sleep(3000);
  await atRest("a plan");
  const middle = await page.evaluate(() => { const all = [...document.querySelectorAll(".device-mark")].map((node) => node.getBoundingClientRect()); all.sort((a, b) => Math.hypot(a.x - 720, a.y - 440) - Math.hypot(b.x - 720, b.y - 440)); return [all[0].x + all[0].width / 2, all[0].y + all[0].height / 2]; });
  const grown = [], glued = [];
  await page.mouse.click(...middle);
  await atRest("a Block picked");
  grown.push({ name: "a Block", ...await sizes(middle) });
  await zoom(middle, [-120, -120, -120, -120, -120]);
  for (const [name, label] of [["Layers opens", "Layers"], ["Layers shuts", "Layers"], ["Properties shuts", ["Hide properties", "Show properties"]], ["Properties opens", ["Hide properties", "Show properties"]]]) {
    glued.push({ name, ...await stays(() => press(label), ".device-mark.is-selected", ".selection-bar") });
  }
  await w.calm();
  for (const name of PANELS) { await openPanel(page, name); await atRest(`${name} open`); }
  if (await press("History")) await atRest("History open");
  await press("Close panel");
  await w.calm();
  await sleep(600);
  for (const [id, label] of [["layer-match", "Match Layer"], ["copy-base", "Copy with base point"]]) {
    await w.calm();
    if (await runAction(page, id, label) !== "ran") throw new Error(`${label} did not run`);
    await atRest(`${label} asking for a point`);
  }
  await w.calm();
  await tab("A03");
  await arm("line");
  await drag([600, 440], [880, 560]);
  await atRest("a line picked");
  grown.push({ name: "a line", ...await sizes([740, 500]) });
  await arm("text");
  await page.mouse.click(620, 640);
  await sleep(300);
  await page.keyboard.type("Hello there");
  await atRest("words being typed");
  grown.push({ name: "words being typed", ...await sizes([640, 645]) });

  await check("Steady", `At rest every screen takes under ${UNDER} ms of work a second`, async () => {
    const all = Object.entries(busy).sort((a, b) => b[1] - a[1]);
    return { score: all.filter(([, ms]) => ms < UNDER).length / all.length, note: `${all.length} screens; most: ${all.slice(0, 3).map(([name, ms]) => `${name} ${ms.toFixed(0)}`).join(", ")}` };
  });
  await check("Steady", "Handles, buttons and bars keep one size in every frame of a zoom", async () => both(grown));
  await check("Steady", "The bar goes with its mark in every frame while a panel opens or shuts", async () => both(glued));
  await w.shut();
}
