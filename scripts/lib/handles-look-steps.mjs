// The steps of scripts/handles-look.mjs. Each check says what Isaiah would see.
import { readJob, sheetOf, toScreen, waitForJob } from "./match-lines-kit.mjs";

const rectOf = (job) => sheetOf(job, "B1").shapes.find((s) => s.id === RECT);
let RECT = "";
const near = (a, b, d) => Math.abs(a - b) <= d;
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** Press, travel in steps (along an arc when `about` is given), let go. Keys are held with keyboard.down. */
async function drag(page, from, to, opts = {}) {
  for (const key of opts.keys ?? []) await page.keyboard.down(key);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 12;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    if (opts.about) {
      const a0 = Math.atan2(from.y - opts.about.y, from.x - opts.about.x);
      const r = Math.hypot(from.x - opts.about.x, from.y - opts.about.y);
      const a = a0 + (opts.turn * Math.PI / 180) * t;
      await page.mouse.move(opts.about.x + r * Math.cos(a), opts.about.y + r * Math.sin(a));
    } else {
      await page.mouse.move(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    }
  }
  if (opts.beforeUp) await opts.beforeUp();
  await page.mouse.up();
  for (const key of opts.keys ?? []) await page.keyboard.up(key);
  await page.waitForTimeout(400);
}

const handle = (page, id, owner) => page.locator(`[data-handle="${id}"]${owner}:not(.kit-pad)`).first().boundingBox();

export async function run({ page, shot, check, wait, file, phone }) {
  RECT = sheetOf(readJob(file), "B1").shapes.find((s) => s.geom.kind === "rectangle").id;
  const own = `[data-handle-shape="${RECT}"]`;
  // Zoom in on the rectangle until an inch is about 45 screen px (30 on a phone).
  const mid = await toScreen(page, 6.5, 4.5);
  for (let i = 0; i < 30; i += 1) {
    const a = await toScreen(page, 6.5, 4.5);
    const b = await toScreen(page, 7.5, 4.5);
    if (b.x - a.x >= (phone ? 30 : 45)) break;
    await page.mouse.move(a.x, a.y);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -120);
    await page.keyboard.up("Control");
    await wait(120);
  }
  void mid;
  // Bring the box clear of the top chrome, so its rotate handle is in reach.
  for (let i = 0; i < 10; i += 1) {
    const top = await toScreen(page, 6.5, 3);
    if (top.y >= (phone ? 200 : 160)) break;
    await page.mouse.move(top.x, Math.max(top.y, 300));
    await page.mouse.wheel(0, -100);
    await wait(150);
  }
  // Sheet mode picks only the view; a double-click on bare plan opens Viewport mode, where the Shapes are.
  const bare = await toScreen(page, 12, 9);
  await page.mouse.dblclick(bare.x, bare.y);
  await wait(600);
  const pick = async () => {
    const edge = await toScreen(page, 6.5, 6);
    await page.mouse.click(edge.x, edge.y);
    await wait(350);
  };
  await pick();
  const counts = await page.evaluate((o) => ({
    dots: document.querySelectorAll(`.kit-dot${o}`).length,
    pills: document.querySelectorAll(`.kit-pill${o}`).length,
    rotate: document.querySelectorAll(`.handle-rotate${o}`).length,
    pin: document.querySelectorAll(`.handle-pin${o}`).length,
    pad: Math.round(document.querySelector(`.kit-pad[data-handle="tl"]${o}`)?.getBoundingClientRect().width ?? 0),
  }), own);
  check(counts.dots === 4 && counts.pills === 4 && counts.rotate === 1 && counts.pin === 1, `picked, Survey's set shows: 4 round corners, 4 edge pills, the rotate handle and the pin (${JSON.stringify(counts)})`);
  check(phone ? counts.pad >= 40 : near(counts.pad, 32, 2), `the invisible pad under a corner is ${phone ? "a finger's 44" : "a mouse's 32"} px (${counts.pad})`);
  const r0 = await toScreen(page, 4, 3);
  const r1 = await toScreen(page, 9, 6);
  const around = { x: r0.x - 70, y: r0.y - 90, width: r1.x - r0.x + 140, height: r1.y - r0.y + 160 };
  await shot("picked", around);

  // An edge pill: the far side holds still.
  const inch = (await toScreen(page, 7, 4)).x - (await toScreen(page, 6, 4)).x;
  let mr = center(await handle(page, "mr", own));
  await drag(page, mr, { x: mr.x + inch, y: mr.y });
  let job = await waitForJob(file, (j) => near(rectOf(j).geom.b.xIn, 10, 0.06));
  let g = rectOf(job).geom;
  check(near(g.a.xIn, 4, 0.02) && near(g.b.xIn, 10, 0.06), `dragging the right pill an inch out moves only the right side (${g.a.xIn.toFixed(2)} to ${g.b.xIn.toFixed(2)})`);
  await page.keyboard.press("Control+z");
  job = await waitForJob(file, (j) => near(rectOf(j).geom.b.xIn, 9, 0.02));
  check(near(rectOf(job).geom.b.xIn, 9, 0.02), "Undo puts the side back");

  // Ctrl: from the center (draw.io).
  await pick();
  mr = center(await handle(page, "mr", own));
  await drag(page, mr, { x: mr.x + inch, y: mr.y }, { keys: ["Control"] });
  job = await waitForJob(file, (j) => near(rectOf(j).geom.a.xIn, 3, 0.06));
  g = rectOf(job).geom;
  check(near(g.a.xIn, 3, 0.06) && near(g.b.xIn, 10, 0.06), `Ctrl and the right pill grows both sides about the center (${g.a.xIn.toFixed(2)} to ${g.b.xIn.toFixed(2)})`);
  await shot("ctrl-from-center", { ...around, x: around.x - inch, width: around.width + inch * 2 });
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => near(rectOf(j).geom.a.xIn, 4, 0.02));

  // Shift on a corner keeps the 5 by 3 shape.
  await pick();
  const br = center(await handle(page, "br", own));
  await drag(page, br, { x: br.x + inch * 2, y: br.y + inch * 0.2 }, { keys: ["Shift"] });
  job = await waitForJob(file, (j) => rectOf(j).geom.b.xIn > 10);
  g = rectOf(job).geom;
  const ratio = (g.b.xIn - g.a.xIn) / (g.b.yIn - g.a.yIn);
  check(near(ratio, 5 / 3, 0.08), `Shift on a corner keeps the proportions (${ratio.toFixed(3)} against 1.667)`);
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => near(rectOf(j).geom.b.xIn, 9, 0.02));

  await (await import("./handles-look-pin.mjs")).run({ page, shot, check, wait, file, phone, own, pick, drag, handle, inch, around, rectOf: (j) => rectOf(j) });
}
