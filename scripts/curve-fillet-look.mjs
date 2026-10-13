// The curve fillet look (docs/ui/curve-fillet/): Fillet on a Line and a Circle, on
// two Arcs, the whole-Polyline option, the Quadrant, Tangent and deferred tangent
// snaps, Circle tangent to 2 (TTR) and to 3 (TTT), and the Snap menu's switches,
// all used by hand on B01's plan of the built site (npm run site:build first), at
// 1440 x 900 and the menus again at 390 wide. Each step logs what the saved job
// kept, so a picture is never the only proof.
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
const run = await sweepBrowser({ url: server.url });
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
      const area = { x: Math.max(0, c.x - 470), y: Math.max(0, c.y - 340), width: 560, height: 360 };
      await page.screenshot({ path: `${outDir}/${name}.png`, ...(clip ? { clip: area } : {}) });
    };
    if (step.shotBeforeSave) await shot(step.name);
    const after = await shapesNow(page);
    const diff = shapeDiff(before, after);
    const ok = step.expect(diff, before, facts);
    if (!ok) failed += 1;
    log({ step: step.name, ok, made: diff.made.map((s) => s.kind), changed: diff.changed.map((s) => s.kind), gone: diff.gone.length, ...facts });
    if (!step.shotBeforeSave) await shot(step.name);
    if (step.full) await shot(`${step.name}-full`, false);
  }
} finally {
  await run.close();
  await server.close();
}
log({ done: true, failed });
process.exitCode = failed ? 1 : 0;
