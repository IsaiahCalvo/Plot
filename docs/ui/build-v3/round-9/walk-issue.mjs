// Round 9 walk: Duplicate Sheet leaves typed Locations behind (with undo/redo), then
// Issue, read the PDF's words with pdf.js, and render the paper next to the screen.
// PLOT_JOBS_ROOT=<temp> node docs/ui/build-v3/round-9/walk-issue.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { check, open, openJob, pdfWords, readJob, ROOT, saved, shot, wait, zoneTags } from "./lib.mjs";

const JOB = "Round Nine";
const W = Number(process.argv[2] ?? 1440);
const { browser, page, errors } = await open(W, W < 1200 ? 768 : 900);
await openJob(page, JOB);
await page.keyboard.press("Escape");
await wait(page, 1500);

// Duplicate B01 onto floor 2 through the dialog.
await page.locator("[data-forward='[data-duplicate-sheet]'] >> visible=true").first().click();
await page.waitForSelector("[data-duplicate-floor]");
await page.fill("[data-duplicate-floor]", "2");
await shot(page, `issue-01-duplicate-dialog-${W}`);
await page.click("[data-duplicate-confirm]");
await wait(page, 1200);
await saved(page);
const floorTwo = () => readJob(JOB).devices.filter((d) => d.buildingFloor === 2);
const copyOfServer = () => floorTwo().find((d) => d.name === "C-2-05");
check(`${W} `+"duplicate made C-2-01…05", floorTwo().map((d) => d.name).join() === "C-2-01,C-2-02,C-2-03,C-2-04,C-2-05", floorTwo().map((d) => d.name));
check(`${W} `+"the copy of the Server Room camera has no typed Location", copyOfServer() && !copyOfServer().fields?.location, copyOfServer()?.fields);
check(`${W} `+"floor 1 keeps its typed Server Room", readJob(JOB).devices.find((d) => d.name === "C-1-05").fields?.location === "Server Room");
check(`${W} `+"floor 2 counter raised to 5", readJob(JOB).tagCounters?.["series-c@2"] === 5, readJob(JOB).tagCounters);
// The Patching grid shows the copy's room as automatic (the Zone on B02).
await page.locator('[data-left-panel="schedules"] >> visible=true').first().click();
await wait(page, 400);
const patching = page.locator("text=Patching Schedule >> visible=true").first();
if (await patching.count()) await patching.click();
await wait(page, 1500);
const row = await page.evaluate(() => {
  const cells = [...document.querySelectorAll("[role=row], tr")].map((r) => r.textContent.replace(/\s+/g, " ").trim());
  return cells.find((t) => t.includes("C-2-05")) ?? "";
});
check(`${W} `+"the grid reads C-2-05's room from its Zone, not Server Room", row.includes("C-2-05") && !row.includes("Server Room"), row);
await shot(page, `issue-02-patching-after-duplicate-${W}`);
await page.keyboard.press("Escape");
await wait(page, 300);
// Undo and redo straight after.
await page.locator("[data-desk]").first().click({ position: { x: 5, y: 5 }, force: true }).catch(() => {});
await page.keyboard.press("Control+z"); await wait(page, 600); await saved(page);
check(`${W} `+"undo takes the duplicate back", floorTwo().length === 0 && !readJob(JOB).tagCounters?.["series-c@2"], readJob(JOB).tagCounters);
await page.keyboard.press("Control+Shift+z"); await wait(page, 600); await saved(page);
check(`${W} `+"redo puts it back, typed Location still left behind", floorTwo().length === 5 && !copyOfServer()?.fields?.location);

// Issue the set and read the words.
await page.locator('[data-sheet-tab="B1"]').first().click();
await wait(page, 800);
await page.click("#print-set");
await page.waitForSelector("[data-print-confirm]");
await page.click("[data-print-confirm]");
const folder = path.join(ROOT, JOB);
for (let i = 0; i < 60 && !readdirSync(folder).some((f) => f.endsWith(".pdf")); i += 1) await wait(page, 500);
const pdfName = readdirSync(folder).find((f) => f.endsWith(".pdf"));
check(`${W} `+"issued PDF written to the job folder", !!pdfName, pdfName);
const bytes = readFileSync(path.join(folder, pdfName));
const pages = await pdfWords(bytes);
const first = pages[0];
const once = (w) => first.filter((s) => s === w).length;
check(`${W} `+"C-1-01 is in the page's text once", once("C-1-01") === 1, once("C-1-01"));
check(`${W} `+"every tag on B01 reads once", ["C-1-01", "C-1-02", "C-1-03", "C-1-04", "C-1-05"].every((t) => once(t) === 1));
check(`${W} `+"Staff Area reads once", once("Staff Area") === 1, once("Staff Area"));
check(`${W} `+"Conference 110 is not printed over CONFERENCE 110", once("Conference 110") === 0 && once("CONFERENCE 110") === 1);
check(`${W} `+"Storage reads once", once("Storage") === 1);
const screenTags = await zoneTags(page);
await shot(page, `issue-03-desk-b01-${W}`);

// Render the issued page 1 in the browser with pdf.js, cropped on the rooms, for the paper look.
const png = await page.evaluate(async (b64) => {
  const pdfjs = await import("/node_modules/pdfjs-dist/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/node_modules/pdfjs-dist/build/pdf.worker.mjs";
  const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const pdf = await pdfjs.getDocument({ data }).promise;
  const pg = await pdf.getPage(1);
  const scale = 4;
  const view = pg.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = view.width; canvas.height = view.height;
  await pg.render({ canvasContext: canvas.getContext("2d"), viewport: view }).promise;
  // Viewport inches 13…27 by 7…18, plus the 0.28 in frame offset, at 72 pt per inch.
  const k = 72 * scale;
  const crop = document.createElement("canvas");
  crop.width = 14 * k; crop.height = 11 * k;
  crop.getContext("2d").drawImage(canvas, (13 + 0.28) * k, (7 + 0.28) * k, 14 * k, 11 * k, 0, 0, 14 * k, 11 * k);
  const small = document.createElement("canvas");
  small.width = 1400; small.height = 1100;
  small.getContext("2d").drawImage(crop, 0, 0, 1400, 1100);
  return small.toDataURL("image/png").split(",")[1];
}, bytes.toString("base64"));
const { writeFileSync } = await import("node:fs");
writeFileSync(`docs/ui/build-v3/round-9/issue-04-paper-rooms-${W}.png`, Buffer.from(png, "base64"));
console.log("screen zone tags", JSON.stringify(screenTags));
console.log("errors", errors);
await browser.close();
