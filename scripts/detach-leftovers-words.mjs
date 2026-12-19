// The words, pictures and turned labels half of scripts/detach-leftovers-look.mjs.
import { openPane } from "./lib/typicals-walk-kit.mjs";

const SHAPE_TEXT_PAD_X_IN = 5 / 96;
const SHAPE_TEXT_PAD_Y_IN = 4 / 96;
const SHAPE_TEXT_LINE_IN = (13 * 1.25) / 96;
const SHAPE_TEXT_PT = 9.75;

export default async function words(t) {
  const { page, check, shot, wait, sheetIn, open, picked, detach, viewportMapper } = t;

  // A door detail: Calibri words stay Calibri, an italic stays italic, on the desk and in the job.
  const l1 = await detach("L1");
  const texts = (l1?.shapes ?? []).filter((s) => s.geom.kind === "text");
  check(texts.filter((s) => s.geom.family === "calibri").length > texts.length / 2, `most of L01's words keep Calibri (${texts.filter((s) => s.geom.family === "calibri").length} of ${texts.length})`);
  check(texts.some((s) => s.geom.italic), "an italic word stays italic");
  const face = await page.evaluate(() => {
    const word = document.querySelector('[data-viewport-world] .shape-text[data-family="calibri"]');
    const lean = document.querySelector("[data-viewport-world] .shape-text[data-italic]");
    return { family: word ? getComputedStyle(word).fontFamily : "", italic: lean ? getComputedStyle(lean).fontStyle : "" };
  });
  check(/Calibri|Carlito/.test(face.family) && face.italic === "italic", `the desk paints them so (${face.family}; ${face.italic})`);
  await page.mouse.wheel(0, -600);
  await wait(500);
  await shot("l01-detached-calibri");

  // A turned label up a wire picks along its turned box, and a click where its unturned box would be picks nothing.
  // One whose unturned box lies clear of every other mark, so a click there can only mean the label.
  const offOf = (g) => ({ x: g.origin.xIn + g.widthIn * 0.8, y: g.origin.yIn + g.heightIn / 2 });
  const boxOf = (s) => {
    const g = s.geom;
    if (g.kind === "text") return g.rotDeg ? null : { x0: g.origin.xIn, y0: g.origin.yIn, x1: g.origin.xIn + g.widthIn, y1: g.origin.yIn + g.heightIn };
    const pts = g.kind === "line" || g.kind === "rectangle" ? [g.a, g.b] : g.kind === "polyline" ? g.points : g.kind === "curve" ? g.cubics.flatMap((c) => [c.p0, c.p1]) : g.kind === "circle" ? [{ xIn: g.cx - g.r, yIn: g.cy - g.r }, { xIn: g.cx + g.r, yIn: g.cy + g.r }] : [];
    if (!pts.length) return null;
    const xs = pts.map((p) => p.xIn);
    const ys = pts.map((p) => p.yIn);
    return { x0: Math.min(...xs) - 0.06, y0: Math.min(...ys) - 0.06, x1: Math.max(...xs) + 0.06, y1: Math.max(...ys) + 0.06 };
  };
  const clear = (shapes, label) => {
    const p = offOf(label.geom);
    return shapes.every((s) => {
      if (s.id === label.id) return true;
      const b = boxOf(s);
      return !b || p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1;
    });
  };
  let turned = null;
  for (const id of ["L1", "O1", "T1"]) {
    const sheet = id === "L1" ? l1 : await detach(id);
    const shapes = sheet?.shapes ?? [];
    turned = shapes.find((s) => s.geom.kind === "text" && Math.abs(Math.abs(s.geom.rotDeg ?? 0) - 90) < 1 && s.geom.widthIn > 0.4 && clear(shapes, s));
    if (turned) break;
  }
  check(Boolean(turned), `a detached page has a label turned up a wire (${turned?.geom.text})`);
  if (turned) {
    const g = turned.geom;
    const sizeIn = g.sizePt / 72;
    const lineIn = (SHAPE_TEXT_LINE_IN * g.sizePt) / SHAPE_TEXT_PT;
    const pivot = { x: g.origin.xIn + SHAPE_TEXT_PAD_X_IN, y: g.origin.yIn + SHAPE_TEXT_PAD_Y_IN + (lineIn - sizeIn) / 2 + sizeIn * 0.8 };
    const r = (g.rotDeg * Math.PI) / 180;
    const along = g.widthIn * 0.7;
    const on = { x: pivot.x + along * Math.cos(r) - (-sizeIn * 0.3) * Math.sin(r), y: pivot.y + along * Math.sin(r) + (-sizeIn * 0.3) * Math.cos(r) };
    const off = offOf(g);
    await page.keyboard.press("Escape");
    const map = await viewportMapper(page);
    const a = map.at(off.x, off.y);
    await page.mouse.click(a.x, a.y);
    await wait(400);
    const offPick = await page.evaluate((id) => document.querySelector(`[data-text-shape="${id}"]`)?.classList.contains("is-selected") ?? false, turned.id);
    check(!offPick, "a click where the unturned box would be does not pick the label");
    await page.keyboard.press("Escape");
    const b = map.at(on.x, on.y);
    await page.mouse.click(b.x, b.y);
    await wait(400);
    const onPick = await page.evaluate((id) => document.querySelector(`[data-text-shape="${id}"]`)?.classList.contains("is-selected") ?? false, turned.id);
    check(onPick && (await picked()) > 0, "a click on the turned words picks the label");
    await shot("turned-label-picked");
    await page.keyboard.press("Escape");
  }

  // A picture on a detail page stays a picture.
  // A Typical whose detail page is still Plot's: try each until its page shows the picture; Ctrl+Z takes a miss back.
  let pictured = null;
  let typicalId = "";
  for (let k = 0; k < 8 && !pictured; k += 1) {
    await openPane(page, "typicals");
    const row = page.locator("[data-ty-open]").nth(k);
    if ((await row.count()) === 0) break;
    typicalId = (await row.getAttribute("data-ty-open")) ?? "";
    await row.click();
    await wait(400);
    await page.locator("[data-ty-import]").first().setInputFiles("scripts/typicals/se011-n1.jpg");
    await wait(1500);
    for (const id of ["O1", "O2", "T1", "L1"]) {
      if (!(await sheetIn(id))?.generated) continue;
      await open(id);
      if ((await page.locator("[data-viewport-world] image").count()) > 0) {
        pictured = id;
        break;
      }
    }
    if (!pictured) {
      await page.keyboard.press("Control+z");
      await wait(800);
    }
  }
  check(Boolean(pictured), `the picture for ${typicalId} shows on its detail page (${pictured})`);
  if (pictured) {
    const sheet = await detach(pictured);
    check((sheet?.shapes ?? []).some((s) => s.geom.kind === "image"), `${pictured} keeps the picture as a picture Shape`);
    check((await page.locator("[data-viewport-world] image.shape-image").count()) === 1, "the desk paints the picture Shape");
    await shot("picture-detached");
  }
}
