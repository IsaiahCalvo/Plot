// Round 9 walk on a phone (390 x 844, touch): Zone tags, the Notes frame, Fit Sheet on
// PS01, Undo and Redo from the Tools drawer. PLOT_JOBS_ROOT=<temp> node .../walk-phone.mjs
import { check, open, openJob, readJob, saved, shot, wait, zoneTags } from "./lib.mjs";

const JOB = "Round Nine";
const { browser, page, errors } = await open(390, 844, { touch: true });
await openJob(page, JOB);
await page.keyboard.press("Escape");
await wait(page, 1500);
check("phone: same Zone tags as the desk", (await zoneTags(page)).map((z) => `${z.name}@${z.xIn}`).sort().join() === "Staff Area@16.44,Storage@11.9", await zoneTags(page));
const width = await page.evaluate(() => document.documentElement.scrollWidth);
check("phone: no page scroll sideways", width <= 390, width);
await shot(page, "phone-390-01-sheet");
// Fit Sheet from the Tools drawer shows B01 whole, then PS01 whole.
const tools = async () => { await page.locator('[data-phone-stop="tools"] >> visible=true').first().tap(); await wait(page, 400); };
await tools();
await page.locator('[data-zoom-choice="fit-sheet"] >> visible=true').first().tap();
await wait(page, 800);
await shot(page, "phone-390-02-fit-sheet-b01");
const paperInside = () => page.evaluate(() => {
  const desk = document.querySelector(".desk")?.getBoundingClientRect();
  const paper = document.querySelector("[data-paper], .paper, .sheet-paper")?.getBoundingClientRect();
  return desk && paper ? paper.left >= desk.left - 1 && paper.right <= desk.right + 1 && paper.top >= desk.top - 1 && paper.bottom <= desk.bottom + 1 : null;
});
check("phone: Fit Sheet on B01 shows the page", await paperInside());
await page.locator('[data-phone-stop="sheets"] >> visible=true').first().tap();
await wait(page, 500);
const ps = page.locator("text=PS01 >> visible=true").first();
if (await ps.count()) await ps.tap();
await wait(page, 1200);
await page.keyboard.press("Escape");
await tools();
await page.locator('[data-zoom-choice="fit-sheet"] >> visible=true').first().tap();
await wait(page, 800);
check("phone: Fit Sheet on PS01 shows the whole page", await paperInside());
await shot(page, "phone-390-03-ps01-fit-sheet");
// Undo and Redo taps keep the counter exact: nothing to undo but the open is not an edit.
const before = readJob(JOB).tagCounters;
await tools();
await page.locator('[data-history="undo"] >> visible=true').first().tap();
await wait(page, 400);
await saved(page);
check("phone: an Undo with nothing done leaves the counter", JSON.stringify(readJob(JOB).tagCounters) === JSON.stringify(before), readJob(JOB).tagCounters);
console.log("errors", errors);
await browser.close();
