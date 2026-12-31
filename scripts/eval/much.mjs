// Too much of everything: names as long as they come, two hundred files, dozens of pages and tabs. Nothing may stick out,
// lie on its neighbor, lose its "…", or say "1 files" and "undefined" (suite rules, "Five versions of every screen").
import { openPanel, PANELS, railButton, share, sleep, within } from "./kit.mjs";
import { cut } from "./look.mjs";

const WORD = "Schoolmasterhousekeepinginfrastructurereplacementprogramme".repeat(2);
const LINE = "Replacement of cameras, doors, paging and network head end across the north, south and gymnasium wings, phase two of three";
const FILES = 200, PAGES = 50, TABS = 14;

/** Words that lie on other words, stick out of the window, or read like a fault. */
const mess = (page, where) => page.evaluate((at) => {
  const wrong = [], boxes = [];
  if (document.scrollingElement.scrollWidth > innerWidth + 1) wrong.push(`${at}: the page scrolls sideways`);
  const seen = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = seen.nextNode(); n; n = seen.nextNode()) {
    const e = n.parentElement;
    if (!n.data.trim() || e.closest("script,style,template,.paper,[data-desk=sheet],svg,.sr-only") || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    let { left, top, right, bottom } = range.getBoundingClientRect();
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX === "visible" && s.overflowY === "visible") continue;
      const r = p.getBoundingClientRect();
      left = Math.max(left, r.left); top = Math.max(top, r.top); right = Math.min(right, r.right); bottom = Math.min(bottom, r.bottom);
    }
    if (right - left < 3 || bottom - top < 3) continue;
    const words = n.data.trim().replace(/\s+/g, " ");
    if (left < -1 || right > innerWidth + 1) wrong.push(`${at}: "${words.slice(0, 24)}" leaves the window`);
    if (/\b(undefined|NaN|null|\[object)\b/.test(words) || /(^|\s)1 (files|pages|sheets|devices|projects|documents|jobs|photos|marks)\b/i.test(words)) wrong.push(`${at}: says "${words.slice(0, 40)}"`);
    const top_ = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    if (!top_ || !(e.contains(top_) || top_.contains(e))) continue;
    // Line by line: two halves of one name that wraps share a box, not a line.
    const lines = [...range.getClientRects()].map((r) => ({ left: Math.max(left, r.left), top: Math.max(top, r.top), right: Math.min(right, r.right), bottom: Math.min(bottom, r.bottom) }));
    boxes.push({ e, words, lines });
  }
  for (let i = 0; i < boxes.length; i += 1) {
    for (let k = i + 1; k < boxes.length; k += 1) {
      const a = boxes[i], b = boxes[k];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      // A menu or a window hides what is under it.
      if (a.e.closest("[role=menu],[role=dialog]") !== b.e.closest("[role=menu],[role=dialog]")) continue;
      if (a.lines.some((x) => b.lines.some((y) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 3 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 4))) wrong.push(`${at}: "${a.words.slice(0, 20)}" lies on "${b.words.slice(0, 20)}"`);
    }
  }
  return { all: boxes.length + 1, wrong };
}, where);

/** Every name in the sample made too long, and fifty pages more. */
const swell = (job) => {
  const long = (i) => (i % 2 ? WORD : LINE);
  const titled = (sheet, name) => ({ ...sheet, name, titleBlock: { ...sheet.titleBlock, drawingTitle: name } });
  const spare = job.sections[1].sheets.at(-1);
  const more = Array.from({ length: PAGES }, (_, i) => titled({ ...spare, id: `B${60 + i}`, markers: [], shapes: [], views: [] }, `${long(i)} ${i}`));
  return {
    ...job,
    project: { ...job.project, name: LINE },
    sections: job.sections.map((section, at) => (at === 1 ? { ...section, title: LINE, sheets: [...section.sheets.map((sheet, i) => titled(sheet, long(i))), ...more] } : section)),
    layers: job.layers.map((layer, i) => ({ ...layer, name: `${long(i)} ${i}` })),
    devices: job.devices.map((device, i) => (i % 3 ? device : { ...device, description: LINE, fields: { ...device.fields, location: long(i) } })),
    typicals: job.typicals.map((typical, i) => ({ ...typical, title: long(i), subtitle: LINE })),
    cableTypes: job.cableTypes.map((cable, i) => (i < 6 ? { ...cable, description: long(i), application: LINE, maker: WORD } : cable)),
  };
};

export async function much(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await w.open();
  const job = await w.job();
  const save = (jobs) => page.evaluate(async (all) => {
    for (const { folder, document } of all) {
      const reply = await fetch("/api/plots/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobFolder: folder, document, create: true, lean: true }) });
      if (!reply.ok) throw new Error((await reply.json()).error);
    }
  }, jobs);
  const small = { ...job, sections: job.sections.map((section) => (section.sheets.length > 3 ? { ...section, sheets: section.sheets.slice(0, 1) } : section)) };
  const stamp = (one, name, n) => ({ ...one, project: { ...one.project, id: `b5906efa-c7ba-48a4-a46b-${String(n).padStart(12, "0")}`, name } });
  await save([{ folder: "Big", document: stamp(swell(job), LINE, 1) }]);
  for (let at = 0; at < FILES; at += 20) await save(Array.from({ length: 20 }, (_, k) => { const i = at + k; const name = i % 5 === 0 ? `${WORD} ${i}` : i % 5 === 1 ? `${LINE} ${i}` : `School ${i}`; return { folder: `Folder ${i}`, document: stamp(small, name, i + 2) }; }));
  const goHome = async () => {
    await page.goto(bench.start);
    await page.waitForSelector("html[data-booted]", { state: "attached" });
    await sleep(800);
    await page.locator('[aria-label="Home"]:visible').first().click();
    await page.locator(".landing-row-title").first().waitFor();
    await sleep(600);
  };
  const said = { all: 0, wrong: [] }, words = { all: 0, wrong: [] };
  const read = async (where) => {
    const m = await mess(page, where); said.all += m.all; said.wrong.push(...m.wrong);
    const c = await cut(page, where); words.all += c.all; words.wrong.push(...c.wrong);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${where.replace(/\W+/g, "-")}.png` });
  };
  const verdict = async (what) => {
    await check("Too much", `${what}: nothing sticks out, overlaps or reads wrong`, () => share(said.all, [...new Set(said.wrong)]));
    await check("Too much", `${what}: long names end in "…" or wrap`, () => share(words.all, [...new Set(words.wrong)]));
    said.all = words.all = 0; said.wrong = []; words.wrong = [];
  };
  /** From a press to the first frame that shows `is`. */
  const wait = (press, is) => page.evaluate(async ([a, b]) => {
    const from = performance.now();
    if (a.key !== undefined) { const f = document.querySelector(a.field); f.focus(); f.value = a.key; f.dispatchEvent(new InputEvent("input", { bubbles: true })); } else document.querySelector(a.at).click();
    const done = new Function(`return ${b}`);
    while (!done() && performance.now() - from < 8000) await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return performance.now() - from;
  }, [press, is]);

  await goHome();
  await check("Too much", `${FILES} files: all are listed`, async () => {
    const n = await page.evaluate(() => Object.keys(globalThis.__plotSiteJobs()).length);
    const shown = await page.locator("body").innerText();
    return share(2, [...(n > FILES ? [] : [`only ${n} kept`]), ...(new RegExp(`\\b${n}\\b`).test(shown) ? [] : [`Home does not say ${n}`])]);
  });
  await read("Documents");
  const row = page.locator(".landing-row-title").first();
  await check("Too much", `A click on one of ${FILES} files shows it at once`, async () => {
    const rows = await page.locator("[data-home-pick]").evaluateAll((all) => all.map((e) => e.dataset.homePick));
    return within(await wait({ at: `[data-home-pick="${rows[5]}"]` }, `document.querySelector("[data-home-open-picked]")?.dataset.homeOpenPicked === ${JSON.stringify(rows[5])}`), 100);
  });
  await check("Too much", "A file that arrives above the one he reads moves nothing", async () => {
    const list = page.locator(".home-ledger-list").first();
    await list.evaluate((e) => { e.scrollTop = 2400; }); await sleep(400);
    const at = () => page.evaluate(() => { const list = document.querySelector(".home-ledger-list").getBoundingClientRect(); const rows = [...document.querySelectorAll("[data-home-doc]")]; const row = (globalThis.evalRow && rows.find((r) => r.dataset.homeDoc === globalThis.evalRow)) ?? rows.find((r) => r.getBoundingClientRect().top > list.top + 200); globalThis.evalRow = row.dataset.homeDoc; return [row.getBoundingClientRect().top, rows.length]; });
    const [top, before] = await at();
    // A copy of the one he reads: it is the newest, so it goes in at the top.
    await page.evaluate(() => { const r = [...document.querySelectorAll("[data-home-doc]")].find((e) => e.dataset.homeDoc === globalThis.evalRow); const b = r.getBoundingClientRect(); r.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: b.left + 90, clientY: b.top + 10 })); });
    await page.locator(".home-menu:not([hidden]) [role=menuitem]", { hasText: "Duplicate" }).first().click();
    await page.waitForFunction((n) => document.querySelectorAll("[data-home-doc]").length > n, before, { timeout: 8000 }).catch(() => {});
    await sleep(400);
    const [now, after] = await at();
    await list.evaluate((e) => { e.scrollTop = 0; });
    return share(1, after > before ? (Math.abs(now - top) <= 1 ? [] : [`it moved ${Math.round(now - top)} px`]) : ["the new file never showed"]);
  });
  await sleep(300);
  await row.click(); await sleep(500); await read("Documents, one picked"); await w.calm();
  await row.click({ button: "right" }); await sleep(400); await read("Documents, a row's menu"); await w.calm();
  const field = 'input[type="search"]:not([hidden]), .home-search input, input[placeholder^="Search"]';
  if (await page.locator(field).first().count()) {
    await check("Too much", "Search among them answers at once", async () => within(await wait({ key: "School 137", field }, '[...document.querySelectorAll(".landing-row-title")].filter((e) => e.getClientRects().length).length < 4'), 250));
    await read("Documents, searched");
    await page.locator(field).first().fill("nothing at all like this"); await sleep(500); await read("Documents, none match");
    await page.locator(field).first().fill(""); await sleep(500);
  }
  for (const name of ["Projects", "Templates", "Archive"]) {
    const nav = page.locator(".home-nav-row", { hasText: name }).first();
    if (!(await nav.count())) continue;
    await check("Too much", `${name} opens at once with ${FILES} files`, async () => {
      await nav.evaluate((e) => { e.dataset.evalNav = "1"; });
      const took = await wait({ at: "[data-eval-nav]" }, `[...document.querySelectorAll("h1,h2")].some((e) => e.getClientRects().length && e.textContent.trim() === "${name}")`);
      return within(took, 250);
    });
    await page.evaluate(() => document.querySelectorAll("[data-eval-nav]").forEach((e) => e.removeAttribute("data-eval-nav")));
    await sleep(500); await read(name);
  }
  await page.locator(".home-nav-row", { hasText: "Documents" }).first().click();
  await page.setViewportSize({ width: 960, height: 640 }); await sleep(600); await read("Documents, small window");
  await page.setViewportSize({ width: 1440, height: 900 }); await sleep(400);
  await verdict("Home");

  const rows = page.locator(".landing-row-title");
  for (let i = 1; i <= TABS; i += 1) {
    await rows.nth(i).evaluate((e) => e.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    await page.waitForSelector(".app.has-project"); await sleep(250);
    await page.locator('.app-tab,[aria-label="Home"]').first().click();
    await rows.first().waitFor();
  }
  await read("Home with many tabs");
  await check("Too much", `Home stays in reach with ${TABS} jobs open`, async () => {
    const lost = [];
    for (const at of [0, 300, 99999]) {
      const seen = await page.evaluate((x) => {
        const home = document.querySelector("[data-app-tab-home]");
        home.parentElement.scrollLeft = x;
        const r = home.getBoundingClientRect();
        return r.left >= -1 && home.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      }, at);
      if (!seen) lost.push(`gone when scrolled to ${at}`);
    }
    return share(3, lost);
  });
  await page.evaluate((name) => { const all = [...document.querySelectorAll(".landing-row-title")]; (all.find((e) => e.textContent.replace(/\s+/g, " ").trim() === name) ?? all[0]).dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); }, LINE);
  await page.waitForSelector(".app.has-project"); await sleep(2500);
  await read("Desk");
  for (const name of PANELS) {
    await openPanel(page, name); await sleep(600); await read(name); await railButton(page, name).click(); await sleep(300);
  }
  const spot = await page.evaluate(() => { const r = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].map((e) => e.getBoundingClientRect()).find((one) => one.width && one.x > 150 && one.right < 1000 && one.y > 150 && one.bottom < 700); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
  if (spot) { await page.mouse.click(...spot); await sleep(600); await read("A device picked"); await page.mouse.click(...spot, { button: "right" }); await sleep(400); await read("Its menu"); await w.calm(); }
  await page.locator('[data-head-menu="share"]').click(); await sleep(400); await read("Share menu");
  await page.locator("#head-menu-share .menu-item", { hasText: "Export PDF" }).first().click(); await sleep(900); await read("Export window"); await w.calm();
  await page.setViewportSize({ width: 960, height: 640 }); await sleep(800); await read("Desk, small window");
  await page.setViewportSize({ width: 1440, height: 900 }); await sleep(600);
  await verdict("An open job");
  await check("Too much", "No error went unseen in all that", () => share(1, w.errors.slice(0, 1)));
  await w.shut();
}
