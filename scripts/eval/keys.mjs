// Keys alone, a small window, and the words on the screen.
import sharp from "sharp";
import { openPanel, rest, share, sleep } from "./kit.mjs";

const stop = (page) => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const r = e.getBoundingClientRect();
  const ring = (x) => { const s = getComputedStyle(x); return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1.5) || /2px/.test(s.boxShadow); };
  let ringed = false;
  for (let x = e, i = 0; x && i < 4; x = x.parentElement, i += 1) ringed ||= ring(x);
  e.dataset.evalStop ??= String((globalThis.evalStops = (globalThis.evalStops ?? 0) + 1));
  const name = (e.getAttribute("aria-label") || e.innerText || e.placeholder || e.labels?.[0]?.innerText || (e.getAttribute("aria-labelledby") && document.getElementById(e.getAttribute("aria-labelledby"))?.innerText) || "").trim().replace(/\s+/g, " ").slice(0, 30);
  // A tip shows at once for a control the keys reach, never only for the mouse.
  const tipless = Boolean(e.dataset.tip || e.title) && e.getAttribute("aria-expanded") !== "true" && !document.querySelector(".tooltip:not([hidden])");
  return { id: e.dataset.evalStop, tipless, name, tag: `${e.tagName}.${String(e.className).split(" ")[0]}`, ringed, off: r.right < 1 || r.bottom < 1 || r.left > innerWidth - 1 || r.top > innerHeight - 1 || r.width < 2 };
});

async function walk(page) {
  const seen = new Map();
  for (let i = 0, none = 0; i < 300 && none < 3; i += 1) {
    await page.keyboard.press("Tab");
    const at = await stop(page);
    if (!at) { none += 1; continue; }
    if (seen.has(at.id)) break;
    seen.set(at.id, at);
  }
  return [...seen.values()];
}

export async function keys(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await w.home();
  const stops = await walk(page);
  await w.open();
  stops.push(...await walk(page));
  // What a button opens takes the keys, and gives them back to that button as it shuts.
  const lost = [];
  let tried = 0;
  for (const name of ["Share or export", "Menu", "Toolbars", "Keyboard shortcuts", "Account menu", "Views", "All 21 Pages", "More Shapes tools", "More Text tools", "Saved tools", "Snap settings", "View"]) {
    const opener = page.getByRole("button", { name, exact: true }).first();
    if (!(await opener.count())) continue;
    tried += 1;
    await opener.focus();
    await page.keyboard.press("Enter");
    await sleep(350);
    const inside = await page.waitForFunction(() => Boolean(document.activeElement?.closest("[role=dialog],[role=menu],[role=listbox],.popover,.dialog,.canvas-menu,.view-card")), null, { timeout: 2000 }).then(() => true, () => false);
    if (!inside) lost.push(`${name}: the keys stay outside`);
    await page.keyboard.press("Escape");
    await sleep(300);
    const at = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.innerText?.trim() || document.activeElement?.tagName);
    if (at !== name) lost.push(`${name}: goes to ${String(at).slice(0, 30)}`);
    await w.calm();
  }
  // A Block set down with no mouse: the cursor on the plan shows the tile's own symbol, and Enter sets it down.
  await w.calm();
  await openPanel(page, "Blocks");
  const photo = await sharp({ create: { width: 48, height: 48, channels: 3, background: "#cc5522" } }).png().toBuffer();
  await page.setInputFiles("[data-custom-block-file=image]", { name: "Red camera.png", mimeType: "image/png", buffer: photo });
  await sleep(900);
  const other = [];
  const ids = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll("[data-stencil] [data-block-id]")].filter((e) => e.querySelector(".tile-fig svg") && e.getClientRects().length);
    return [...tiles.filter((e) => e.querySelector(".tile-fig image")).slice(0, 1), ...tiles.slice(0, 7)].map((e) => e.dataset.blockId);
  });
  for (const id of ids) {
    await page.evaluate((block) => document.querySelector(`[data-stencil] [data-block-id="${block}"]`).focus(), id);
    await page.keyboard.press("Enter");
    await sleep(250);
    const wrong = await page.evaluate((block) => {
      const tile = document.querySelector(`[data-stencil] [data-block-id="${block}"]`), at = document.querySelector("[data-key-place] > svg");
      return !at ? "no cursor" : at.innerHTML !== tile.querySelector(".tile-fig svg").innerHTML ? "another symbol" : null;
    }, id);
    // However far the arrows go, the cursor stays on the part of the plan that shows.
    for (let i = 0; i < 9; i += 1) await page.keyboard.press(i % 2 ? "Shift+ArrowUp" : "Shift+ArrowLeft");
    for (let i = 0; i < 6; i += 1) await page.keyboard.press("Shift+ArrowUp");
    const lostIt = await page.evaluate(() => {
      const box = (query) => document.querySelector(query)?.getBoundingClientRect();
      const at = box("[data-key-place]"), plan = box("[data-desk] [data-viewport]");
      return !at || !plan || at.y + at.height / 2 < plan.y - 2 || at.x + at.width / 2 < plan.x - 2;
    });
    const count = () => page.locator("[data-desk] [data-device-id]").count();
    const before = await count();
    await page.keyboard.press("Enter");
    await sleep(350);
    if (wrong) other.push(`${id}: ${wrong}`); else if (lostIt) other.push(`${id}: the cursor leaves the plan`); else if (await count() <= before) other.push(`${id}: not set down`);
    await page.keyboard.press("Escape");
    await sleep(120);
  }
  await check("Keys", "A Block set down with the keys shows its own symbol", () => share(ids.length, other));
  // A Library symbol the same way: Enter on its card, at the size it lands, R to turn, Enter to set it down, Esc back to the card.
  await w.calm();
  if (!(await page.locator("[data-stencil-tab=libraries]").first().isVisible())) await openPanel(page, "Blocks");
  await page.evaluate(() => [...document.querySelectorAll("[data-stencil-tab=libraries]")].find((e) => e.getClientRects().length).click());
  await sleep(500);
  const symbols = [];
  const cards = await page.evaluate(() => [...document.querySelectorAll(".lib-card")].filter((e) => e.getClientRects().length).slice(0, 6).map((e) => e.dataset.symbolId));
  const placed = () => page.locator("[data-desk] [data-symbol-id], [data-desk] [data-shape-id]").count();
  for (const id of cards) {
    await page.evaluate((symbol) => document.querySelector(`.lib-card[data-symbol-id="${CSS.escape(symbol)}"]`).focus(), id);
    await page.keyboard.press("Enter");
    await sleep(250);
    const turned = () => page.evaluate(() => { const e = document.querySelector("[data-key-place] > svg"); return e ? getComputedStyle(e).rotate : null; });
    const first = await turned();
    await page.keyboard.press("r");
    const after = await turned();
    await page.keyboard.press("Shift+ArrowLeft");
    const before = await placed();
    await page.keyboard.press("Enter");
    await sleep(350);
    const more = await placed() > before;
    await page.keyboard.press("Escape");
    await sleep(200);
    const back = await page.evaluate(() => document.activeElement?.dataset.symbolId);
    const wrong = first === null ? "no cursor" : first === after ? "R does not turn it" : !more ? "not set down" : back !== id ? "Esc loses the card" : null;
    if (wrong) symbols.push(`${id}: ${wrong}`);
  }
  await check("Keys", "A Library symbol set down with the keys", () => share(Math.max(1, cards.length), cards.length ? symbols : ["no cards"]));
  await check("Keys", "A menu takes the keys and gives them back", () => share(tried * 2, lost));
  await check("Keys", "Each stop shows a ring", () => share(stops.length, stops.filter((s) => !s.ringed).map((s) => s.name || s.tag)));
  await check("Keys", "A tip shows for each stop that has one", () => share(stops.length, stops.filter((s) => s.tipless).map((s) => s.name || s.tag)));
  await check("Keys", "Each stop has a name to read out", () => share(stops.length, stops.filter((s) => !s.name).map((s) => s.tag)));
  await check("Keys", "Each stop is on the screen", () => share(stops.length, stops.filter((s) => s.off).map((s) => s.name || s.tag)));
  await w.shut();
}

const SKIP = /delete|^Home$|close|full screen|issue revision|^[A-Z]\d\d|sign (in|up)|download|desktop|open file/i;

/** Presses each button once: its window fits, Escape shuts it, and no word on it is a code word. */
async function press(w, where, start, out) {
  const { page } = w;
  await start();
  const names = await page.evaluate(() => [...document.querySelectorAll("button")].filter((e) => e.getClientRects().length && !e.disabled).map((e) => (e.getAttribute("aria-label") || e.innerText).trim().replace(/\s+/g, " ")));
  for (const name of new Set(names)) {
    if (!name || SKIP.test(name)) continue;
    const there = await page.evaluate((want) => { const e = [...document.querySelectorAll("button")].find((b) => b.getClientRects().length && !b.disabled && (b.getAttribute("aria-label") || b.innerText).trim().replace(/\s+/g, " ") === want); e?.click(); return Boolean(e); }, name);
    if (!there) continue;
    await sleep(250);
    await rest(page);
    const bad = await page.evaluate(() => {
      const found = [];
      let windows = 0;
      for (const d of document.querySelectorAll("[role=dialog],[role=menu],[role=listbox]")) {
        const r = d.getBoundingClientRect();
        if (!r.width || !d.checkVisibility()) continue;
        windows += 1;
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) found.push("off the screen");
      }
      if (/\bundefined\b|\bNaN\b|\[object|\b1 (files|pages|blocks|projects)\b|Invalid Date/.test(document.body.innerText)) found.push("a code word");
      const plain = [...document.querySelectorAll("select")].filter((e) => e.checkVisibility({ visibilityProperty: true }) && getComputedStyle(e).appearance !== "none");
      if (plain.length) found.push(`a list field with the browser's own arrow (${plain[0].getAttribute("aria-label") || plain[0].closest("label")?.innerText.split("\n")[0] || plain[0].className})`);
      if (document.documentElement.scrollWidth > innerWidth + 1) found.push("the page scrolls sideways");
      return { windows, found };
    });
    out.all += 1;
    if (bad.found.length) out.wrong.push(`${where} ${name}: ${bad.found.join(", ")}`);
    await w.calm();
    if (await page.evaluate(() => [...document.querySelectorAll("[role=dialog],[role=menu]")].some((d) => d.checkVisibility() && d.getClientRects().length && !d.closest(".rail-window, [data-panel]")))) { out.stuck.push(`${where} ${name}`); await start(); }
    if (where !== "Home" && !(await page.evaluate(() => Boolean(document.querySelector(".app.has-project"))))) await start();
  }
}

export async function windows(bench, check) {
  await Promise.all([[1440, 900], [960, 600]].map(async ([width, height]) => {
    const out = { all: 0, wrong: [], stuck: [], errors: [] };
    // Home and an open job in a window each, side by side.
    await Promise.all(["Home", "Job"].map(async (where) => {
      const w = await bench.window({ width, height });
      await press(w, where, where === "Home" ? w.home : () => w.open(), out);
      out.errors.push(...w.errors);
      await w.shut();
    }));
    await check("Windows", `Each button's window fits and reads right (${width} by ${height})`, () => share(out.all, out.wrong));
    await check("Windows", `Escape shuts it (${width} by ${height})`, () => share(out.all, out.stuck));
    await check("Windows", `No error in the console (${width} by ${height})`, () => share(1, out.errors));
  }));
}
