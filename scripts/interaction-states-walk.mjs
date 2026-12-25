// Interaction states walk (docs/suite/SUITE-RULES.md "One look for every control";
// docs/ui/interaction-states-audit.md). With a real mouse at 1440 x 900, on a sample of each
// kind of control: hover changes the fill, a press changes it again and lands at once, and
// letting go off the control fires no click. Then one drag: the row lifts solid and the cursor
// is grabbing over everything.
//   node scripts/interaction-states-walk.mjs <page url> [shots dir]
// The page is the test site with a sample job open: `npm run site:build`, serve dist-site and
// pass http://127.0.0.1:<port>/index.html?reset (or /site.html?reset on a dev server that has
// the samples in /seed). Exits 1 when any check fails.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [url, outDir] = process.argv.slice(2);
if (!url) throw new Error("Usage: node scripts/interaction-states-walk.mjs <page url> [shots dir]");
if (outDir) mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM || undefined, ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failures = 0;
const check = (ok, words) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${words}`);
  if (!ok) failures += 1;
};
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => (outDir ? page.screenshot({ path: path.join(outDir, `${name}.png`) }) : null);

/** The look a person sees on the control: its own fill and ink, or the plate it draws behind its glyph. */
const fill = (selector, pseudo) =>
  page.evaluate(([sel, ps]) => {
    const el = document.querySelector(sel);
    if (!el) return "missing";
    // A segmented item hovers by its ink alone (its track is the hover grey already), so the ink counts.
    return ps ? getComputedStyle(el, ps).backgroundColor : `${getComputedStyle(el).backgroundColor} ink ${getComputedStyle(el).color}`;
  }, [selector, pseudo ?? ""]);

/** Hover, press, and let go off the control. `mark` is how the walk finds that one element again. */
async function states(name, locator, { pseudo, selected = false, drags = false } = {}) {
  const box = await locator.boundingBox();
  if (!box) return check(false, `${name}: not on screen`);
  await locator.evaluate((el) => el.setAttribute("data-walk-target", ""));
  const sel = "[data-walk-target]";
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(700, 450);
  await wait(250);
  const rest = await fill(sel, pseudo);
  const cursor = await page.evaluate((s) => getComputedStyle(document.querySelector(s)).cursor, sel);
  const clicks = await locator.evaluate((el) => {
    el.addEventListener("click", () => (el.dataset.walkClicks = String(Number(el.dataset.walkClicks ?? 0) + 1)), true);
    return 0;
  });
  await page.mouse.move(x, y);
  await wait(300);
  const hover = await fill(sel, pseudo);
  await page.mouse.down();
  const pressed = await fill(sel, pseudo); // read at once: a press does not ease in
  await wait(60);
  // Something that drags would start a drag on the way off, so its press is let go by Escape instead.
  if (drags) await page.keyboard.press("Escape");
  else await page.mouse.move(700, 450);
  await page.mouse.up();
  await wait(250);
  const after = await page.evaluate((s) => {
    const el = document.querySelector(s);
    const n = el ? Number(el.dataset.walkClicks ?? 0) : -1;
    el?.removeAttribute("data-walk-target");
    return n;
  }, sel);
  if (selected) check(hover === rest, `${name}: hover does not repaint the selected fill (${rest})`);
  else check(hover !== rest, `${name}: hover changes the fill (${rest} -> ${hover})`);
  check(pressed !== hover && pressed !== rest, `${name}: pressed is its own step, at once (${hover} -> ${pressed})`);
  if (!drags) check(after === clicks, `${name}: letting go off the control cancels the click`);
  return cursor;
}

try {
  await page.goto(url, { waitUntil: "commit", timeout: 0 });
  await page.waitForSelector(".app.has-project", { timeout: 120000 });
  await wait(1500);

  // The bottom dock, the rail, the page tabs, the top bar.
  await states("dock tool", page.locator(".dock-btn[aria-label^='Line']").first());
  await states("segmented item", page.locator(".seg-item:not([aria-pressed='true'], [aria-selected='true']):visible").first());
  await states("dock tool, selected", page.locator(".dock-btn[aria-pressed='true']").first(), { selected: true });
  await states("dock caret", page.locator(".dock-caret").first());
  await states("rail button", page.locator(".rail-btn").nth(1), { pseudo: "::before" });
  await states("page tab", page.locator(".sheet-tab[aria-selected='false']").first(), { drags: true });
  const tabCursor = await states("page tab, selected", page.locator(".sheet-tab[aria-selected='true']").first(), { selected: true, drags: true });
  check(tabCursor === "grab", `page tab, selected: the cursor is grab, as the tab is what a drag holds (${tabCursor})`);
  await states("primary button", page.locator(".p-btn.is-primary").first());
  await states("Page card button", page.locator(".pp-more-btn").first());

  // A disabled control: no hover, no press, and the cursor says no.
  const undo = page.locator(".strip-btn:disabled").first();
  if (await undo.count()) {
    const box = await undo.boundingBox();
    await page.mouse.move(box.x + 14, box.y + 14);
    await wait(250);
    const look = await undo.evaluate((el) => [getComputedStyle(el).cursor, getComputedStyle(el).backgroundColor]);
    check(look[0] === "not-allowed", `disabled button: the cursor is not-allowed (${look[0]})`);
    check(look[1] === "rgba(0, 0, 0, 0)", `disabled button: no hover fill (${look[1]})`);
  }

  // A menu and its items.
  await page.locator(".rail-btn").first().click();
  await wait(400);
  await states("menu item", page.locator(".menu-item:has-text('Add a Page')").first());
  await page.keyboard.press("Escape");

  // Left-rail rows: Pages, Layers with their toggles, Blocks.
  await page.click(".rail-btn[aria-label='Pages']");
  await wait(600);
  await states("panel icon button", page.locator(".pane-close:visible").first());
  await states("Pages row", page.locator(".sl-row:not([aria-current='true'])").first(), { drags: true });
  await page.click(".rail-btn[aria-label='Layers']");
  await wait(600);
  await states("Layers row", page.locator(".layer-row[data-layer-id]").nth(1), { drags: true });
  await states("Layers eye toggle", page.locator(".layer-row[data-layer-id] .layer-toggle").first());
  await shot("layers-rest");

  // The drag: a Layer row lifts solid, and the cursor is grabbing over the whole window.
  const row = page.locator(".layer-row[data-layer-id]").nth(2);
  const box = await row.boundingBox();
  const grab = await row.evaluate((el) => getComputedStyle(el).cursor);
  check(grab === "grab", `Layers row: the cursor is grab before a drag (${grab})`);
  await page.mouse.move(box.x + 120, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + box.height / 2 + 12, { steps: 3 });
  await page.mouse.move(box.x + 120, box.y + box.height / 2 + 48, { steps: 8 });
  await wait(350);
  const lift = await page.evaluate(() => {
    const el = document.querySelector(".layer-row.is-lifted");
    if (!el) return null;
    const c = getComputedStyle(el);
    const wash = getComputedStyle(document.documentElement).getPropertyValue("--accent-wash").trim();
    const probe = Object.assign(document.createElement("i"), { style: `color:${wash}` });
    document.body.append(probe);
    const want = getComputedStyle(probe).color;
    probe.remove();
    const far = document.elementFromPoint(800, 450);
    return { opacity: c.opacity, solid: c.backgroundColor === want, shadow: c.boxShadow !== "none", radius: c.borderTopLeftRadius, far: far ? getComputedStyle(far).cursor : "" };
  });
  await shot("layers-drag");
  check(Boolean(lift), "Layers row: a drag lifts the row");
  if (lift) {
    check(lift.opacity === "1" && lift.solid, `lifted row: one solid selected fill, not see-through (opacity ${lift.opacity})`);
    check(lift.shadow && lift.radius === "6px", `lifted row: a shadow and 6px corners (${lift.radius})`);
    check(lift.far === "grabbing", `drag: the cursor is grabbing over the whole window (${lift.far})`);
  }
  await page.keyboard.press("Escape");
  await page.mouse.up();
} finally {
  console.log(errors.length ? `errors:\n${errors.join("\n")}` : "no page errors");
  console.log(failures ? `${failures} failed` : "all passed");
  await browser.close();
  if (failures) process.exitCode = 1;
}
