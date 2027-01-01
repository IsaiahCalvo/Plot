// Shapes: a box that settles on a square and lets go, a held pen that turns into a clean shape, an arrowhead that keeps its share.
import { share, sleep } from "./kit.mjs";

const ring = (x, y, rx, ry, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * Math.PI, wave = 1 + 0.04 * Math.sin(5 * a); return [x + rx * wave * Math.cos(a), y + ry * wave * Math.sin(a)]; });
/** A line through the corners as a hand draws it, never quite straight. */
const hand = (corners, n = 14) => [corners[0], ...corners.slice(1).flatMap((to, i) => Array.from({ length: n }, (_, t) => [corners[i][0] + ((to[0] - corners[i][0]) * (t + 1)) / n + Math.sin(t) * 1.2, corners[i][1] + ((to[1] - corners[i][1]) * (t + 1)) / n + Math.cos(t) * 1.2]))];

const HELD = [
  ["a ring", ring(420, 400, 40, 38), "Ellipse"], ["an oval", ring(540, 400, 60, 30), "Ellipse"], ["a box", hand([[640, 360], [740, 362], [739, 430], [641, 429], [641, 361]]), "Rectangle"],
  ["a triangle", hand([[800, 440], [840, 360], [880, 440], [801, 440]]), "Polygon"], ["a line", hand([[640, 500], [760, 540]]), "Line"],
  ["an arrow", hand([[400, 540], [520, 500], [496, 494], [520, 500], [505, 520]]), "Arrow"], ["a scribble", hand([[800, 520], [840, 560], [860, 520], [890, 570], [850, 540], [920, 520], [815, 575]], 5), "Pen"],
];

export async function shaping(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await w.open();
  // An empty Sheet: on a plan the corner lines up with the drawing, which wins over the square.
  await page.locator(".sheet-tab", { hasText: "A03" }).first().click();
  await sleep(900);
  const arm = (tool) => page.evaluate((name) => document.querySelector(`[data-desk-tool="${name}"]`)?.click(), tool);
  const draw = async (points, hold = 0) => {
    await page.mouse.move(...points[0]);
    await page.mouse.down();
    for (const point of points.slice(1)) { await page.mouse.move(...point); await sleep(10); }
    await sleep(hold || 60);
  };
  const guide = () => page.locator("[data-square-guide]").count();
  const shapes = async () => { const out = []; const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { if (x.geom && x.id) out.push(x); Object.values(x).forEach(walk); } }; walk(await w.job()); return out; };
  /** The mark `points` make, and what Plot's own history calls it. */
  const made = async (tool, points, { hold = 0, key = "" } = {}) => {
    const had = new Set((await shapes()).map((shape) => shape.id));
    await arm(tool);
    if (key) await page.keyboard.down(key);
    await draw(points, hold);
    const line = await guide();
    await page.mouse.up();
    if (key) await page.keyboard.up(key);
    let shape;
    for (let i = 0; i < 15 && !shape; i += 1) { await sleep(150); shape = (await shapes()).find((each) => !had.has(each.id)); }
    await w.calm();
    if (!shape) return { line, name: "nothing", wide: 0, tall: 0 };
    const spots = [], walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { if (typeof x.xIn === "number") spots.push(x); Object.values(x).forEach(walk); } };
    walk(shape.geom);
    const span = (key) => Math.max(...spots.map((spot) => spot[key])) - Math.min(...spots.map((spot) => spot[key]));
    const name = JSON.stringify(await w.job()).match(new RegExp(`"markIds":\\["${shape.id}"\\],"mark":"([^"]+)"`))?.[1] ?? "?";
    return { shape, line, name, wide: span("xIn"), tall: span("yIn") };
  };
  const even = (mark) => Math.abs(mark.wide - mark.tall) < 0.001 * mark.wide;

  await check("Shapes", "A box, an oval and a cloud close to square settle on it, with the blue line", async () => {
    const wrong = [];
    for (const [i, tool] of ["rectangle", "circle", "cloud"].entries()) {
      const x = 380 + i * 170, mark = await made(tool, [[x, 500], [x + 50, 540], [x + 100, 594]]);
      if (!mark.line || !even(mark)) wrong.push(`${tool}: ${mark.line ? "" : "no line, "}${mark.wide.toFixed(2)} by ${mark.tall.toFixed(2)}`);
    }
    return share(3, wrong);
  });
  await check("Shapes", "It lets go when pulled on, with Alt, and well off square", async () => {
    const wrong = [];
    for (const [what, points, how] of [
      ["pulled on", [[380, 640], [430, 680], [480, 734], [490, 734], [505, 734]], {}], ["Alt", [[540, 640], [590, 680], [640, 734]], { key: "Alt" }], ["well off", [[700, 640], [750, 680], [800, 710]], {}],
    ]) { const mark = await made("rectangle", points, how); if (mark.line || !mark.shape || even(mark)) wrong.push(what); }
    return share(3, wrong);
  });
  await check("Shapes", "A pen held still turns the sketch into a clean shape", async () => {
    const wrong = [];
    for (const [what, points, want] of HELD) { const mark = await made("pen", points, { hold: 800 }); if (mark.name !== want) wrong.push(`${what} came out as ${mark.name}`); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/held.png` }); }
    return share(HELD.length, wrong);
  });
  await check("Shapes", "A pen let go at once stays ink, and Undo takes a held shape away", async () => {
    const wrong = [], ink = await made("pen", ring(920, 650, 40, 38));
    if (ink.name !== "Pen") wrong.push(`ink came out as ${ink.name}`);
    const count = (await shapes()).length;
    await made("pen", ring(920, 650, 60, 57), { hold: 800 });
    await page.keyboard.press("Control+z");
    await sleep(900);
    if ((await shapes()).length !== count) wrong.push("one Undo leaves something behind");
    return share(2, wrong);
  });
  await check("Shapes", "An arrow's head keeps its share of a short line, and holds on a long one", async () => {
    // The head is measured on the page: how far its ink reaches back along a level line.
    const head = async (length, y) => {
      const mark = await made("arrow", [[380, y], [380 + length / 2, y], [380 + length, y]]);
      const box = await page.evaluate((id) => { const all = [...document.querySelectorAll(`[data-shape-id="${id}"] .is-head, [data-shape-id="${id}"] [class*=head]`)].map((e) => e.getBoundingClientRect()).filter((r) => r.width); return all.length ? Math.max(...all.map((r) => r.width)) : 0; }, mark.shape?.id);
      return box / length;
    };
    const [short, long] = [await head(14, 210), await head(200, 240)];
    return { score: short > 0 && short <= 0.6 && long < short ? 1 : 0, note: `${short.toFixed(2)} of a short line, ${long.toFixed(2)} of a long one` };
  });
  await check("Shapes", "Each tool draws in the color and width its own settings show", async () => {
    // Each comes after the Highlighter, so a tool that borrows the last one's ink turns up yellow and wide.
    const wrong = [], rest = [[620, 700], [700, 660]];
    // Widths are kept in the job's own inches: the Pen's gives how many points one is.
    let perPt = 0;
    const picks = { pen: [], line: [], arrow: [], polyline: rest, polygon: rest, rectangle: [], circle: [], arc: rest, spline: rest, cloud: [], highlighter: [] };
    for (const [tool, more] of Object.entries(picks)) {
      const had = new Set((await shapes()).map((shape) => shape.id));
      await arm("highlighter");
      await sleep(80);
      await arm(tool);
      await sleep(250);
      const says = await page.evaluate(() => { const bar = document.querySelector("[data-style-row] [data-line-open=weight]"); return bar ? `${bar.dataset.lineColor} ${bar.dataset.linePtNow} pt` : "no settings"; });
      if (more.length) for (const at of [[540, 660], ...more]) { await page.mouse.click(...at); await sleep(120); }
      else { await draw([[540, 660], [580, 690], [650, 700]]); await page.mouse.up(); }
      await sleep(200);
      if (tool === "polyline" || tool === "spline" || tool === "polygon") await page.keyboard.press("Enter");
      let shape;
      for (let i = 0; i < 12 && !shape; i += 1) { await sleep(150); shape = (await shapes()).find((each) => !had.has(each.id)); }
      if (shape && !perPt) perPt = Number(/ ([\d.]+) pt/.exec(says)?.[1] ?? 72) / shape.stroke.weightIn;
      const does = shape ? `${shape.stroke.color} ${Math.round(shape.stroke.weightIn * perPt * 10) / 10} pt` : "nothing drawn";
      if (says !== does) wrong.push(`${tool}: says ${says}, draws ${does}`);
      await w.calm();
    }
    for (const tool of ["ttr", "ttt"]) {
      await arm(tool);
      await sleep(250);
      if (!(await page.locator("[data-style-row] [data-line-open=weight]").count())) wrong.push(`${tool}: no settings`);
      await w.calm();
    }
    return share(Object.keys(picks).length + 2, wrong);
  });
  await check("Shapes", "No drawing or editing tool drags a View it is used over", async () => {
    const views = async () => { let out = []; const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { if (Array.isArray(x.views)) out.push(...x.views.filter((v) => v.widthIn).map((v) => `${v.xIn} ${v.yIn}`)); Object.values(x).forEach(walk); } }; walk(await w.job()); return out.join(); };
    const none = await views();
    await arm("view");
    await draw([[1000, 560], [1060, 600], [1130, 650]]);
    await page.mouse.up();
    await sleep(600);
    await w.calm();
    if ((await views()) === none) return { score: 0, note: "no View drawn" };
    const tools = ["opening", "zone", "wall", "offset", "trim", "fillet", "move", "stretch", "measure", "dimension", "line"], wrong = [];
    for (const tool of tools) {
      const was = await views();
      await arm(tool);
      await sleep(150);
      await draw([[1060, 600], [1070, 606], [1080, 612]]);
      await page.mouse.up();
      await sleep(400);
      await w.calm();
      if ((await views()) !== was) wrong.push(tool);
    }
    return share(tools.length, wrong);
  });
  await check("Shapes", "No error in the console", () => share(1, w.errors));
  await w.shut();
}
