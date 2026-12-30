// The plan inside its Viewport, and the marks that lie over it.
import sharp from "sharp";
import { share, sleep } from "./kit.mjs";

const box = (page, at) => page.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, at);
/** The Devices: the sample has one near each edge of its plan, and a fit takes them in with the walls, as AutoCAD's extents do. The sheet the plan came on has blank margins a fit rightly leaves out. */
const drawn = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll(".viewport-world .device-mark")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
  const x = Math.min(...all.map((r) => r.left)), y = Math.min(...all.map((r) => r.top));
  return { x, y, w: Math.max(...all.map((r) => r.right)) - x, h: Math.max(...all.map((r) => r.bottom)) - y };
});
const near = (a, b, by = 1.5) => Boolean(a && b) && ["x", "y", "w", "h"].every((k) => Math.abs(a[k] - b[k]) <= by);
const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
const FRAME = ".viewport-hit", PLAN = "canvas.underlay-graphic", PAPER = ".paper";

export async function plan(bench, check) {
  const w = await bench.window();
  const { page } = w;
  const go = async () => {
    await w.open();
    await page.locator('.sheet-tab:has-text("B01")').click();
    await sleep(1200);
  };
  const enter = async () => { const f = await box(page, FRAME); await page.mouse.dblclick(...mid(f)); await sleep(500); return f; };
  const inside = () => page.evaluate(() => Boolean(document.querySelector(".viewport-hit.is-live")));
  const wheel = async (by, times) => { await page.keyboard.down("Control"); for (let i = 0; i < times; i += 1) { await page.mouse.wheel(0, by); await sleep(40); } await page.keyboard.up("Control"); };
  await go();

  await check("Plan", "Zoom in a Viewport moves the plan, not the page", async () => {
    const frame = await enter(), paper = await box(page, PAPER), before = await box(page, PLAN);
    if (!(await inside())) return { score: 0, note: "a double-click did not go in" };
    await page.mouse.move(...mid(frame));
    await wheel(-120, 4);
    await sleep(500);
    const after = await box(page, PLAN);
    return share(2, [!(after.w > before.w * 1.1) && "the plan did not grow", !near(paper, await box(page, PAPER)) && "the page moved"].filter(Boolean));
  });
  await check("Plan", "Zooming far out does not snap back", async () => {
    await page.mouse.move(...mid(await box(page, FRAME)));
    await wheel(120, 14);
    await sleep(250);
    const at = await box(page, PLAN);
    await sleep(1500);
    const later = await box(page, PLAN), frame = await box(page, FRAME);
    return share(2, [!near(at, later) && "it moved by itself", !(at.w < frame.w * 0.8) && `it stopped at ${Math.round(at.w)} of ${Math.round(frame.w)}`].filter(Boolean));
  });
  await check("Plan", "Ctrl+0 in a Viewport fits and centers the plan", async () => {
    const wrong = [];
    for (const from of ["out", "in"]) {
      const frame = await box(page, FRAME);
      await page.mouse.move(frame.x + frame.w * 0.3, frame.y + frame.h * 0.3);
      await wheel(from === "out" ? 120 : -120, 6);
      await sleep(200);
      await page.keyboard.press("Control+0");
      await sleep(900);
      const got = await drawn(page), [px, py] = mid(got), [fx, fy] = mid(frame);
      const fill = Math.max(got.w / frame.w, got.h / frame.h);
      if (Math.hypot(px - fx, py - fy) > 4) wrong.push(`from zoomed ${from}: ${Math.round(px - fx)}, ${Math.round(py - fy)} off center`);
      if (fill > 1.01 || fill < 0.85) wrong.push(`from zoomed ${from}: fills ${Math.round(fill * 100)}%`);
    }
    return share(4, wrong);
  });
  await check("Plan", "Escape leaves the Viewport and the plan stays put", async () => {
    const before = await box(page, PLAN);
    await page.keyboard.press("Escape");
    await sleep(600);
    return share(2, [(await inside()) && "still in", !near(before, await box(page, PLAN)) && "the plan moved"].filter(Boolean));
  });
  await check("Plan", "Ctrl+0 on the page shows the whole page, centered", async () => {
    await page.mouse.move(600, 500);
    await wheel(-120, 6);
    await page.keyboard.press("Control+0");
    await sleep(900);
    const paper = await box(page, PAPER), desk = await box(page, "[data-desk]");
    const [px] = mid(paper), [dx] = mid(desk);
    return share(2, [(paper.x < desk.x - 1 || paper.x + paper.w > desk.x + desk.w + 1) && "it is cut", Math.abs(px - dx) > 12 && `${Math.round(px - dx)} off center`].filter(Boolean));
  });
  await check("Plan", "The highlighter leaves the lines under it dark", async () => {
    await go();
    const f = await box(page, FRAME);
    // The darkest spot on the row it will cross, before and after.
    const y = f.y + f.h * 0.72, x0 = f.x + f.w * 0.12, x1 = f.x + f.w * 0.5;
    const clip = { x: Math.round(x0 + 20), y: Math.round(y - 2), width: Math.round(x1 - x0 - 40), height: 4 };
    const read = async () => page.evaluate(async (src) => {
      const img = new Image(); img.src = src; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const px = []; for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
      return px;
    }, `data:image/png;base64,${(await page.screenshot({ clip })).toString("base64")}`);
    const before = await read();
    await page.keyboard.press("Shift+H");
    await sleep(200);
    if (!(await page.evaluate(() => document.querySelector("[data-desk-tool=highlighter][aria-pressed=true],[data-desk-tool=highlight][aria-pressed=true]")))) {
      await page.getByRole("button", { name: "Draw tools" }).click();
      await sleep(200);
      await page.locator("[role=menuitem],[role=menuitemradio],button", { hasText: /^Highlighter/ }).last().click();
    }
    await page.mouse.move(x0, y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) await page.mouse.move(x0 + ((x1 - x0) * i) / 12, y);
    await page.mouse.up();
    await page.mouse.move(20, 890);
    await sleep(700);
    const after = await read();
    const tinted = after.filter((c, i) => c.some((v, k) => Math.abs(v - before[i][k]) > 12)).length / after.length;
    const lifted = after.filter((c, i) => c.some((v, k) => v > before[i][k] + 12)).length;
    return share(2, [tinted < 0.5 && `only ${Math.round(tinted * 100)}% took the ink`, lifted > after.length * 0.01 && `${lifted} dots went lighter`].filter(Boolean));
  });
  // The architect's next issue comes the way up the first one did, not the way he turned it.
  await check("Plan", "The next issue of a rotated plan comes in rotated the same, under the same Devices", async () => {
    await go();
    const plan = async () => (await w.job()).sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === "B1").viewport.underlay;
    const file = await plan();
    await page.mouse.click(900, 300, { button: "right" }); await sleep(400);
    await page.locator("[role=menuitem]:visible").filter({ hasText: /^Plan$/ }).last().hover(); await sleep(500);
    await page.locator("[role=menuitem]:visible").filter({ hasText: "Rotate plan 90° right" }).last().click(); await sleep(2000);
    const turned = await plan(), stood = await drawn(page);
    await page.locator("input[data-underlay-file]").first().setInputFiles({ name: "Issue 2.pdf", mimeType: "application/pdf", buffer: Buffer.from(file.source.bytesBase64, "base64") });
    for (let i = 0; i < 80 && (await plan()).source.fileName !== "Issue 2.pdf"; i += 1) await sleep(100);
    await sleep(800);
    const now = await plan();
    const same = (a, b) => ["xIn", "yIn", "widthIn", "heightIn"].every((k) => Math.abs(a[k] - b[k]) < 0.01);
    return share(3, [now.source.fileName !== "Issue 2.pdf" && "the new issue did not go in", !same(now.placement, turned.placement) && "it lies another way than the plan it replaced", !near(stood, await drawn(page)) && "the Devices moved"].filter(Boolean));
  });
  // A picture has no way up written in it: turned half way round, the next picture has to follow the one it replaces.
  await check("Plan", "The next picture of a plan turned half way round comes in the same way up", async () => {
    await go();
    const plan = async () => (await w.job()).sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === "B1").viewport.underlay;
    // Red across the top, white below: its top-left dot says which way up it lies.
    const issue = (blue) => sharp({ create: { width: 900, height: 600, channels: 3, background: "#ffffff" } })
      .composite([{ input: { create: { width: 900, height: 150, channels: 3, background: { r: 200, g: 20, b: blue } } }, top: 0, left: 0 }]).png().toBuffer();
    const put = async (name, blue) => {
      await page.locator("input[data-underlay-file]").first().setInputFiles({ name, mimeType: "image/png", buffer: await issue(blue) });
      for (let i = 0; i < 50 && (await plan()).source.fileName !== name; i += 1) { await sleep(100); const fit = page.getByRole("button", { name: "Fit and calibrate" }); if (await fit.isVisible()) await fit.click(); }
      await sleep(600);
    };
    const redOnTop = async () => { const { data } = await sharp(Buffer.from((await plan()).source.bytesBase64, "base64")).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return data[1] < 100; };
    await put("Issue 1.png", 20);
    const first = await redOnTop();
    for (let i = 0; i < 2; i += 1) {
      await page.mouse.click(900, 300, { button: "right" }); await sleep(400);
      await page.locator("[role=menuitem]:visible").filter({ hasText: /^Plan$/ }).last().hover(); await sleep(500);
      await page.locator("[role=menuitem]:visible").filter({ hasText: "Rotate plan 90° right" }).last().click(); await sleep(1800);
    }
    const turned = await redOnTop();
    await put("Issue 2.png", 60);
    const now = await plan();
    return share(4, [!first && "the first picture came in upside down", turned && "two quarter turns left it as it was", now.source.fileName !== "Issue 2.png" && "the new picture did not go in", (await redOnTop()) && "it lies the other way up than the one it replaced"].filter(Boolean));
  });
  // Each frame of a zoom into a picked Block: its frame hugs it, the rotate handle hangs by the frame, and the bar stays near.
  await check("Plan", "Zooming in on a picked Block keeps its frame, handle and bar on it", async () => {
    await go();
    const at = await page.evaluate(() => {
      const r = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].map((e) => e.getBoundingClientRect()).find((b) => b.width && b.x > 300 && b.right < 1000 && b.y > 250 && b.bottom < 700);
      return r && [r.x + r.width / 2, r.y + r.height / 2];
    });
    if (!at) return { score: 0, note: "no Block to pick" };
    await page.mouse.click(...at);
    await sleep(400);
    await page.evaluate(() => {
      const seen = (globalThis.evalZoom = { all: 0, off: new Map() });
      const wrong = (what, by) => seen.off.set(what, Math.max(seen.off.get(what) ?? 0, Math.round(by)));
      const look = () => {
        const [mark, frame, knob, strip] = [".device-mark.is-selected", ".kit-frame", ".handle-rotate", "[data-selection-bar]"].map((sel) => document.querySelector(sel)?.getBoundingClientRect());
        if (mark && frame && knob && strip) {
          seen.all += 1;
          const pad = (frame.width - mark.width) / 2, arm = Math.min(Math.abs(knob.top - frame.bottom), Math.abs(frame.top - knob.bottom));
          if (pad > 40) wrong("frame off the Block", pad);
          if (arm > 60) wrong("rotate handle off the frame", arm);
          const gap = Math.max(frame.top - strip.bottom, strip.top - frame.bottom, frame.left - strip.right, strip.left - frame.right);
          if (gap > 90) wrong("bar off the frame", gap);
        }
        globalThis.evalZoomFrame = requestAnimationFrame(look);
      };
      look();
    });
    await page.mouse.move(...at);
    await wheel(-240, 1);
    for (let i = 0; i < 6; i += 1) { await sleep(280); await wheel(-240, 1); }
    await sleep(700);
    const { all, off } = await page.evaluate(() => { cancelAnimationFrame(globalThis.evalZoomFrame); return { all: globalThis.evalZoom.all, off: [...globalThis.evalZoom.off] }; });
    if (!all) return { score: 0, note: "nothing to measure" };
    return share(3, off.map(([what, by]) => `${what} by ${by} px`));
  });
  await check("Plan", "A picked Block that fills the view still has its bar, near the top", async () => {
    for (let i = 0; i < 8; i += 1) { await wheel(-240, 1); await sleep(150); }
    await sleep(900);
    const bar = await page.evaluate(() => {
      const b = document.querySelector("[data-selection-bar]"), r = b?.getBoundingClientRect(), v = document.querySelector("[data-desk]").getBoundingClientRect(), m = document.querySelector(".device-mark.is-selected")?.getBoundingClientRect();
      return { shown: Boolean(b && !b.hidden && r.width), down: r ? Math.round(r.top - v.top) : 0, tall: m ? Math.round(m.height) : 0, view: Math.round(v.height) };
    });
    return share(2, [!bar.shown && "no bar", bar.shown && bar.down > 160 && `the bar is ${bar.down} px down`, bar.tall < bar.view && `the Block is only ${bar.tall} px tall`].filter(Boolean));
  });
  await check("Plan", "No error in the console", () => share(1, w.errors));
  await w.shut();
}
