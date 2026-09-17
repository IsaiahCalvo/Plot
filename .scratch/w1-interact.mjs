import { chromium } from "playwright";

const fails = [];
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) fails.push(name);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => fails.push(`console: ${error.message}`));
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(600);

const cls = () => page.getAttribute("[data-app-frame]", "class");
const visible = (sel) => page.locator(sel).first().isVisible();

// Rails: the collapse button and F7/F8.
await page.click('.rail-left [data-toggle-rail="left"]');
check("Stencil collapses to a strip", (await cls()).includes("is-left-closed"));
await page.keyboard.press("F7");
check("F7 puts the Stencil back", !(await cls()).includes("is-left-closed"));
await page.keyboard.press("F8");
check("F8 collapses the right rail", (await cls()).includes("is-right-closed"));
await page.keyboard.press("F8");

// Rail tabs.
await page.click('[data-rail-tab="notes"]');
check("Notes tab opens", await visible('[data-rail-pane="notes"]'));
await page.click('[data-rail-tab="schedules"]');
check("Schedules tab opens", await visible('[data-rail-pane="schedules"]'));
check("Schedules names the three schedules", (await page.locator("[data-open-schedule]").count()) === 3);
await page.click('[data-rail-tab="layers"]');

// A draw split button and Esc.
await page.click('[data-flyout="shape"]');
check("Shape flyout opens", await visible('[data-flyout="shape"] + .flyout, .split.is-on .flyout'));
await page.keyboard.press("Escape");
check("Esc closes the flyout", !(await visible(".flyout:not([hidden])")));

// Arming a tool from the tool bar.
await page.locator('[data-desk-tool="rectangle"] >> visible=true').first().click();
await page.waitForTimeout(250);
check(
  "the status strip says the armed tool",
  (await page.textContent("[data-status-tool]"))?.toLowerCase().includes("rectangle") === true,
  await page.textContent("[data-status-tool]"),
);

// Snap.
const snaps = page.locator("[data-snap-toggle]");
check("Snap has one face in the tool bar and one in the strip", (await snaps.count()) === 2);
const snapBefore = await snaps.first().getAttribute("aria-pressed");
await snaps.first().click();
await page.waitForTimeout(200);
const after = await snaps.first().getAttribute("aria-pressed");
check("Snap toggles and both faces agree",
  after !== snapBefore && (await snaps.nth(1).getAttribute("aria-pressed")) === after);
await snaps.first().click();

// Zoom menu.
await page.click('[data-flyout="zoom"]');
check("the zoom menu lists its choices", (await page.locator("[data-zoom-choice]").count()) >= 5);
await page.keyboard.press("Escape");

// Undo and Redo say why they are off.
check("Undo is disabled with a reason",
  (await page.getAttribute("[data-history='undo']", "disabled")) !== null
  || (await page.locator("[data-history='undo'][disabled]").count()) === 1,
  await page.getAttribute("[data-history='undo']", "title"));

// The Sheet tab menu.
await page.click(".sheet-tab-strip [data-sheet-tab]", { button: "right" });
await page.waitForTimeout(200);
check("right-click a Sheet tab opens its menu", await visible("[data-tab-menu]"));
await page.keyboard.press("Escape");

// File.
await page.click('[data-toggle-chrome="file"]');
await page.waitForTimeout(200);
check("File opens the Project verbs", await visible(".file-menu"));
await page.keyboard.press("Escape");

// Phone.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
const openStop = () => page.getAttribute("[data-app-frame]", "data-phone-open");
// A press on the chrome must not reach the desk: the repaint it triggers used to
// eat the first tap on a stop. This loop is that regression.
for (const stop of ["sheets", "stencil", "tools", "layers", "file"]) {
  await page.click(`.phone-bottom [data-phone-stop="${stop}"]`);
  await page.waitForTimeout(300);
  check(`phone ${stop} opens its drawer`, (await openStop()) === stop, await openStop());
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check(`Esc closes phone ${stop}`, (await openStop()) === "");
}

await browser.close();
console.log(fails.length === 0 ? "\nEvery interaction answered." : `\n${fails.length} failures:\n - ${fails.join("\n - ")}`);
process.exit(fails.length === 0 ? 0 : 1);
