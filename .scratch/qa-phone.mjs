// Phone QA at 390x844: one shape by drag, the title block, the bottom bar and
// its drawers, and then the awkward things — refresh mid-edit, a resize across
// every breakpoint with a shape selected, Esc during a gesture.
import { chromium } from "playwright";
import { clickFirst, dismissDialogs } from "../scripts/lib/chrome-doors.mjs";

const SHOTS = "docs/ui/build-v2/integration";
let bad = 0;
const say = (name, ok, note = "") => {
  if (!ok) bad += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${note ? ` · ${note}` : ""}`);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
page.on("pageerror", (error) => console.log("ERROR:", error.message));
await page.goto("http://127.0.0.1:5410", { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
await page.fill("#job-folder", `QA-phone-${Date.now()}`);
await page.fill("#project-name", "Woodland Park Public Library");
await page.click("#create");
await page.waitForTimeout(400);
await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(600);

const shapes = () => page.locator("[data-shape-id]").count();
const drag = async (from, to) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(250);
};

// 1. Draw one shape with the bottom bar.
const before = await shapes();
await clickFirst(page, '[data-desk-tool="rectangle"]');
const viewport = await page.locator("[data-viewport]").boundingBox();
const start = { x: viewport.x + viewport.width / 2 - 50, y: viewport.y + viewport.height / 2 - 40 };
await drag(start, { x: start.x + 100, y: start.y + 80 });
say("a rectangle by drag on the phone", (await shapes()) > before, `${before} → ${await shapes()} shapes`);

// 2. Nothing chrome stands on the top 40% of the screen, and no drawer hides the
// paper the marker has to be dropped on.
const overlapTop = () =>
  page.evaluate(() => {
    const limit = window.innerHeight * 0.4;
    const surfaces = [...document.querySelectorAll(".phone-bar, .phone-drawer, .rail-pane, .popover, .schedule-dock, .flyout")];
    return surfaces
      .filter((node) => {
        const box = node.getBoundingClientRect();
        const seen = box.width > 4 && box.height > 4 && getComputedStyle(node).visibility !== "hidden" && getComputedStyle(node).display !== "none";
        return seen && box.top < limit;
      })
      .map((node) => `${node.className.toString().split(" ")[0]} at ${Math.round(node.getBoundingClientRect().top)}`);
  });
say("nothing covers the top 40%", (await overlapTop()).length === 0, (await overlapTop()).join(", ") || "clear");

// Every phone drawer in turn: open it, check it leaves the paper reachable, close it.
const doors = await page.locator(".phone-bottom [data-phone-stop]").all();
let clean = 0;
for (const door of doors) {
  const name = (await door.getAttribute("data-phone-stop")) ?? "?";
  await door.click({ force: true }).catch(() => {});
  await page.waitForTimeout(320);
  // Below 768 a drawer either insets the desk or overlays it with a way out.
  // What must never happen is a drawer he cannot close, or one that leaves the
  // paper unreachable after he closes it.
  const reachable = () =>
    page.evaluate(() => {
      const paper = document.querySelector(".paper")?.getBoundingClientRect();
      if (!paper) return false;
      const point = document.elementFromPoint(Math.round(paper.left + paper.width / 2), Math.round(paper.top + paper.height / 2));
      return Boolean(point?.closest("[data-viewport], .paper"));
    });
  const open = await page.evaluate(() => document.querySelector("[data-app-frame]")?.getAttribute("data-phone-open") ?? "");
  const wayOut = await door.isVisible();
  await door.click({ force: true }).catch(() => {});
  await page.waitForTimeout(320);
  const closed = await page.evaluate(() => document.querySelector("[data-app-frame]")?.getAttribute("data-phone-open") ?? "");
  const ok = open === name && wayOut && closed !== name && (await reachable());
  say(`the ${name} drawer opens, closes and gives the sheet back`, ok, ok ? "closed from its own button" : `open=${open} closed=${closed} wayOut=${wayOut}`);
  if (ok) clean += 1;
  await page.keyboard.press("Escape");
  await page.waitForTimeout(220);
}
say("every phone drawer behaved", clean === doors.length, `${clean} of ${doors.length}`);

// 3. The title block on the phone.
const strip = await page.locator("[data-title-block]").first().boundingBox();
await page.mouse.dblclick(strip.x + strip.width / 2, strip.y + strip.height / 2);
await page.waitForTimeout(400);
const editing = await page.locator(".title-edit").count();
const tbField = page.locator(".title-edit [data-tb-field]").first();
if (editing > 0) {
  await tbField.fill("IC");
  await page.waitForTimeout(200);
}
say("the phone edits the title block in place", editing > 0 && (await tbField.inputValue()) === "IC", editing > 0 ? "typed" : "no edit boxes");
await page.screenshot({ path: `${SHOTS}/qa-phone-title-block.png` });
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

// 4. Refresh mid-edit: the shape has to still be there afterwards.
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(900);
await dismissDialogs(page);
say("a refresh mid-edit keeps the work", (await shapes()) > 0, `${await shapes()} shapes after reload`);

// 5. Resize across every breakpoint with a shape selected.
await clickFirst(page, '[data-desk-tool="select"]');
const mark = await page.locator("[data-shape-id]").first().boundingBox();
if (mark) {
  const point = await page.evaluate((box) => {
    for (let step = 1; step < 40; step += 1) {
      const along = step / 40;
      const candidate = { x: box.x + box.width * along, y: box.y + 3 };
      const hit = document.elementFromPoint(candidate.x, candidate.y);
      if (hit?.closest("[data-shape-id]")) return candidate;
    }
    return null;
  }, mark);
  if (point) await page.mouse.click(point.x, point.y);
}
await page.waitForTimeout(300);
const held = await page.locator("[data-handle]").count();
let broke = [];
for (const width of [390, 480, 600, 700, 767, 768, 900, 1024, 1280, 1440]) {
  await page.setViewportSize({ width, height: 844 });
  await page.waitForTimeout(320);
  const wide = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
  if (wide.scrollWidth > wide.innerWidth + 1) broke.push(`${width}px scrolls sideways (${wide.scrollWidth})`);
}
say("no breakpoint scrolls sideways with a shape held", broke.length === 0, broke.join(", ") || `${held} handles held throughout`);

// 6. Esc during a gesture, at phone width.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
const escBefore = await page.locator("[data-shape-id]").first().boundingBox();
if (escBefore) {
  await page.mouse.move(escBefore.x + escBefore.width / 2, escBefore.y + 3);
  await page.mouse.down();
  await page.mouse.move(escBefore.x + 90, escBefore.y + 70, { steps: 6 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.waitForTimeout(300);
}
const escAfter = await page.locator("[data-shape-id]").first().boundingBox();
say("Esc during a phone drag puts it back", escBefore && escAfter && Math.abs(escAfter.x - escBefore.x) < 3, escBefore ? `x ${Math.round(escBefore.x)} → ${Math.round(escAfter.x)}` : "no shape");

console.log(`\n${bad} failures`);
await browser.close();
process.exit(bad > 0 ? 1 : 0);
