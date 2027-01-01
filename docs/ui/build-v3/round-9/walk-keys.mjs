// Round 9 walk by keyboard only at 1440: open the job, Fit sheet, Find the highest tag,
// Delete it, place a camera from the Stencil, Undo and Redo, Ctrl 0 on PS01.
// PLOT_JOBS_ROOT=<temp> node docs/ui/build-v3/round-9/walk-keys.mjs
import { check, deviceTags, open, readJob, saved, shot, tags, wait } from "./lib.mjs";

const JOB = "Round Nine";
const { browser, page, errors } = await open(1440, 900);
const key = async (k, ms = 250) => { await page.keyboard.press(k); await wait(page, ms); };
const focused = () => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName} ${a.getAttribute("data-open-path") ?? a.getAttribute("aria-label") ?? a.textContent?.trim().slice(0, 30)}` : ""; });
for (let i = 0; i < 12 && !(await focused()).includes(JOB); i += 1) await key("Tab", 120);
check("keys: Tab reaches the job in the list", (await focused()).includes(JOB), await focused());
await key("Enter", 2500);
await key("Escape", 600);
await key("Control+0", 600);
await shot(page, "keys-1440-01-opened");
// Find C-1-05 and delete it.
await key("Control+f", 400);
await page.keyboard.type("C-1-05");
await wait(page, 500);
await key("Enter", 800);
await shot(page, "keys-1440-02-found");
const picked = await page.evaluate(() => document.querySelector(".props-panel, [data-props]")?.textContent?.replace(/\s+/g, " ").slice(0, 120) ?? "");
console.log("picked:", picked);
await key("Delete", 600);
const gap = page.locator('[data-delete-mode="gap"] >> visible=true');
if (await gap.count()) { await gap.first().focus(); await key("Enter", 500); }
await saved(page);
check("keys: Find, Enter and Delete remove C-1-05", !tags(JOB).includes("C-1-05"), tags(JOB));
// "/" opens the Stencil search; Enter arms Camera; Enter drops at the keyboard cursor.
await key("/", 400);
await page.keyboard.type("Camera");
await wait(page, 300);
await key("Enter", 500);
for (let i = 0; i < 6; i += 1) await key("ArrowRight", 80);
await key("Enter", 600);
await key("Escape", 400);
await saved(page);
check("keys: the camera placed by keyboard is C-1-06, not C-1-05", tags(JOB).includes("C-1-06") && !tags(JOB).includes("C-1-05"), tags(JOB));
await shot(page, "keys-1440-03-placed-c106");
await key("Control+z", 500);
await saved(page);
check("keys: Ctrl Z takes C-1-06 back and the counter returns to 5", !tags(JOB).includes("C-1-06") && readJob(JOB).tagCounters?.["series-c@1"] === 5, readJob(JOB).tagCounters);
await key("Control+y", 500);
await saved(page);
check("keys: Ctrl Y puts C-1-06 back", tags(JOB).includes("C-1-06") && readJob(JOB).tagCounters?.["series-c@1"] === 6, readJob(JOB).tagCounters);
// Next Sheet, then Ctrl 0 on PS01 shows the page.
await key("Control+PageDown", 1200);
await key("Control+0", 700);
const inside = await page.evaluate(() => {
  const desk = document.querySelector(".desk")?.getBoundingClientRect();
  const paper = document.querySelector("[data-paper], .paper, .sheet-paper")?.getBoundingClientRect();
  const sheet = document.querySelector("[data-desk]")?.getAttribute("data-sheet-id");
  return { sheet, inside: !!desk && !!paper && paper.left >= desk.left - 1 && paper.right <= desk.right + 1 && paper.top >= desk.top - 1 && paper.bottom <= desk.bottom + 1 };
});
check("keys: Ctrl 0 on PS01 shows the whole page", inside.inside && /PS/.test(inside.sheet ?? ""), inside);
await shot(page, "keys-1440-04-ps01-ctrl-0");
console.log("devices on B01 at the end", await deviceTags(page));
console.log("errors", errors);
await browser.close();
