// The curve fillet look (docs/ui/curve-fillet/): Fillet on a Line and a Circle, on
// two Arcs, the whole-Polyline option, the Quadrant, Tangent and deferred tangent
// snaps, Circle tangent to 2 (TTR) and to 3 (TTT), and the Snap menu's switches,
// all used by hand on a blank Sheet of the built site (npm run site:build first),
// at 1440 x 900 (LOOK_SIZE=1366x768 for another window) and the Snap menu again
// at 390 x 844. Each step logs what the saved job kept, so a picture is never
// the only proof.
//   node scripts/curve-fillet-look.mjs docs/ui/curve-fillet
import path from "node:path";
import { sweepBrowser } from "./lib/control-sweep-browser.mjs";
import { serveStatic } from "./lib/control-sweep-serve.mjs";
import { enterPlan } from "./lib/control-sweep-draw.mjs";
import { clickShape, promptText, shapeDiff, shapesNow, typeCommand } from "./lib/control-sweep-r5-kit.mjs";
import { wait } from "./lib/control-sweep-r4-kit.mjs";
import { STEPS } from "./lib/curve-fillet-steps.mjs";

const outDir = process.argv[2] ?? "docs/ui/curve-fillet";
const server = await serveStatic(path.resolve("dist-site"));
// LOOK_SIZE=1366x768 picks the window; the crops are taken at twice the pixels so a small round reads.
const [vw, vh] = (process.env.LOOK_SIZE ?? "1440x900").split("x").map(Number);
const run = await sweepBrowser({ url: server.url, viewport: { width: vw, height: vh }, deviceScaleFactor: 2 });
const log = (row) => console.log(JSON.stringify(row));
let failed = 0;

try {
  for (const step of STEPS.filter((s) => !process.env.LOOK_ONLY || process.env.LOOK_ONLY.split(",").includes(s.name))) {
    await run.boundary();
    const page = await run.load();
    page.on("pageerror", (e) => log({ step: step.name, pageError: e.message }));
    // A blank Sheet: no floor plan to snap to, no Drawing Scale (a typed length is paper inches).
    await page.evaluate(() => document.querySelector("[data-add-sheet]")?.click());
    await wait(page, 400);
    const submit = page.locator("[data-add-sheet-card] button[type='submit']:visible");
    if (await submit.count()) await submit.first().click();
    await page.locator("[data-viewport]").first().waitFor({ state: "visible", timeout: 20000 });
    await wait(page, 900);
    const c = await enterPlan(page);
    const kit = { c, wait: (ms) => wait(page, ms), typeCommand: (t) => typeCommand(page, t), clickShape: (id, a) => clickShape(page, id, a), prompt: () => promptText(page) };
    const ids = await step.draw(page, kit);
    const before = await shapesNow(page);
    if (process.env.LOOK_DEBUG) log({ drawn: before.map((s) => ({ kind: s.kind, geom: s.geom })), ppi: kit.p?.ppi });
    const facts = (await step.act(page, kit, ids, before)) ?? {};
    const shot = async (name, clip = true) => {
      const x = Math.max(0, c.x - 420);
      const y = Math.max(0, c.y - 300);
      const area = { x, y, width: Math.min(460, vw - x), height: Math.min(300, vh - y) };
      await page.screenshot({ path: `${outDir}/${name}.png`, ...(clip ? { clip: area } : {}) });
    };
    if (step.shotBeforeSave && !step.ownShots) await shot(step.name);
    const after = await shapesNow(page);
    const diff = shapeDiff(before, after);
    const ok = step.expect(diff, before, facts);
    if (!ok) failed += 1;
    log({ step: step.name, ok, made: diff.made.map((s) => s.kind), changed: diff.changed.map((s) => s.kind), gone: diff.gone.length, ...facts });
    if (!step.shotBeforeSave && !step.ownShots) await shot(step.name);
    if (step.full && !step.ownShots) await shot(`${step.name}-full`, false);
  }
} finally {
  await run.close();
  await server.close();
}
log({ done: true, failed });
process.exitCode = failed ? 1 : 0;
