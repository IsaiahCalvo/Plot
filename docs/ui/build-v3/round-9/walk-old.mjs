// Round 9 walk: a .plt from before round 9 (no tag counter, Plot's old 7.6 in Notes
// frame) opened at 1024. PLOT_JOBS_ROOT=<temp> node docs/ui/build-v3/round-9/walk-old.mjs
import { check, deleteHighest, deviceTags, dropCamera, open, openJob, readJob, saved, shot, tags, wait } from "./lib.mjs";

const JOB = "Old Job";
check("the old file has no counter on disk", readJob(JOB).tagCounters === undefined);
const { browser, page, errors } = await open(1024, 768);
await openJob(page, JOB);
await page.keyboard.press("Escape");
await wait(page, 1200);
const frame = await page.evaluate(() => {
  const f = document.querySelector("[data-notes-frame]")?.getBoundingClientRect();
  const v = document.querySelector("[data-viewport]")?.getBoundingClientRect();
  return f && v ? { heightIn: +(f.height / (v.width / 32.6)).toFixed(2), bottomIn: +((f.bottom - v.top) / (v.width / 32.6) + 0.28).toFixed(2) } : null;
});
check("the old 7.6 in Notes frame opens fitted to its three notes", frame && frame.heightIn < 2.6, frame);
check("its foot stays where it was (23 in)", frame && Math.abs(frame.bottomIn - 23) < 0.1, frame);
await shot(page, "old-1024-01-opened");
await deleteHighest(page, "C-1-05");
await saved(page);
await dropCamera(page, 8, 3);
await saved(page);
check("old file: after deleting its highest, C-1-05, the next is C-1-06", tags(JOB).includes("C-1-06") && !tags(JOB).includes("C-1-05"), tags(JOB));
check("old file now carries the counter", readJob(JOB).tagCounters?.["series-c@1"] === 6, readJob(JOB).tagCounters);
await page.keyboard.press("Control+z"); await wait(page, 400);
await saved(page);
check("undo of that drop: counter back to the seeded 5, C-1-05 still retired", readJob(JOB).tagCounters?.["series-c@1"] === 5 && (await deviceTags(page)).join() === "C-1-01,C-1-02,C-1-03,C-1-04", readJob(JOB).tagCounters);
await page.reload({ waitUntil: "networkidle" });
await openJob(page, JOB);
await page.keyboard.press("Escape");
await dropCamera(page, 9, 3);
await saved(page);
check("after a reload the next drop is still C-1-06", tags(JOB).includes("C-1-06") && !tags(JOB).includes("C-1-05"), tags(JOB));
await shot(page, "old-1024-02-after-reload");
console.log("errors", errors);
await browser.close();
