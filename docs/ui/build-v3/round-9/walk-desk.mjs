// Round 9 walk on the desk: tag counter with undo/redo and reload, Zone tags over the
// plan's labels, Fit sheet on PS01, the Notes frame, Duplicate Sheet, Issue.
// PLOT_JOBS_ROOT=<temp> node docs/ui/build-v3/round-9/walk-desk.mjs <width> <height>
import { readFileSync } from "node:fs";
import path from "node:path";
import { check, count, deleteHighest, deviceTags, dropCamera, open, openJob, pdfWords, readJob, ROOT, saved, shot, tags, viewportPoint, wait, zoneTags } from "./lib.mjs";

const W = Number(process.argv[2] ?? 1440);
const H = Number(process.argv[3] ?? 900);
const JOB = "Round Nine";
const tag = `desk-${W}`;
const { browser, page, errors } = await open(W, H);
await openJob(page, JOB);
// The Patching card the job was saved with: shut it so the plan shows.
await page.keyboard.press("Escape");
await wait(page, 1500);

// Zone tags: Staff Area moved off OPEN OFFICE, Conference 110 hidden, Storage at its middle.
const zones = await zoneTags(page);
check(`${tag} Zone tags drawn`, zones.map((z) => z.name).sort().join() === "Staff Area,Storage", zones);
await shot(page, `${tag}-01-opened`);
// Zoom in on the rooms: Ctrl and the wheel over the OPEN OFFICE label.
const at = await viewportPoint(page, 16.4, 9.4);
await page.mouse.move(at.x, at.y);
for (let i = 0; i < 4; i += 1) { await page.keyboard.down("Control"); await page.mouse.wheel(0, -120); await page.keyboard.up("Control"); await wait(page, 120); }
await wait(page, 800);
await shot(page, `${tag}-02-zone-tags-zoomed`);

// Fit sheet (Ctrl 0) on PS01 shows the whole page.
await page.locator('[data-sheet-tab="PS1"]').first().click();
await wait(page, 1200);
await page.keyboard.press("Control+0");
await wait(page, 800);
const fit = await page.evaluate(() => {
  const desk = document.querySelector(".desk")?.getBoundingClientRect();
  const paper = document.querySelector("[data-paper], .paper, .sheet-paper")?.getBoundingClientRect();
  return desk && paper ? { inside: paper.left >= desk.left - 1 && paper.right <= desk.right + 1 && paper.top >= desk.top - 1 && paper.bottom <= desk.bottom + 1, paper: [paper.left, paper.top, paper.width, paper.height].map(Math.round), desk: [desk.left, desk.top, desk.width, desk.height].map(Math.round) } : null;
});
check(`${tag} Fit sheet on PS01 shows the whole page`, fit?.inside, fit);
await shot(page, `${tag}-03-ps01-fit-sheet`);
await page.locator('[data-sheet-tab="B1"]').first().click();
await wait(page, 1200);
await page.keyboard.press("Control+0");
await wait(page, 600);

// Tags are never reused: delete C-1-05 (the highest), drop, undo, redo.
await deleteHighest(page, "C-1-05");
await saved(page);
check(`${tag} C-1-05 deleted`, !tags(JOB).includes("C-1-05"), tags(JOB));
await dropCamera(page, 8, 3);
await saved(page);
check(`${tag} next drop after deleting the highest is C-1-06`, tags(JOB).includes("C-1-06") && !tags(JOB).includes("C-1-05"), tags(JOB));
check(`${tag} counter saved`, readJob(JOB).tagCounters?.["series-c@1"] === 6, readJob(JOB).tagCounters);
await page.keyboard.press("Control+z"); await wait(page, 400);
await page.keyboard.press("Control+z"); await wait(page, 400);
await saved(page);
check(`${tag} two undos bring C-1-05 back, no C-1-06`, (await deviceTags(page)).join() === "C-1-01,C-1-02,C-1-03,C-1-04,C-1-05", await deviceTags(page));
check(`${tag} undo puts the counter back to 5`, readJob(JOB).tagCounters?.["series-c@1"] === 5, readJob(JOB).tagCounters);
await page.keyboard.press("Control+Shift+z"); await wait(page, 400);
await page.keyboard.press("Control+Shift+z"); await wait(page, 400);
await saved(page);
check(`${tag} two redos: C-1-05 gone, C-1-06 back`, (await deviceTags(page)).join() === "C-1-01,C-1-02,C-1-03,C-1-04,C-1-06", await deviceTags(page));
// Straight after, delete the new highest and reload before anything else.
await deleteHighest(page, "C-1-06");
await saved(page);
await page.reload({ waitUntil: "networkidle" });
await openJob(page, JOB);
await page.keyboard.press("Escape");
await dropCamera(page, 9, 3);
await saved(page);
check(`${tag} after deleting C-1-06 and a reload the next is C-1-07`, tags(JOB).includes("C-1-07") && !tags(JOB).includes("C-1-06"), tags(JOB));
const preview = await page.evaluate(() => document.querySelector("[data-place-next], .place-bar")?.textContent ?? "");
await shot(page, `${tag}-04-after-reload-c107`);

// Notes: fitted, grows with a note, undo shrinks it; clear of the title block.
const frameIn = () => readJob(JOB).sections.flatMap((s) => s.sheets).find((s) => s.id === "B1").notes;
const f0 = frameIn();
check(`${tag} Notes frame fitted (3 notes, under 2.5 in)`, f0.heightIn < 2.5, f0.heightIn);
check(`${tag} Notes frame inside the drawing area`, f0.xIn + f0.widthIn <= 32.88 + 1e-6 && f0.yIn + f0.heightIn <= 23.72 + 1e-6, f0);
await page.locator('[data-left-panel="notes"] >> visible=true').first().click();
await wait(page, 300);
await page.locator("[data-nl-add] >> visible=true").first().click();
await wait(page, 300);
await page.keyboard.type("Coordinate ceiling access with the GC before rough-in.");
await page.keyboard.press("Escape");
await saved(page);
const f1 = frameIn();
check(`${tag} a fourth note grows the frame`, f1.heightIn > f0.heightIn && f1.notes.length === 4, [f0.heightIn, f1.heightIn]);
const scrolls = await page.evaluate(() => { const l = document.querySelector(".notes-list"); return l ? l.scrollHeight - l.clientHeight : -1; });
check(`${tag} the notes list does not scroll inside the frame`, scrolls <= 1, scrolls);
await shot(page, `${tag}-05-notes-four`);
await page.keyboard.press("Control+z"); await wait(page, 300);
await page.keyboard.press("Control+z"); await wait(page, 300);
await saved(page);
check(`${tag} undo takes the note back and the frame shrinks`, frameIn().notes.length === 3 && Math.abs(frameIn().heightIn - f0.heightIn) < 1e-6, frameIn().heightIn);
console.log("place bar", preview.slice(0, 80));
console.log("errors", errors);
await browser.close();
