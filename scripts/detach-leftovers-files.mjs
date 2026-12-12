// Slice 19 leftover on the dev server with a throwaway jobs root: an attached PDF is its own file in the
// job folder beside the .plt, which names it. Attach one on the Drawing List's panel, see the file land and
// the .plt stay small, reload, take the file away, reload, put it back.
//   PLOT_JOBS_ROOT=<root> vite --port <port>; node scripts/detach-leftovers-files.mjs <base url> <jobs root> <shots dir>
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { PDFDocument, StandardFonts } from "pdf-lib";

const [base, root, outDir] = process.argv.slice(2);
if (!base || !root || !outDir) throw new Error("Usage: node scripts/detach-leftovers-files.mjs <base url> <jobs root> <shots dir>");
mkdirSync(outDir, { recursive: true });
const folder = path.join(root, "Sample School");
const job = path.join(folder, "Sample School.plt");
const pdf = await PDFDocument.create();
const font = await pdf.embedFont(StandardFonts.Helvetica);
for (const words of ["Card reader cut sheet", "Strike cut sheet"]) pdf.addPage([612, 792]).drawText(words, { x: 72, y: 700, size: 18, font });
const picked = path.join(outDir, "Reader cut sheets.pdf");
writeFileSync(picked, await pdf.save());

const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const wait = (ms) => page.waitForTimeout(ms);
const panel = () => page.evaluate(() => document.querySelector("[data-front-attach]")?.closest(".pp-sect")?.textContent?.replace(/\s+/g, " ") ?? "");
const openJob = async () => {
  await page.goto(`${base}/?plot=${encodeURIComponent("Sample School/Sample School.plt")}`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await page.click('[data-sheet-tab="A3"]');
  await wait(800);
};

try {
  await openJob();
  await page.locator("[data-front-attach-file][data-attach-new]").setInputFiles(picked);
  await wait(4000);
  check(/Reader cut sheets\.pdf · 2 pages/.test(await panel()), "the panel lists the PDF and its 2 pages");
  const beside = path.join(folder, "Reader cut sheets.pdf");
  check(existsSync(beside), "the PDF is its own file beside the .plt");
  const text = readFileSync(job, "utf8");
  check(text.includes('"fileName": "Reader cut sheets.pdf"') || text.includes('"fileName":"Reader cut sheets.pdf"'), "the .plt names it");
  check(!text.includes(readFileSync(picked).toString("base64").slice(0, 400)), "the .plt keeps no copy of it");
  await page.screenshot({ path: path.join(outDir, "1440-files-01-attached.png") });
  await openJob();
  check(/It is Reader cut sheets\.pdf in the job folder/.test(await panel()), `after a reload the panel says where it is (${(await panel()).slice(0, 160)})`);
  renameSync(beside, `${beside}.away`);
  await openJob();
  check(/is not in the job folder, so nothing prints for it/.test(await panel()), "with the file gone, the panel says nothing prints for it");
  await page.screenshot({ path: path.join(outDir, "1440-files-02-missing.png") });
  renameSync(`${beside}.away`, beside);
  await openJob();
  check(/2 pages\. It prints at the end of the Issue/.test(await panel()), "put back, it prints again");
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
