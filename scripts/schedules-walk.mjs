// The schedules walk: open the Access, Cable and AV schedules of the
// schedules job the way Isaiah would, check the closet, panel, length and
// route cells, type into the cells that take typing (and the ones that do
// not), undo, refresh and reopen, put a schedule on Sheets, and look at a
// phone. Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder
// (never a real jobs folder); it writes the job itself:
//   node scripts/schedules-walk.mjs http://127.0.0.1:5931 <out dir>
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { gridRows, openSchedule, resetSchedulesJob, sideScroll, typeInto, waitForJob } from "./lib/schedules-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/schedules-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];
const doorField = (job) => job.devices.find((device) => device.name === "CR-1-01")?.fields?.door ?? "";

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  const file = await resetSchedulesJob(baseUrl);
  await openJob(page, baseUrl);
  try {
    await run(ctx, page, file);
  } catch (error) {
    ctx.report("threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page, file) => {
  await openSchedule(page, "access");
  await page.click("[data-schedule-wide]");
  await page.waitForTimeout(300);
  let rows = await gridRows(page);
  const door = rows.find((row) => row["Point Name"] === "D-1-01") ?? {};
  ctx.report("access-closet-and-panel", door["Termination Location"] === "MDF (1-10)" && door["Termination Enclosure"] === "ACP-1-01", { where: door["Termination Location"], panel: door["Termination Enclosure"] });
  ctx.report("access-board-landing", /^CR\(L1\)-Reader \d/.test(door["Access Control Board Terminations"] ?? ""), { got: door["Access Control Board Terminations"] });
  await ctx.shot(page, "access");
  // A white cell: the door's name goes back to the door, saved, one undo step.
  await typeInto(page, "Point Name", "Point Name", "D-1-01", "Main Entry");
  rows = await gridRows(page);
  let job = await waitForJob(file, (j) => doorField(j) === "Main Entry");
  ctx.report("type-point-name", rows.some((row) => row["Point Name"] === "Main Entry") && doorField(job) === "Main Entry", { saved: doorField(job) });
  await ctx.shot(page, "access-typed");
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(500);
  rows = await gridRows(page);
  job = await waitForJob(file, (j) => doorField(j) === "");
  ctx.report("undo-point-name", rows.some((row) => row["Point Name"] === "D-1-01") && doorField(job) === "", { saved: doorField(job) });
  // A gray cell follows the plan: typing there changes nothing.
  const before = rows.find((row) => row["Point Name"] === "D-1-01")?.["Device List"];
  await typeInto(page, "Device List", "Point Name", "D-1-01", "XYZ");
  rows = await gridRows(page);
  ctx.report("gray-cell-holds", rows.find((row) => row["Point Name"] === "D-1-01")?.["Device List"] === before, { got: before });
  // A bad Typical is refused with a message, and the cell goes back.
  await typeInto(page, "Typical Wiring Detail", "Point Name", "D-1-01", "Q99");
  rows = await gridRows(page);
  const status = await page.locator(".status, [data-status], [role='status']").first().textContent().catch(() => "");
  ctx.report("bad-typical-refused", /^A1/.test(rows.find((row) => row["Point Name"] === "D-1-01")?.["Typical Wiring Detail"] ?? ""), { status });
  // Cable schedule: length and route off the drawn home run; a plain cable's tag takes typing.
  await openSchedule(page, "cable");
  rows = await gridRows(page);
  const reader = rows.find((row) => row["Cable Tag"] === "CR-D-01-01") ?? {};
  ctx.report("cable-length-route", /^\d+ ft$/.test(reader.Length ?? "") && reader.Pathway === "Home run to MDF" && /^ACP-1-01, board [A-Z]$/.test(reader.To ?? ""), { length: reader.Length, pathway: reader.Pathway, to: reader.To });
  await typeInto(page, "Cable Tag", "Cable Tag", "C-01-01", "CAM-LOBBY");
  rows = await gridRows(page);
  ctx.report("type-cable-tag", rows.some((row) => row["Cable Tag"] === "CAM-LOBBY"));
  await typeInto(page, "Cable Tag", "Cable Tag", "REX-D-01-01", "X");
  rows = await gridRows(page);
  ctx.report("composite-tag-holds", rows.some((row) => row["Cable Tag"] === "REX-D-01-01"));
  await ctx.shot(page, "cable");
  // Refresh and reopen: the typed tag is in the job.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']").catch(() => openJob(page, baseUrl));
  await openSchedule(page, "cable");
  rows = await gridRows(page);
  ctx.report("refresh-keeps-tag", rows.some((row) => row["Cable Tag"] === "CAM-LOBBY"));
  // AV: an IP typed here is the Patching Schedule's IP.
  await openSchedule(page, "av");
  await typeInto(page, "IP Address", "Device Name", "IC-1-02", "10.0.0.40");
  job = await waitForJob(file, (j) => j.devices.find((d) => d.name === "IC-1-02")?.patch?.ip === "10.0.0.40");
  ctx.report("type-av-ip", job.devices.find((d) => d.name === "IC-1-02")?.patch?.ip === "10.0.0.40");
  await ctx.shot(page, "av");
  await page.click("[data-put-schedule-sheets]");
  await page.waitForTimeout(800);
  await ctx.shot(page, "av-sheet");
  // The button opens the schedule's own Sheet, K01, and says so.
  ctx.report("go-to-sheets", ((await page.textContent("body")) ?? "").includes("Sheet K01"));
});

await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await openSchedule(page, "access");
  ctx.report("phone-no-side-scroll", !(await sideScroll(page)));
  await ctx.shot(page, "access");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
