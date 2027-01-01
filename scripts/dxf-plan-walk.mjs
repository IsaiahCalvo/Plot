// Open a DXF floor plan on the desk (vendor/cadcraft/README.md, "Open a DXF floor plan").
//   node scripts/dxf-plan-walk.mjs [<out dir>]
// Throwaway jobs root (scripts/lib/walk-env.mjs). Places test/fixtures/dxf/room-feet.dxf
// through the empty Viewport's Place floor plan picker, takes the scale it offers, shows it
// Faded and Color, snaps a Line to a wall corner, undoes, reloads, issues the set, then
// tries a broken binary DXF, a DWG named .dxf, an empty file and a paper-space-only DXF, in light
// and dark at 1440 x 900.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startWalkServer } from "./lib/walk-env.mjs";

const out = path.resolve(process.argv[2] ?? "dxf-plan-shots");
mkdirSync(out, { recursive: true });
const FIXTURE = path.resolve("test/fixtures/dxf/room-feet.dxf");
const server = await startWalkServer();
const env = { ...process.env, PLOT_JOBS_ROOT: server.jobsRoot, PLOT_URL: "" };
const cli = (...argv) => JSON.parse(execFileSync(process.execPath, ["bin/plot.mjs", ...argv], { env }).toString());
const failures = [];
const check = (ok, words) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${words}`);
  if (!ok) failures.push(words);
};
// Files a person could really pick by mistake.
const bad = path.join(server.jobsRoot, "bad");
mkdirSync(bad, { recursive: true });
writeFileSync(path.join(bad, "broken-binary.dxf"), Buffer.concat([Buffer.from("AutoCAD Binary DXF\r\n\x1a\0", "latin1"), Buffer.alloc(200, 7)]));
writeFileSync(path.join(bad, "renamed-dwg.dxf"), Buffer.concat([Buffer.from("AC1027", "latin1"), Buffer.alloc(400, 3)]));
writeFileSync(path.join(bad, "empty.dxf"), "");
writeFileSync(path.join(bad, "layout-only.dxf"), ["0", "SECTION", "2", "ENTITIES", "0", "LINE", "8", "0", "67", "1", "10", "0", "20", "0", "11", "50", "21", "0", "0", "ENDSEC", "0", "EOF", ""].join("\n"));

for (const job of ["Dxf Walk", "Dxf Dark"]) cli("job", "new", job, "--name", job);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const errors = [];

async function openJob(job, theme) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript((t) => localStorage.setItem("plot.appearance", t), theme);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(`${job}/${job}.plt`)}`);
  await page.waitForSelector('[data-sheet-tab="B1"]', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-sheet-tab="B1"]')?.click());
  await page.waitForTimeout(1200);
  return page;
}
const toast = (page) => page.evaluate(() => document.querySelector("[data-status-note]")?.textContent?.trim() ?? "");
const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });

async function placeDxf(page, file, name) {
  const picker = page.locator(".viewport-empty [data-underlay-file], [data-underlay-file]").first();
  check((await picker.getAttribute("accept"))?.includes(".dxf"), `the floor plan picker takes .dxf (${name})`);
  await picker.setInputFiles(file);
  const ask = page.locator("[data-place-scale]");
  await ask.waitFor({ timeout: 20000 });
  const words = (await ask.innerText()).replace(/\s+/g, " ");
  await page.locator("[data-place-scale-yes]").hover();
  await page.waitForTimeout(250);
  await shot(page, `${name}-ask-scale`);
  await page.evaluate(() => {
    window.__toasts = [];
    new MutationObserver(() => {
      const words = document.querySelector("[data-status-note]")?.textContent?.trim();
      if (words && window.__toasts.at(-1) !== words) window.__toasts.push(words);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await page.locator("[data-place-scale-yes]").click();
  await page.waitForSelector('canvas[data-underlay="pdf"][data-painted]', { timeout: 30000 });
  await page.waitForTimeout(1500);
  const said = (await page.evaluate(() => window.__toasts)).join(" | ");
  return { words, said };
}

const plt = (job) => JSON.parse(readFileSync(path.join(server.jobsRoot, job, `${job}.plt`), "utf8"));
const planOf = (job) => {
  const doc = plt(job);
  const sheets = (doc.sections ?? []).flatMap((section) => section.sheets ?? []);
  return sheets.find((s) => s.viewport?.underlay)?.viewport ?? null;
};

try {
  // Light: place, look, snap, undo, reload.
  let page = await openJob("Dxf Walk", "light");
  await shot(page, "1-empty-viewport");
  const { words: asked, said } = await placeDxf(page, FIXTURE, "2-light");
  check(/drawn at 1" = 1'-0"/.test(asked), `Plot offers a standard scale and says the DXF's: ${asked.slice(0, 160)}`);
  check(/Plot read room-feet\.dxf in feet/.test(said), `the toast names the file and its units: ${said}`);
  await shot(page, "3-light-placed-faded");
  const vp = planOf("Dxf Walk");
  const scale = vp?.underlay?.pageScales?.[0]?.label;
  check(Boolean(scale), `the Page has a Drawing Scale: ${scale}`);
  check(vp?.underlay?.source?.fileName === "room-feet.dxf" && vp.underlay.source.mimeType === "application/pdf", "the plan is saved as a PDF named for the DXF");

  // Faded and Color, from the floor plan's own panel.
  const color = page.locator('[data-underlay-tone="color"]').first();
  if (!(await color.isVisible().catch(() => false))) await page.locator("[data-rail-more]").first().click().catch(() => {});
  await page.waitForTimeout(400);
  if (await color.isVisible().catch(() => false)) {
    await color.click();
    await page.waitForTimeout(1200);
    await shot(page, "4-light-color");
    let tone = "";
    for (let i = 0; i < 20 && tone !== "color"; i += 1) {
      tone = planOf("Dxf Walk")?.underlay?.display?.tone;
      await page.waitForTimeout(200);
    }
    check(tone === "color", `Color is saved (${tone})`);
    await page.locator('[data-underlay-tone="faded"]').first().click();
    await page.waitForTimeout(800);
  } else check(false, "found the Faded and Color switch");

  // Snap a Line to the room's wall corners (the DXF's own lines).
  const rect = await page.evaluate(() => { const r = document.querySelector('canvas[data-underlay="pdf"]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const corner = (ft, up) => ({ x: rect.x + ((0.5 + ft) / 31) * rect.w, y: rect.y + ((20.5 - up) / 21) * rect.h });
  const glyph = () => page.evaluate(() => { const g = [...document.querySelectorAll(".snap-glyph[data-snap-kind]")].find((n) => n.getBoundingClientRect().width > 0); if (!g) return null; const r = g.getBoundingClientRect(); return { kind: g.getAttribute("data-snap-kind"), x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(250);
  await page.keyboard.type("line");
  await page.waitForTimeout(300);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  const a = corner(0, 0);
  const b = corner(30, 0);
  const points = [];
  for (const [i, p] of [a, b].entries()) {
    await page.mouse.move(p.x + 9, p.y - 7, { steps: 4 });
    await page.mouse.move(p.x + 4, p.y - 3, { steps: 3 });
    await page.waitForTimeout(350);
    const g = await glyph();
    if (i === 1) await shot(page, "5-light-snap-corner");
    points.push(g);
    check(Boolean(g) && Math.hypot(g.x - p.x, g.y - p.y) < 2, `the pointer snaps to wall corner ${i + 1} (${g?.kind} at ${g ? Math.round(g.x) : "-"},${g ? Math.round(g.y) : "-"} vs ${Math.round(p.x)},${Math.round(p.y)})`);
    await page.mouse.click(p.x + 4, p.y - 3);
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(800);
  // The Line ends on the two corners of the 30 ft wall, so it measures the wall.
  const length = await page.evaluate(() => document.body.innerText.match(/Length\s+([^\n]+)/)?.[1] ?? "");
  check(/^30'-0"/.test(length), `the Line from corner to corner measures the 30 ft wall: ${length}`);
  await shot(page, "6-light-line-drawn");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1000);
  const shapesNow = () => JSON.stringify(plt("Dxf Walk")).match(/"kind":"(line|polyline)"/g)?.length ?? 0;
  const drawn = shapesNow();
  check(drawn > 0, `the Line is saved (${drawn})`);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(1500);
  check(shapesNow() < drawn, "Ctrl+Z takes the Line off");
  await page.keyboard.press("Control+Shift+z");
  await page.waitForTimeout(1500);

  // Reload: the plan comes back from the .plt.
  await page.reload();
  await page.waitForSelector('[data-sheet-tab="B1"]', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-sheet-tab="B1"]')?.click());
  await page.waitForSelector('canvas[data-underlay="pdf"][data-painted]', { timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot(page, "7-light-reloaded");
  check(true, "the DXF plan draws again after a reload");
  await page.context().close();

  // Issue the set: the plan prints as vector lines on the Page.
  const pdf = path.join(out, "issued.pdf");
  cli("job", "issue", "Dxf Walk", "--out", pdf);
  const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [pdf]).toString())?.[1] ?? 1);
  execFileSync("pdftoppm", ["-r", "60", "-f", String(pages), "-l", String(pages), "-png", pdf, path.join(out, "8-issued-b01")]);
  check(true, `issued ${pdf}`);

  // Dark: place, then try to break it.
  page = await openJob("Dxf Dark", "dark");
  await shot(page, "9-dark-empty");
  await placeDxf(page, FIXTURE, "10-dark");
  await shot(page, "11-dark-placed");
  for (const name of ["broken-binary.dxf", "renamed-dwg.dxf", "empty.dxf", "layout-only.dxf"]) {
    await page.locator("[data-underlay-file]").first().setInputFiles(path.join(bad, name));
    await page.waitForTimeout(1500);
    const words = await toast(page);
    check(words.length > 0 && !/room-feet/.test(words), `${name}: ${words}`);
    await shot(page, `12-dark-${name.replace(/\W+/g, "-")}`);
    check(planOf("Dxf Dark")?.underlay?.source?.fileName === "room-feet.dxf", `${name} leaves the plan as it was`);
  }
  await page.context().close();
  check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
} finally {
  await browser.close();
  await server.stop();
}
console.log(`shots in ${out}`);
if (failures.length) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
