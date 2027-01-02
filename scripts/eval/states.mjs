// Hover, press and cursor on every kind of button Plot has, in every window and menu the command search opens, in light and dark.
import { LETTERS, SKIP, listed, runAction } from "./actions.mjs";
import { rest, share, sleep } from "./kit.mjs";

const visibleButtons = (page) => page.evaluate(() => {
  return [...document.querySelectorAll("button, summary, [role=button], [role=tab], [role=option], [role^=menuitem], [role=switch], .menu-item")].filter((e) => {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight || e.disabled || e.getAttribute("aria-disabled") === "true" || e.closest(".paper")) return false;
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return top && e.contains(top) && e.checkVisibility({ visibilityProperty: true }) && !e.matches(".save-chip,[aria-label=\"Account menu\"],[aria-label=\"Open account menu\"]"); // your picture shows its tip on hover, on purpose
  }).map((e) => {
    const id = String(globalThis.evalAt = (globalThis.evalAt ?? 0) + 1);
    e.dataset.evalId = id;
    const r = e.getBoundingClientRect();
    // What it is and what it lies on: the same button in another window is another case.
    let ground = e.parentElement;
    while (ground && /^rgba\(.*, 0\)$/.test(getComputedStyle(ground).backgroundColor)) ground = ground.parentElement;
    const chosen = !!e.closest("[aria-pressed=true],[aria-selected=true],[aria-current]:not([aria-current=false]),[aria-checked=true],.is-active,.is-on,.is-selected,.is-current");
    // A free spot beside it, in the same window when it is in one: a press beside a window shuts it. A drag from a page's name moves the whole set, so that one goes a short way.
    const hold = e.closest("[role=dialog],[role=menu],[role=listbox],[aria-modal=true],.popover")?.getBoundingClientRect();
    const away = hold ? [Math.min(hold.left + hold.width / 2, innerWidth - 1), Math.max(hold.top + 3, 0)]  : e.matches(".ws-label") ? [r.x - 12, r.y + 8] : [720, 899];
    return { id, away, key: `${e.tagName} ${[...e.classList].join(".")} ${e.getAttribute("role")} ${e.closest(":is(ul,ol,div,section,aside,nav,header,footer,form)[class]")?.className} ${ground && getComputedStyle(ground).backgroundColor} ${chosen}`, x: r.x + r.width / 2, y: r.y + r.height / 2, name: (e.getAttribute("aria-label") || e.innerText || e.className).trim().replace(/\s+/g, " ").slice(0, 32), kind: `${e.className} ${e.getAttribute("role")} ${e.closest("[role=tab],[draggable],[data-sheet-tab],[data-doc-tab]") ? "tab" : ""}`, chosen, swatch: /swatch|color/i.test(e.className) };
  });
});

/** What a button shows now: its colors as the eye gets them (each fill over what lies under it), and the rest of its look as text. */
const face = (page, id) => page.evaluate((key) => {
  const e = document.querySelector(`[data-eval-id="${key}"]`);
  if (!e) return null;
  const pen = (globalThis.evalPen ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true }));
  const rgba = (color) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
  const line = [];
  for (let x = e; x; x = x.parentElement) line.unshift(getComputedStyle(x).backgroundColor);
  const under = line.slice(0, -1).reduce((below, color) => over(rgba(color), below), [255, 255, 255]);
  // The fill may sit on the button or on a layer inside it.
  const paint = (x, pseudo) => {
    const s = getComputedStyle(x, pseudo), fill = over(rgba(s.backgroundColor), under);
    return { colors: [fill, over(rgba(s.color), fill), over(rgba(s.borderTopColor), fill)], rest: [s.backgroundImage, s.boxShadow, s.opacity, s.outlineStyle, s.content].join() };
  };
  const parts = [paint(e), paint(e, "::before"), paint(e, "::after"), ...[...e.children].slice(0, 3).map((x) => paint(x))];
  return { colors: parts.flatMap((part) => part.colors.flat()), rest: parts.map((part) => part.rest).join("|"), cursor: getComputedStyle(e).cursor };
}, id);

/** Whether the eye tells two looks apart. A grey one step off its neighbor (#f5f5f5 on #f4f4f6) is no hover. */
const SEEN = 6;
const differ = (a, b) => a.rest !== b.rest || a.colors.some((c, i) => Math.abs(c - (b.colors[i] ?? c)) >= SEEN);

/** A picture of the button alone, for a look drawn by something else than the button itself (a box that glides under the row). */
const shot = async (page, id) => {
  const r = await page.evaluate((key) => { const b = document.querySelector(`[data-eval-id="${key}"]`)?.getBoundingClientRect(); return b && b.width ? { x: b.x, y: b.y, width: b.width, height: b.height } : null; }, id);
  return r && (await page.screenshot({ clip: r })).toString("base64");
};
const pictures = (page, a, b) => page.evaluate(async ([one, two]) => {
  const read = async (data) => { const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()); const c = new OffscreenCanvas(image.width, image.height).getContext("2d"); c.drawImage(image, 0, 0); return c.getImageData(0, 0, image.width, image.height).data; };
  const [x, y] = [await read(one), await read(two)];
  let off = 0;
  for (let i = 0; i < x.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(x[i + k] - (y[i + k] ?? 0)) >= 6)) off += 1;
  return off / (x.length / 4);
}, [a, b]);

/** How each button would look switched off: no frame it never had, no color kept, words a person can still make out, the same size. */
const offLook = (page, ids) => page.evaluate(({ ids }) => {
    const still = document.createElement("style"); still.textContent = "*,*::before,*::after{transition:none!important}"; document.head.append(still);
    const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgba = (c) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
    const over = (t, u, o = 1) => [0, 1, 2].map((i) => t[i] * t[3] * o + u[i] * (1 - t[3] * o));
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const look = (e) => {
      const line = []; for (let x = e.parentElement; x; x = x.parentElement) line.unshift(getComputedStyle(x).backgroundColor);
      const under = line.reduce((u, c) => over(rgba(c), u), [255, 255, 255]);
      const s = getComputedStyle(e), fill = over(rgba(s.backgroundColor), under, +s.opacity);
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let words = null; while (w.nextNode()) if (w.currentNode.data.trim()) { words = w.currentNode.parentElement; break; }
      const inkOf = words ?? e.querySelector("svg") ?? e; const ink = over(rgba(getComputedStyle(inkOf).color), fill, +s.opacity);
      const framed = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" && ratio(over(rgba(s.borderTopColor), under), under) > 1.12 && ratio(over(rgba(s.borderTopColor), under), fill) > 1.02;
      const r = e.getBoundingClientRect(); const sat = Math.max(...fill) - Math.min(...fill);
      return { framed, ink: ratio(ink, fill), sat, size: [r.width, r.height].map(Math.round).join("x"), words: !!words };
    };
    const out = [];
    for (const id of ids) {
      const e = document.querySelector(`[data-eval-id="${id}"]`); if (!e || !(e instanceof HTMLButtonElement)) continue;
      const on = look(e); e.disabled = true; const off = look(e); e.disabled = false;
      const filled = /is-primary|is-danger/.test(e.className) || (!e.className && on.sat > 40), chosen = e.matches("[aria-pressed=true],[aria-checked=true],[aria-selected=true]"), swatch = e.matches(".sw");
      const why = [!filled && !on.framed && off.framed && "grows a frame", !swatch && off.words && off.ink < 1.9 && `can't be read (${off.ink.toFixed(2)})`, filled && !chosen && off.sat > 40 && "keeps its color", off.size !== on.size && `size ${on.size} to ${off.size}`].filter(Boolean);
      out.push({ cls: e.className, name: (e.getAttribute("aria-label") || e.innerText).trim().slice(0, 26), why });
    }
    still.remove(); return out;
  }, { ids });

/** A finger's tap leaves the button hovered until the next one, so with nothing that hovers its look may not change (SUITE-RULES, Hover: "Never on touch"). */
async function tapped(page, where, out, done) {
  const all = (await visibleButtons(page)).filter((b) => !done.has(b.key) && done.add(b.key));
  if (!all.length) return;
  const still = await page.addStyleTag({ content: "*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important}" });
  const looks = async () => { const seen = []; for (const b of all) seen.push(await face(page, b.id)); return seen; };
  const calm = await looks();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const force = async (forcedPseudoClasses) => {
    for (const b of all) {
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-eval-id="${b.id}"]` });
      if (nodeId) await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses });
    }
  };
  await force(["hover"]);
  const after = await looks();
  // A button the app itself changed meanwhile (a plan that came in) doesn't change back.
  await force([]);
  const back = await looks();
  await cdp.detach();
  await still.evaluate((e) => e.remove());
  all.forEach((b, i) => {
    if (!calm[i] || !after[i]) return;
    out.all += 1;
    if (differ(calm[i], after[i]) && back[i] && differ(after[i], back[i])) out.wrong.push(`${where}: ${b.name}`);
  });
}

/** Measures each button on the screen that `done` has not had yet: one of a kind is enough, on each kind of ground. */
export async function measure(page, where, out, done) {
  if (out.finger) return tapped(page, where, out, done);
  const all = (await visibleButtons(page)).filter((b) => !b.swatch && !done.has(b.key) && done.add(b.key));
  if (!all.length) return;
  for (const one of await offLook(page, all.map((b) => b.id))) { out.offs += 1; if (one.why.length) out.off.push(`${where}: ${one.name || one.cls}: ${one.why.join(", ")}`); }
  // The steps are measured without their fade, so a look is read the moment it is set.
  const still = await page.addStyleTag({ content: "*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important}" });
  for (const b of all) {
    // A page's name moves with the whole set, so a spot beside it may lie on it by now: the corner never does.
    const clear = b.kind.startsWith("ws-label") ? [720, 899] : b.away;
    await page.mouse.move(clear[0], clear[1]);
    const calm = await face(page, b.id);
    await page.mouse.move(b.x, b.y);
    // A window still on its way in, or a busy page, takes the mouse a moment late.
    let over = "";
    for (let i = 0; i < 6; i += 1) {
      over = await page.evaluate((key) => { const e = document.querySelector(`[data-eval-id="${key}"]`); return !e || e.matches(":hover") ? "" : [...document.querySelectorAll(":hover")].at(-1)?.outerHTML.slice(0, 90) ?? "nothing"; }, b.id);
      if (!over) break;
      await sleep(60);
      const now = await page.evaluate((key) => { const r = document.querySelector(`[data-eval-id="${key}"]`)?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; }, b.id);
      if (now) await page.mouse.move(now[0] + (i % 2), now[1]);
    }
    if (over && process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${where.replace(/\W+/g, "-")}-${b.id}.png` });
    if (over) { out.all += 1; out.wrong.push(`${where}: ${b.name}: under ${over}`); continue; }
    const hover = await face(page, b.id);
    await page.mouse.down();
    const pressed = await face(page, b.id);
    // Sliding off cancels the click, and picks no words on the way.
    await page.mouse.move(b.away[0], b.away[1], { steps: 2 });
    const picked = await page.evaluate(() => { const pick = getSelection(), words = pick.rangeCount ? String(pick.getRangeAt(0)).trim() : ""; if (words) pick.removeAllRanges(); return words; });
    await page.mouse.up();
    // A tab that was picked up glides home first.
    if (hover?.cursor === "grab" || /tab/i.test(b.kind)) await sleep(350);
    if (!calm || !hover || !pressed) continue;
    out.all += 1;
    let [flat, dead] = [!b.chosen && !differ(calm, hover), !differ(hover, pressed)];
    if (flat || dead) {
      // Clear of the menu: its gliding box stays on the row last pointed at while the mouse is in the menu.
      await page.mouse.move(1, 1);
      await sleep(250);
      const one = await shot(page, b.id);
      await page.mouse.move(b.x, b.y);
      await sleep(250);
      const two = await shot(page, b.id);
      await page.mouse.down();
      await sleep(60);
      const three = await shot(page, b.id);
      await page.mouse.move(b.away[0], b.away[1], { steps: 2 });
      await page.mouse.up();
      if (one && two && (await pictures(page, one, two)) > 0.02) flat = false;
      if (two && three && (await pictures(page, two, three)) > 0.02) dead = false;
    }
    const why = [
      flat && "no hover", dead && "no press",
      !b.chosen && !["pointer", "grab"].includes(hover.cursor) && `cursor ${hover.cursor}`, picked && "a press that slides off picks words",
    ].filter(Boolean);
    if (why.length) out.wrong.push(`${where}: ${b.name}${b.chosen ? " (chosen)" : ""}: ${why.join(", ")}`);
  }
  await still.evaluate((e) => e.remove());
}

const HOME = ["Projects", "Templates", "Library", "Archive"];

async function home(w, out, done) {
  const { page } = w;
  await w.home();
  page.setDefaultTimeout(4000);
  await measure(page, "Home", out, done);
  for (const name of HOME) {
    const row = page.getByRole("button", { name, exact: true }).first();
    if (!(await row.count())) continue;
    if (!(await row.click({ timeout: 3000 }).then(() => true, () => false))) { out.all += 1; out.wrong.push(`${name}: can't be opened`); continue; }
    await sleep(400);
    await measure(page, name, out, done);
    for (const more of await page.locator('[role=tablist] [role=tab][aria-selected="false"]').all()) {
      if (!(await more.isVisible())) continue;
      await more.click({ timeout: 3000 }).catch(() => {});
      await sleep(250);
      await measure(page, name, out, done);
    }
  }
  await page.getByRole("button", { name: /^Documents/ }).first().click({ timeout: 3000 });
  for (const [name, open] of [
    ["New / Import", () => page.getByRole("button", { name: "New / Import" }).first().click()],
    ["Row menu", () => page.locator(".landing-row-title").first().click({ button: "right" })],
    ["Filter", () => page.getByRole("button", { name: "Filter documents" }).first().click()],
    ["Account menu", () => page.getByRole("button", { name: "Open account menu" }).first().click()],
    ["Labels", () => page.getByRole("button", { name: /^Add label/ }).first().click()],
    ["Document filters", () => page.getByRole("button", { name: "Show document filters" }).first().click()],
  ]) {
    await open().catch(() => {});
    await sleep(300);
    await measure(page, name, out, done);
    await w.calm();
  }
}

async function chooseSettings(w, out, done) {
  const { page } = w;
  await w.home();
  await page.getByRole("button", { name: "Open account menu" }).first().click();
  await page.locator("[role=menu]").getByText(/^Settings/).first().click();
  await sleep(400);
  // Each section in Settings' list, by its own words.
  const items = page.locator("[data-settings-window] .kvset-item[data-section]");
  const ids = await items.evaluateAll((all) => all.map((one) => one.dataset.section));
  if (!ids.length) { out.all += 1; out.wrong.push("Settings: no sections"); }
  for (const id of ids) {
    const item = page.locator(`[data-settings-window] .kvset-item[data-section="${id}"]`);
    const name = (await item.locator(".kvset-item__name").textContent()).trim();
    if (!(await item.click({ timeout: 3000 }).then(() => true, () => false))) { out.all += 1; out.wrong.push(`Settings, ${name}: can't be opened`); continue; }
    await sleep(300);
    await measure(page, `Settings, ${name}`, out, done);
  }
}

export async function states(bench, check) {
  await Promise.all([{ light: false }, { light: true }].map((how) => everyWindow(bench, check, how)));
  await everyWindow(bench, check, { light: false, finger: true });
}

export async function everyWindow(bench, check, { light, finger = false }) {
  const how = finger ? { light, width: 1180, height: 820, tablet: true } : { light };
  const out = { all: 0, wrong: [], offs: 0, off: [], finger }, done = new Set();
  const start = Promise.all([home, chooseSettings].map(async (part) => { const w = await bench.window(how); await part(w, out, done); await w.shut(); }));
  // A lane that breaks first must say what broke, not that the browser shut under this.
  start.catch(() => {});
  const lanes = await Promise.all(LETTERS.map(async (letters) => {
    const w = await bench.window(how);
    w.page.on("filechooser", () => {});
    await w.open();
    return { w, found: await listed(w.page, letters) };
  }));
  const all = [...new Map(lanes.flatMap((lane) => lane.found))].filter(([id]) => !SKIP.test(id));
  await Promise.all(lanes.map(async ({ w }, lane) => {
    const { page } = w;
    await w.calm();
    if (!lane) await measure(page, "Job", out, done);
    for (const [id, label] of all.filter((_, at) => at % LETTERS.length === lane)) {
      if ((await runAction(page, id, label)) !== "ran") { await w.calm(); continue; }
      await sleep(150);
      await rest(page);
      await measure(page, label, out, done);
      await w.calm();
      const stuck = await page.evaluate(() => [...document.querySelectorAll("[aria-modal=true],[role=menu]")].some((d) => d.checkVisibility() && d.getClientRects().length));
      if (stuck || !(await page.locator(".app.has-project").count())) await w.open();
    }
    await w.shut();
  }));
  await start;
  if (finger) return check("States", "A finger's tap leaves no button lit", () => share(out.all, out.wrong));
  await check("States", `Every button shows hover, press and its cursor, and a press that slides off does nothing (${light ? "light" : "dark"})`, () => share(out.all, out.wrong));
  await check("States", `Every button switched off reads as off: no new frame, no color, the same size (${light ? "light" : "dark"})`, () => share(out.offs, out.off));
}
