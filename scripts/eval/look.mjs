// Look and motion: what the suite rules ask of every control, measured on the screen in light and dark.
import { share, sleep } from "./kit.mjs";

const PANELS = ["Pages", "Search text", "Layers", "Template", "Schedules", "Typicals", "Closets", "Links", "Keynotes", "Annotations"];
const RULE_TIMES = [0, 80, 100, 120, 150, 200, 300];

const visibleButtons = (page) => page.evaluate(() => {
  let at = 0;
  return [...document.querySelectorAll("button, [role=tab], .menu-item")].filter((e) => {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight || e.disabled || e.getAttribute("aria-disabled") === "true" || e.closest(".paper")) return false;
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return top && e.contains(top) && e.checkVisibility({ visibilityProperty: true }) && !e.matches(".save-chip");
  }).map((e) => {
    const id = String(at += 1);
    e.dataset.evalId = id;
    const r = e.getBoundingClientRect();
    return { id, x: r.x + r.width / 2, y: r.y + r.height / 2, name: (e.getAttribute("aria-label") || e.innerText || e.className).trim().replace(/\s+/g, " ").slice(0, 32), kind: `${e.className} ${e.getAttribute("role")} ${e.closest("[role=tab],[draggable],[data-sheet-tab],[data-doc-tab]") ? "tab" : ""}`, chosen: !!e.closest("[aria-pressed=true],[aria-selected=true],[aria-current]:not([aria-current=false]),[aria-checked=true],.is-active,.is-on,.is-selected"), swatch: /swatch|color/i.test(e.className) };
  });
});

const face = (page, id) => page.evaluate((key) => {
  const e = document.querySelector(`[data-eval-id="${key}"]`);
  if (!e) return null;
  // The fill may sit on the button or on a layer inside it.
  const paint = (x, pseudo) => { const s = getComputedStyle(x, pseudo); return [s.backgroundColor, s.backgroundImage, s.boxShadow, s.color, s.borderColor, s.opacity, s.outlineColor + s.outlineStyle].join(); };
  return { fill: [paint(e), paint(e, "::before"), paint(e, "::after"), ...[...e.children].slice(0, 3).map((x) => paint(x))].join("|"), cursor: getComputedStyle(e).cursor };
}, id);

async function states(page, where, wrong) {
  const all = (await visibleButtons(page)).filter((b) => !b.swatch);
  // The steps are measured without their fade, so a look is read the moment it is set.
  const still = await page.addStyleTag({ content: "*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important}" });
  for (const b of all) {
    await page.mouse.move(720, 899);
    const rest = await face(page, b.id);
    await page.mouse.move(b.x, b.y);
    const hover = await face(page, b.id);
    await page.mouse.down();
    const pressed = await face(page, b.id);
    await page.mouse.move(720, 899);
    await page.mouse.up();
    // A tab that was picked up glides home first.
    if (hover?.cursor === "grab" || /tab/i.test(b.kind)) await sleep(350);
    if (!rest || !hover || !pressed) continue;
    const why = [!b.chosen && rest.fill === hover.fill && "no hover", hover.fill === pressed.fill && "no press", !b.chosen && !["pointer", "grab"].includes(hover.cursor) && `cursor ${hover.cursor}`].filter(Boolean);
    if (why.length) wrong.push(`${where} ${b.name}: ${why.join(", ")}`);
  }
  await still.evaluate((e) => e.remove());
  return all.length;
}

const contrast = (page, where) => page.evaluate((at) => {
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (color) => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = color; probe.fillRect(0, 0, 1, 1); const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
  const light = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let all = 0;
  const wrong = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const e = node.parentElement;
    if (!node.data.trim() || !e || /SCRIPT|STYLE/.test(e.tagName) || e.closest(".paper,[data-desk=sheet],svg,[disabled],[aria-disabled=true],.is-disabled,.is-off,[aria-hidden=true]")) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || r.bottom < 0 || r.top > innerHeight) continue;
    const layers = [];
    let fade = 1, picture = false;
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); layers.push(rgba(s.backgroundColor)); fade *= Number(s.opacity); picture ||= s.backgroundImage !== "none"; if (layers.at(-1)[3] === 1) break; }
    if (picture) continue;
    const under = layers.reverse().reduce((base, layer) => over(layer, base), [255, 255, 255]);
    const ink = rgba(getComputedStyle(e).color);
    ink[3] *= fade;
    // Clear ink over a copy that draws the words (a note's chips).
    if (!ink[3]) continue;
    const [a, b] = [light(over(ink, under)), light(under)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    all += 1;
    if (ratio < 4.45) wrong.push(`${at} "${node.data.trim().slice(0, 24)}" ${ratio.toFixed(1)}`);
  }
  return { all, wrong: [...new Set(wrong)] };
}, where);

/** Words that are cut with no "…" to say so, or that stick out of their box. */
export const cut = (page, where) => page.evaluate((at) => {
  let all = 0;
  const wrong = [];
  for (const e of document.querySelectorAll("button,label,span,p,h1,h2,h3,td,th,li,a,div")) {
    if (e.closest(".paper,[data-desk=sheet],svg,.sr-only,[aria-hidden=true]") || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 4 || !e.checkVisibility()) continue;
    all += 1;
    const s = getComputedStyle(e);
    if (s.overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1 && s.textOverflow !== "ellipsis" && !/auto|scroll/.test(s.overflowX)) wrong.push(`${at} "${e.innerText.trim().slice(0, 24)}"`);
  }
  return { all, wrong };
}, where);

const moving = (page) => page.evaluate(() => {
  const found = new Map();
  let all = 0;
  for (const e of document.querySelectorAll("body *")) {
    const s = getComputedStyle(e);
    const times = s.transitionDuration.split(",").map((t) => parseFloat(t) * (t.includes("ms") ? 1 : 1000));
    if (!times.some(Boolean)) continue;
    all += 1;
    s.transitionProperty.split(",").forEach((name, i) => {
      const ms = times[i % times.length];
      if (ms) found.set(`${name.trim()} ${ms}`, `${name.trim()} ${ms}ms on ${e.className?.toString().split(" ")[0] || e.tagName}`);
    });
  }
  return { all, kinds: [...found] };
});

/** The bars and rails against the suite's one table of sizes (suite-tokens.css). */
const sizes = (page) => page.evaluate(() => {
  const want = (name) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--kv-size-${name}`));
  const shown = (at) => [...document.querySelectorAll(at)].filter((e) => e.getClientRects().length);
  const wrong = [];
  let all = 0;
  const same = (what, got, name, extra = 0) => { all += 1; if (Math.abs(got - want(name) - extra) > 0.6) wrong.push(`${what} is ${got.toFixed(1)}, not ${want(name) + extra}`); };
  const box = (e) => e.getBoundingClientRect();
  shown(".top-bar").slice(0, 1).forEach((e) => same("The tab strip", box(e).height, "tab-strip", 1));
  const rail = shown(".icon-rail")[0], buttons = rail ? [...rail.querySelectorAll(".rail-btn:not(.rail-history)")].filter((e) => e.getClientRects().length) : [];
  if (rail) same("The left rail", box(rail).width, "rail");
  buttons.forEach((e) => { same(e.ariaLabel, box(e).height, "rail-item"); same(`${e.ariaLabel}'s corner`, parseFloat(getComputedStyle(e).borderRadius), "corner"); const icon = e.querySelector("svg"); if (icon) same(`${e.ariaLabel}'s icon`, box(icon).width, "rail-icon"); });
  // Toolbars and Keyboard shortcuts at the foot stand with no gap, as in Survey.
  buttons.slice(1).forEach((e, i) => { const gap = box(e).top - box(buttons[i]).bottom; if (gap < 20 && !e.closest(".icon-rail-foot")) same(`The gap over ${e.ariaLabel}`, gap, "rail-gap"); });
  shown(".rail-history").forEach((e) => same("History", box(e).height, "rail-foot-button"));
  shown(".icon-rail .head-face").forEach((e) => same("Your picture", box(e).width, "rail-picture"));
  shown("[data-desk-tool]").forEach((e) => { same(e.ariaLabel, box(e).height, "tool-button"); const icon = e.querySelector("svg"); if (icon) same(`${e.ariaLabel}'s icon`, box(icon).width, "tool-icon"); });
  return { all, wrong };
});

/** Windows contrast themes drop every fill and shadow: what they told must be told by a line or a theme color. */
async function contrastTheme(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await page.emulateMedia({ forcedColors: "active" });
  await w.open();
  const wrong = [];
  let all = 0;
  const read = async (where) => {
    const got = await page.evaluate(() => {
      const shown = (e) => e.getClientRects().length && e.checkVisibility({ visibilityProperty: true }) && !e.closest(".paper, .desk svg");
      const probe = document.body.appendChild(document.createElement("i"));
      const color = (name) => { probe.style.color = name; return getComputedStyle(probe).color; };
      const canvas = color("Canvas"), highlight = color("Highlight");
      const bad = [];
      let n = 0;
      const lined = (e) => { const s = getComputedStyle(e); return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1) || (s.borderTopStyle !== "none" && parseFloat(s.borderTopWidth) >= 1); };
      const word = (e) => (e.getAttribute("aria-label") || e.innerText || e.className).trim().split("\n")[0].slice(0, 28);
      for (const e of [...document.querySelectorAll("[role=switch]")].filter(shown)) {
        const track = [...e.querySelectorAll("*")].find((x) => /knob|track/.test(x.className));
        if (!track) continue;
        n += 2;
        if (!lined(track)) bad.push(`${word(e)}: no track`);
        if ((getComputedStyle(track).backgroundColor === highlight) !== (e.getAttribute("aria-checked") === "true")) bad.push(`${word(e)}: on and off look the same`);
      }
      for (const e of [...document.querySelectorAll("[aria-pressed=true],[aria-selected=true],[role=radio][aria-checked=true]")].filter(shown)) { n += 1; if (!lined(e)) bad.push(`${word(e)}: does not look chosen`); }
      for (const e of [...document.querySelectorAll(".popover:not([hidden]),.dialog,.view-card,[role=menu]")].filter(shown)) { n += 1; if (!lined(e)) bad.push(`${word(e)}: has no edge`); }
      for (const e of [...document.querySelectorAll(".save-dot")].filter(shown)) { n += 1; if (getComputedStyle(e).backgroundColor === canvas) bad.push("The save dot has no color"); }
      probe.remove();
      return { n, bad };
    });
    all += got.n;
    wrong.push(...got.bad.map((one) => `${where} ${one}`));
  };
  await read("Job");
  for (const name of ["Toolbars", "View", "Share or export", "Keyboard shortcuts"]) {
    await page.getByRole("button", { name, exact: true }).first().click();
    await sleep(400);
    await read(name);
    if (name === "View") { await page.locator('[data-view-look="grid"]').click(); await sleep(300); await read("Page grid"); }
    await w.calm();
  }
  await check("Look", "A Windows contrast theme still tells on from off", () => share(all, [...new Set(wrong)]));
  await w.shut();
}

/** A laptop at 200% has a 960 by 540 screen: the computer layout, with every control in view or in a list that scrolls to it. */
async function smallLaptop(bench, check) {
  const wrong = [];
  let all = 0;
  for (const [width, height] of [[960, 540], [911, 410]]) {
    const w = await bench.window({ width, height, screen: { width: 960, height: 540 } });
    const { page } = w;
    const read = async (where) => {
      const got = await page.evaluate(() => {
        const bad = [];
        let n = 0;
        for (const e of document.querySelectorAll("button,input,select,textarea,[role=menuitem],[role=tab]")) {
          const r = e.getBoundingClientRect();
          if (!r.width || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest(".paper,.desk svg,[data-sheet-scroll]")) continue;
          n += 1;
          if (r.x >= -1 && r.y >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1) continue;
          let up = e.parentElement;
          while (up && !(/auto|scroll/.test(getComputedStyle(up).overflow) && (up.scrollHeight > up.clientHeight + 1 || up.scrollWidth > up.clientWidth + 1))) up = up.parentElement;
          if (!up || up === document.documentElement) bad.push((e.getAttribute("aria-label") || e.innerText || e.className).trim().split("\n")[0].slice(0, 28));
        }
        return { n, bad, phone: !!document.querySelector(".is-phone") };
      });
      all += got.n + 1;
      if (got.phone) wrong.push(`${width} by ${height} ${where}: the phone layout`);
      wrong.push(...got.bad.map((one) => `${width} by ${height} ${where}: ${one} is out of reach`));
    };
    await w.home();
    await read("Home");
    await page.getByRole("button", { name: "New / Import" }).first().click();
    await sleep(400);
    await read("New / Import");
    await w.open();
    await read("Job");
    for (const name of ["Menu", ...PANELS, "Toolbars", "View", "Share or export", "Keyboard shortcuts"]) {
      const button = page.getByRole("button", { name, exact: true }).first();
      if (!(await button.count())) continue;
      await button.click();
      await sleep(350);
      await read(name);
      await w.calm();
    }
    await w.shut();
  }
  await check("Look", "A laptop with an enlarged display: the computer layout, every control in reach", () => share(all, [...new Set(wrong)]));
}

async function modes(bench, check, light) {
  const mode = light ? "light" : "dark";
  const w = await bench.window({ light });
  const { page } = w;
  const ink = { all: 0, wrong: [] }, words = { all: 0, wrong: [] }, step = { all: 0, wrong: [] };
  const read = async (where) => {
    const c = await contrast(page, where); ink.all += c.all; ink.wrong.push(...c.wrong);
    const t = await cut(page, where); words.all += t.all; words.wrong.push(...t.wrong);
  };
  await w.home();
  await read("Home");
  step.all += await states(page, "Home", step.wrong);
  await w.calm();
  await w.open();
  await read("Job");
  step.all += await states(page, "Job", step.wrong);
  await w.calm();
  const rail = await page.locator(".rail-btn[aria-label]").evaluateAll((list) => list.filter((e) => e.getClientRects().length).map((e) => e.getAttribute("aria-label")));
  const spots = () => page.locator(".rail-btn[aria-label]").evaluateAll((list) => list.filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return `${e.getAttribute("aria-label")} ${Math.round(r.x)},${Math.round(r.y)}`; }));
  const before = await spots(), moved = [];
  let opened = 0;
  for (const name of PANELS.filter((one) => rail.includes(one))) {
    await page.locator(`.rail-btn[aria-label="${name}"]`).click();
    await sleep(500);
    opened += 1;
    await read(name);
    const now = await spots();
    // Only History moves, to the right end of the open panel (the suite rules).
    const jumped = now.filter((spot) => !before.includes(spot) && !/^(History|View|Full screen|Hide|Show)/.test(spot));
    if (jumped.length) moved.push(`${name}: ${jumped.join(", ")}`);
    await page.locator(`.rail-btn[aria-label="${name}"]`).click();
    await sleep(300);
  }
  await check("Look", `Words are easy to read (${mode})`, () => share(ink.all, ink.wrong));
  await check("Look", `No word is cut without "…" (${mode})`, () => share(words.all, words.wrong));
  await check("Look", `Every button shows hover, press and its cursor (${mode})`, () => share(step.all, step.wrong));
  await check("Look", `The rail's icons stay put when a panel opens (${mode})`, () => share(opened, moved));
  if (!light) {
    const size = await sizes(page);
    await check("Look", "The bars and rails keep the suite's sizes", () => share(size.all, size.wrong));
    const { kinds } = await moving(page);
    const wrong = kinds.filter(([key]) => { const [name, ms] = key.split(" "); return /^(all|width|height|top|left|right|bottom|margin.*|padding.*)$/.test(name) || !RULE_TIMES.includes(Math.round(Number(ms))); }).map(([, words]) => words);
    await check("Look", "Only the shared kinds and times of motion", () => share(kinds.length, wrong));
  }
  await w.shut();
}

async function stillness(bench, check) {
  const w = await bench.window({ still: true });
  await w.open();
  const { all, kinds } = await moving(w.page);
  await check("Look", "Reduce motion stops every move", () => share(Math.max(1, all, kinds.length), kinds.map(([, words]) => words)));
  await w.shut();
}

export async function look(bench, check) {
  // Five parts that need nothing of each other, side by side.
  await Promise.all([modes(bench, check, false), modes(bench, check, true), contrastTheme(bench, check), smallLaptop(bench, check), stillness(bench, check)]);
}
