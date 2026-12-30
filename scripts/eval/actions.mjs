import { share, sleep, rest } from "./kit.mjs";

// Every action the command search lists: it runs from there, what it opens fits and looks right, Escape shuts it, nothing breaks.
export const SKIP = /^find:|sign-(in|out)|^full-screen$|^print$|desktop|drive|^send-/;

export const openSearch = async (page) => {
  // One that is shutting fades as a copy: wait it out, it is no search to type in.
  if (await page.locator("[data-command-input]").count()) { await rest(page); if (await page.locator("[data-command-input]").count()) return; }
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.getClientRects().length && Object.keys(b.dataset).some((key) => /command/i.test(key)))?.click());
  await page.waitForSelector("[data-command-input]", { timeout: 3000 });
};

/** The actions whose names come up for these first letters: each letter, each pair, then each word of a name found. */
export async function listed(page, letters) {
  await openSearch(page);
  return page.evaluate(async (mine) => {
    const found = new Map();
    const look = async (words) => {
      const field = document.querySelector("[data-command-input]");
      field.value = words;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((done) => requestAnimationFrame(() => done()));
      for (const row of document.querySelectorAll("[role=option][data-command-id]")) found.set(row.dataset.commandId, row.innerText.split("\n")[0].trim());
    };
    for (const one of mine) { await look(one); for (const two of "abcdefghijklmnopqrstuvwxyz") await look(one + two); }
    for (const word of new Set([...found.values()].flatMap((label) => label.toLowerCase().split(/\W+/)))) if (word.length > 2 && mine.includes(word[0])) await look(word);
    return [...found];
  }, letters);
}

const broken = (page) => page.evaluate(() => {
  const found = [];
  for (const d of document.querySelectorAll("[role=dialog],[role=menu],[role=listbox],.popover")) {
    const r = d.getBoundingClientRect();
    if (!r.width || !d.checkVisibility()) continue;
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) found.push("off the screen");
  }
  const plain = [...document.querySelectorAll("select")].filter((e) => e.checkVisibility({ visibilityProperty: true }) && getComputedStyle(e).appearance !== "none");
  if (plain.length) found.push(`the browser's own arrow on ${plain[0].getAttribute("aria-label") || plain[0].closest("label")?.innerText.split("\n")[0] || plain[0].className}`);
  // One tick box everywhere: Survey's, never the browser's own.
  const box = [...document.querySelectorAll("input[type=checkbox],input[type=radio]")].find((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 6 && getComputedStyle(e).appearance !== "none");
  if (box) found.push(`the browser's own tick box on ${(box.getAttribute("aria-label") || box.closest("label")?.innerText || box.className).trim().slice(0, 30)}`);
  // A row's own bin or menu stands in the row, not on a line under it.
  for (const li of document.querySelectorAll("li, tr, [role=row]")) {
    const inside = [...li.children].filter((e) => e.checkVisibility() && e.getBoundingClientRect().width);
    const lone = inside.at(-1);
    if (inside.length === 2 && lone.matches("button") && !lone.innerText.trim() && lone.getBoundingClientRect().top >= inside[0].getBoundingClientRect().bottom - 1 && lone.checkVisibility({ visibilityProperty: true, opacityProperty: true })) { found.push(`a button on a line of its own (${(lone.getAttribute("aria-label") || lone.className).slice(0, 30)})`); break; }
  }
  for (const e of document.querySelectorAll(".toast > span")) if (e.scrollHeight > e.clientHeight + 1) found.push(`a message cut off: ${e.innerText.slice(0, 40)}`);
  // Anything you can click has the hand, but the one already chosen.
  for (const e of document.querySelectorAll("button,summary,select,[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=option],[role=switch],[role=checkbox],input[type=checkbox],input[type=radio],input[type=range]")) {
    if (e.matches(":disabled,[aria-disabled=true],[aria-selected=true],[aria-checked=true],[aria-pressed=true],[aria-current],:checked,.is-on") || e.closest("[inert],.paper")) continue;
    const at = getComputedStyle(e).cursor;
    if ((at === "default" || at === "auto") && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 6) {
      found.push(`no hand on ${(e.getAttribute("aria-label") || e.innerText || e.className || e.type).trim().split("\n")[0].slice(0, 30)}`);
      break;
    }
  }
  // A window opens at its top. The settings beside the plan may open at the setting asked for.
  for (const e of document.querySelectorAll("[aria-modal=true] *")) if (!e.matches(".rw-body, .pp-more-body") && e.scrollTop > 4 && /auto|scroll/.test(getComputedStyle(e).overflowY) && !e.matches("textarea,[role=listbox]")) { found.push(`opens scrolled down (${String(e.className).slice(0, 30)})`); break; }
  if (/\bundefined\b|\bNaN\b|\[object|Invalid Date/.test(document.body.innerText)) found.push("a code word");
  if (document.documentElement.scrollWidth > innerWidth + 1) found.push("the page scrolls sideways");
  return found;
});

export const LETTERS = ["abcd", "efghijkl", "mnopqr", "stuvwxyz"];

/** Runs one action from the command search, as a click on its row does: "ran", "off", "missing" or "no search". */
export const runAction = (page, id, label) => openSearch(page).then(() => page.evaluate(async ([want, words]) => {
  const field = document.querySelector("[data-command-input]");
  if (!field) return "no search";
  field.value = words;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((done) => requestAnimationFrame(() => done()));
  const row = document.querySelector(`[role=option][data-command-id="${CSS.escape(want)}"]`);
  if (!row) return "missing";
  if (row.matches("[aria-disabled=true], :disabled")) return "off";
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) row.dispatchEvent(new (type.startsWith("p") ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, button: 0 }));
  row.click();
  return "ran";
}, [id, label]), () => "no search");

export async function actions(bench, check) {
  const lanes = await Promise.all(LETTERS.map(async (letters, lane) => {
    const w = await bench.window(lane % 2 ? { width: 1024, height: 700, light: true } : {});
    w.page.on("filechooser", () => {});
    await w.open();
    return { w, found: await listed(w.page, letters) };
  }));
  const all = [...new Map(lanes.flatMap((lane) => lane.found))].filter(([id]) => !SKIP.test(id));
  const out = { wrong: [], stuck: [], lost: [], errors: [] };
  let off = 0;
  await Promise.all(lanes.map(async ({ w }, lane) => {
    const { page } = w;
    for (const [id, label] of all.filter((_, at) => at % LETTERS.length === lane)) {
      const before = w.errors.length;
      const ran = await runAction(page, id, label);
      if (ran === "off") { off += 1; await w.calm(); continue; }
      if (ran !== "ran") { out.lost.push(`${label} (${ran})`); await w.calm(); continue; }
      await sleep(150);
      await rest(page);
      const bad = await broken(page);
      if (bad.length) out.wrong.push(`${label}: ${[...new Set(bad)].join(", ")}`);
      await w.calm();
      if (await page.evaluate(() => [...document.querySelectorAll("[aria-modal=true],[role=menu]")].some((d) => d.checkVisibility() && d.getClientRects().length))) { out.stuck.push(label); await w.open(); }
      else if (!(await page.locator(".app.has-project").count())) await w.open();
      if (w.errors.length > before) out.errors.push(`${label}: ${w.errors.at(-1).slice(0, 80)}`);
    }
    await w.shut();
  }));
  await check("Actions", "Each one is found by its name and runs", () => share(all.length, out.lost));
  // What needs something picked first is greyed out here; the areas that pick things run those.
  const run = all.length - off;
  await check("Actions", "What it opens fits and reads right", () => share(run, out.wrong));
  await check("Actions", "Escape shuts it", () => share(run, out.stuck));
  await check("Actions", "No error in the console", () => share(run, out.errors));
}
