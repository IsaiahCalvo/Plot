// The sheet's Note: box, as Isaiah sees it: its look against the issued PDF, picking it,
// moving it by its body, resizing it from every edge and corner, undo, and the
// spot it takes on its own in blank paper.
//   node scripts/notes-box-look.mjs <base url> <jobs root> <shots dir> [tag] [width height]
// <jobs root> is a throwaway folder the dev server also serves (PLOT_JOBS_ROOT).
// [tag] names the pictures ("before" or "after"). The job is built with the plot command line.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, jobsRoot, outDir, tag = "after", w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !jobsRoot || !outDir) throw new Error("Usage: node scripts/notes-box-look.mjs <base url> <jobs root> <shots dir> [tag] [width height]");
mkdirSync(outDir, { recursive: true });
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const plot = (...args) => execFileSync(process.execPath, [path.join(repo, "bin/plot.mjs"), ...args, "--root", jobsRoot], { encoding: "utf8" });
const PLAN = path.join(repo, "scripts/demo/demo-floor-plan.pdf");
const JOB = `Notes${tag}${w}`;

let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

if (existsSync(path.join(jobsRoot, JOB))) rmSync(path.join(jobsRoot, JOB), { recursive: true });
plot("job", "new", JOB, "--name", "Notes Look");
plot("sheet", "plan", JOB, "B01", "--file", PLAN);
plot("job", "issue", JOB, "--out", `${JOB}.pdf`);

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
// Plot is a desktop app: the job opens at 1440 wide, and a phone width only has to not break.
const phone = Number(w) < 600;
const page = await (await browser.newContext({ viewport: phone ? { width: 1440, height: 900 } : { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name, clip) => page.screenshot({ path: path.join(outDir, `${tag}-${w}-${String((n += 1)).padStart(2, "0")}-${name}.png`), ...(clip ? { clip } : {}) });
const wait = (ms) => page.waitForTimeout(ms);
const frameBox = () => page.locator("[data-notes-frame]").boundingBox();
const around = (box, pad = 60) => ({ x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: Math.min(box.width + pad * 2, Number(w)), height: Math.min(box.height + pad * 2, Number(h)) });
const drag = async (from, to) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
  await page.mouse.up();
  await wait(300);
};

try {
  await page.goto(`${base}/?plot=${JOB}/${encodeURIComponent("Notes Look.plt")}`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.locator("[data-sheet-tab]", { hasText: "B01" }).first().click();
  await page.waitForSelector("[data-notes-frame]", { timeout: 60000 });
  await wait(1500);
  if (phone) {
    await page.setViewportSize({ width: Number(w), height: Number(h) });
    await wait(1200);
    await shot("phone");
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(sideways <= 0, `${w} wide: no sideways page scroll`);
    check(Boolean(await frameBox()), `${w} wide: the Note: box is still on the sheet`);
    throw new Error("stop");
  }
  await shot("sheet");
  const box = await frameBox();
  check(Boolean(box), "the Note: box is on the sheet");
  // Zoom in on the box so its type can be read.
  await page.locator("[data-notes-frame]").scrollIntoViewIfNeeded();
  await shot("box", around(box));
  const look = await page.evaluate(() => {
    const frame = document.querySelector("[data-notes-frame]");
    const text = frame.querySelector(".notes-text, [data-note-text]");
    const s = getComputedStyle(frame);
    const t = getComputedStyle(text);
    return { border: s.borderTopWidth, borderStyle: s.borderTopStyle, fill: s.backgroundColor, font: t.fontFamily, color: t.color, weight: getComputedStyle(frame.querySelector(".notes-heading")).fontWeight };
  });
  console.log("look", JSON.stringify(look));
  if (tag !== "before") {
    check(look.borderStyle === "none" || look.border === "0px", "no border round the notes");
    check(/arial|helvetica/i.test(look.font), "notes set in the sheet's Arial face");
    check(look.color === "rgb(0, 0, 0)", "notes print black");
    check(Number(look.weight) < 600, "Note: is regular, as Schneider sets it");
  }
  if (process.env.NOTES_LOOK_STOP) throw new Error("stop");
  const steps = await import("./lib/notes-box-steps.mjs");
  await steps.run({ page, shot, check, wait, frameBox, around, drag, tag, w });
  // A plan slid right and up against the notes: notes nobody moved go to a blank left corner.
  const CORNER = `${JOB}c`;
  if (existsSync(path.join(jobsRoot, CORNER))) rmSync(path.join(jobsRoot, CORNER), { recursive: true });
  plot("job", "new", CORNER, "--name", "Notes Corner");
  plot("sheet", "plan", CORNER, "B01", "--file", PLAN);
  plot("act", CORNER, "--action", JSON.stringify({ type: "nudgeUnderlay", sheetId: "B1", xIn: 9.4, yIn: 0.2 }));
  await steps.runCorner({ page, shot, check, wait, frameBox, base, job: CORNER });
} catch (error) {
  if (String(error?.message) !== "stop") {
    console.log("FAIL", error?.message ?? error);
    failures += 1;
  }
} finally {
  await shot("end");
  await browser.close();
}
check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(" | ")})`);
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
