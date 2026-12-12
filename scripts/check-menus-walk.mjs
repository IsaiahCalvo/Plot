// Control check 2026-10-22, top bar, menus and dialogs: proves the fixes on
// claude/check-menus. Each step prints ok or FAIL; the run exits 1 on a FAIL.
//   npm run site:build && (cd dist-site && python3 -m http.server 8826)
//   node scripts/check-menus-walk.mjs [base url]   (default http://localhost:8826)
// Sources: WAI-ARIA menu button pattern (keys, focus back to the button),
// Radix DropdownMenu (modal: a press outside only shuts it), Acrobat's Print
// dialog (the Pages box is always there, greyed for All), Windows (Esc
// cancels a rename, Shift+F10 opens the shortcut menu).
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:8826";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) errors.push(m.text()); });
const wait = (ms) => page.waitForTimeout(ms);
let fails = 0;
const check = (name, good, detail = "") => {
  if (!good) fails++;
  console.log(`${good ? "ok  " : "FAIL"} ${name}${detail ? `  (${detail})` : ""}`);
};
const focused = () => page.evaluate(() => {
  const a = document.activeElement;
  return a ? `${(a.getAttribute("aria-label") || a.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40)}` : "";
});
const onMenuButton = () => page.evaluate(() => document.activeElement?.matches("[data-rail-file]") ?? false);
const shown = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].some((m) => !m.closest("[hidden]") && m.getClientRects().length > 0), sel);
const paints = () => page.evaluate(() => ({ ...window.__plotPaints }));

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(2000);

// 1. The File menu by keyboard: open on the first item, walk, wrap, letter, Esc back to Menu.
await page.focus("[data-rail-file]");
await page.keyboard.press("Enter"); await wait(200);
check("Enter on Menu opens it", await shown(".file-popover"));
const first = await focused();
await page.keyboard.press("End"); const last = await focused();
await page.keyboard.press("ArrowDown");
check("Down wraps from the last item to the first", (await focused()) === first && first !== last, `${last} -> ${await focused()}`);
await page.keyboard.press("k");
check("A letter jumps to its item", (await focused()).startsWith("Keyboard"), await focused());
await page.keyboard.press("Escape"); await wait(250);
check("Esc shuts the menu and the focus is back on Menu", !(await shown(".file-popover")) && (await onMenuButton()));

// 2. Down on the button opens it; About by letter; Esc in About gives the focus back to Menu.
await page.keyboard.press("ArrowDown"); await wait(250);
check("Down on Menu opens it on an item", await shown(".file-popover") && (await page.evaluate(() => document.activeElement?.closest(".file-popover") !== null)));
// "Add a Sheet" comes first, then "About Plot…".
await page.keyboard.press("a"); await page.keyboard.press("a"); await page.keyboard.press("Enter"); await wait(400);
check("Enter on About opens About", await shown(".about-dialog"));
await page.keyboard.press("Escape"); await wait(400);
check("Esc in About gives the focus back to Menu", await onMenuButton(), await focused());

// 3. A menu opened with the mouse takes the arrows.
await page.mouse.click(22, 22); await wait(250);
await page.keyboard.press("ArrowDown");
check("Mouse-opened menu: Down lands in the menu", await page.evaluate(() => document.activeElement?.closest(".file-popover") !== null), await focused());
await page.keyboard.press("Escape"); await wait(250);

// 4. Picking an item shuts the menu; a press on the plan only shuts it.
await page.mouse.click(22, 22); await wait(250);
await page.click(".file-popover [data-rail-window=project]"); await wait(350);
check("Project settings… shuts the menu behind its window", !(await shown(".file-popover")));
await page.keyboard.press("Escape"); await wait(350);
await page.mouse.click(22, 22); await wait(250);
const pickBefore = await page.evaluate(() => document.querySelectorAll(".is-picked, [aria-selected=true]").length);
await page.mouse.click(700, 500); await wait(350);
const pickAfter = await page.evaluate(() => document.querySelectorAll(".is-picked, [aria-selected=true]").length);
check("A press on the plan shuts the menu and picks nothing", !(await shown(".file-popover")) && pickBefore === pickAfter);

// 5. Rename: a wrong name says why under the field and keeps the caret; Esc keeps the old name.
// The field refuses "/" as it is typed (field-kinds.ts), so the wrong name is one Windows keeps for itself.
const name = await page.evaluate(() => document.querySelector("#rename")?.value ?? "");
await page.mouse.click(22, 22); await wait(250);
await page.fill("#rename", "CON");
let before = await paints();
await page.press("#rename", "Enter"); await wait(400);
let after = await paints();
check("A wrong name: the line under the field, the caret stays, no full repaint",
  (await page.evaluate(() => document.activeElement?.id === "rename" && (document.querySelector(".file-popover .field-error")?.textContent ?? "") !== "" && !document.querySelector(".toast[data-kind=error]"))) && after.full === before.full,
  `full +${after.full - before.full}`);
await page.press("#rename", "Escape"); await wait(400);
check("Esc puts the name back and the focus on Menu",
  (await onMenuButton()) && (await page.evaluate(() => document.querySelector("#rename")?.value ?? "")) === name && !(await shown(".file-popover")));

// 6. Issue: Space presses a focused checkbox; From, to stays put, greyed for the whole set.
await page.keyboard.press("Control+p"); await wait(500);
const box = page.locator(".dialog input[type=checkbox]").first();
const was = await box.isChecked();
await box.focus(); await page.keyboard.press("Space"); await wait(200);
check("Space toggles a focused checkbox", (await box.isChecked()) !== was);
await page.keyboard.press("Space"); await wait(150);
const rangeTop = () => page.evaluate(() => Math.round(document.querySelector(".print-range")?.getBoundingClientRect().top ?? -1));
const allTop = await rangeTop();
check("From, to is shown and greyed for the whole set", allTop > 0 && (await page.locator("[data-print-from]").isDisabled()));
await page.click(".dialog >> text=Page range"); await wait(300);
check("Page range turns From, to on without moving the rows", (await rangeTop()) === allTop && !(await page.locator("[data-print-from]").isDisabled()), `${allTop} -> ${await rangeTop()}`);
await page.keyboard.press("Escape"); await wait(400);

// 7. F10 (polar tracking) repaints only words, and its toast fades out.
await page.evaluate(() => {
  window.__toastGhost = false;
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n instanceof Element && n.matches(".toast.is-leaving-pop, .toast-stack.is-leaving-pop")) window.__toastGhost = true;
  }).observe(document.body, { childList: true, subtree: true });
});
await page.mouse.click(700, 500); await wait(300);
before = await paints();
await page.keyboard.press("F10"); await wait(400);
after = await paints();
check("F10 repaints no more than the changed words", after.full === before.full, `full +${after.full - before.full}`);
await page.keyboard.press("F10"); await wait(300);
await page.waitForFunction(() => window.__toastGhost === true, null, { timeout: 12000 }).catch(() => {});
check("The toast fades out instead of blinking off", await page.evaluate(() => window.__toastGhost === true));

// 8. Shift+F10 on the plan opens Plot's own menu, not the browser's.
await page.mouse.dblclick(500, 450); await wait(800);
await page.locator("[data-desk]").first().focus();
await page.keyboard.press("Shift+F10"); await wait(400);
check("Shift+F10 opens Plot's menu on the plan", await shown(".canvas-menu"));
await page.keyboard.press("Escape"); await wait(300);
await page.keyboard.press("Escape"); await wait(300);

// 9. Paste from Excel with no Tag column: the window says why, once (no toast on top).
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(2000);
await page.keyboard.press("Alt+4"); await wait(600);
await page.click("[data-open-schedule=camera]"); await wait(1500);
// No clipboard to read, so Paste opens its window to paste into.
await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { readText: () => Promise.reject(new Error("locked")), writeText: () => Promise.resolve() } }));
await page.click(".sc-more summary"); await wait(200);
await page.click("[data-paste-schedule]"); await wait(500);
await page.fill("[data-schedule-paste-text]", "garbage");
await page.click("[data-schedule-paste-apply]"); await wait(500);
const said = await page.evaluate(() => document.querySelector("[data-schedule-paste-dialog]")?.textContent ?? "");
check("No Tag column: the window says so and no toast repeats it",
  /Tag column/.test(said) && !(await page.evaluate(() => /Tag column/.test(document.querySelector(".toast")?.textContent ?? ""))));
await page.keyboard.press("Escape"); await wait(300);

// 9b. Buttons that open a menu carry the marker, so Enter, Space and Down open it on its first item.
const inAMenu = () => page.evaluate(() => document.activeElement?.closest('[role="menu"]') !== null);
for (const key of ["Enter", " ", "ArrowDown"]) {
  await page.focus(".sc-more summary");
  // Space acts when it comes up, as a real key held a moment does.
  if (key === " ") { await page.keyboard.down(" "); await wait(120); await page.keyboard.up(" "); } else await page.keyboard.press(key);
  await wait(300);
  const opened = await page.evaluate(() => document.querySelector(".sc-more")?.open === true);
  const into = await inAMenu();
  await page.keyboard.press("Escape"); await wait(300);
  const back = await page.evaluate(() => document.querySelector(".sc-more")?.open === false && document.activeElement?.matches(".sc-more summary"));
  check(`Schedule More: ${key === " " ? "Space" : key} opens it on an item, Esc shuts it back to the button`, opened && into && back);
}
await page.focus("[data-rail-file]"); await page.keyboard.press("Enter"); await wait(300);
await page.keyboard.press("Escape"); await wait(300);
check("Esc in the File menu shuts the menu and leaves the schedule open", !(await shown(".file-popover")) && (await page.evaluate(() => !!document.querySelector(".sc-more"))));
await page.keyboard.press("Alt+1"); await wait(500);
for (const sel of ["[data-sheet-more]", "[data-section-more]"]) {
  await page.locator(sel).first().focus(); await page.keyboard.press("ArrowDown"); await wait(300);
  const into = await inAMenu();
  await page.keyboard.press("Escape"); await wait(300);
  check(`${sel === "[data-sheet-more]" ? "A Sheet's" : "A Section's"} More: Down opens it on an item, Esc goes back`, into && (await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, sel)));
}

// 10. Project settings: Enter keeps the field; Esc cancels, then a second Esc shuts the window.
await page.click("[data-rail-file]"); await wait(250);
await page.click(".file-popover [data-rail-window=project]"); await wait(500);
const sym = "[data-pp-edit=project-symbol]";
await page.fill(sym, "0.3"); await page.press(sym, "Enter"); await wait(800);
check("Enter in a window field keeps the focus in it", await page.evaluate((sym) => document.activeElement?.matches(sym) ?? false, sym));
// The field refuses letters as they are typed (field-kinds.ts), so the wrong value is a size out of range.
await page.keyboard.press("Control+a"); await page.keyboard.type("99"); await page.keyboard.press("Enter"); await wait(300);
await page.keyboard.press("Escape"); await wait(300);
check("Esc cancels the edit, clears the red line, keeps the field",
  (await page.inputValue(sym)) === "0.3" && (await page.evaluate((sym) => document.activeElement?.matches(sym) && !document.querySelector("[aria-modal=true] .pp-error"), sym)));
await page.keyboard.press("Escape"); await wait(500);
check("A second Esc shuts the window, the focus back on Menu", !(await page.evaluate(() => !!document.querySelector("[aria-modal=true]"))) && (await onMenuButton()), await focused());

check("No page or console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
console.log(fails ? `${fails} FAILED` : "all ok");
process.exit(fails ? 1 : 0);
