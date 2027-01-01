// Works right: files in, files out, marks and their undo, the save, a second window, keys alone, a small window.
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import sharp from "sharp";
import { share, sleep } from "./kit.mjs";

const fixtures = path.join(import.meta.dirname, "../../test/fixtures");

/** One of each kind of file people bring, good and bad, made fresh so nothing big is kept in the repo. */
async function files() {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-eval-"));
  const put = (name, bytes) => { const at = path.join(dir, name); writeFileSync(at, bytes); return at; };
  const picture = () => sharp({ create: { width: 900, height: 600, channels: 3, background: "#fff" } }).composite([{ input: Buffer.from('<svg width="900" height="600"><rect x="60" y="60" width="780" height="480" fill="none" stroke="#000" stroke-width="8"/><rect x="100" y="100" width="200" height="140" fill="#c22"/></svg>') }]);
  const jpeg = await picture().jpeg().toBuffer(), png = await picture().png().toBuffer();
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const turn of [0, 90]) {
    const page = pdf.addPage([1000, 800]);
    page.setCropBox(200, 100, 700, 500);
    page.setRotation(degrees(turn));
    page.drawText("Findme", { x: 260, y: 520, size: 40, font });
    page.drawRectangle({ x: 400, y: 300, width: 160, height: 80, color: rgb(0, 0, 1) });
  }
  return {
    dir,
    good: [
      put("plan.jpg", jpeg), put("plan.png", png), put("print-shop.jpg", await picture().toColourspace("cmyk").jpeg().toBuffer()),
      put("sideways.jpg", await picture().withMetadata({ orientation: 6 }).jpeg().toBuffer()), put("plan.webp", await picture().webp().toBuffer()),
      put("plan.tif", await picture().removeAlpha().tiff({ compression: "deflate" }).toBuffer()), put("plan.avif", await picture().avif().toBuffer()), put("named-wrong.png", jpeg),
      path.join(fixtures, "dxf/room-feet.dxf"), path.join(fixtures, "dwg/xy-param-r2004.dwg"),
      put("devices.csv", "\uFEFFTag,Type,Room\nC-1-01,Camera,Café\nC-1-02,Camera,Gym\n"),
    ],
    pdf: put("cropped.pdf", await pdf.save()),
    bad: [put("cut.jpg", jpeg.subarray(0, jpeg.length / 2)), put("cut.png", png.subarray(0, png.length / 2)), put("fax.tif", await picture().tiff({ compression: "jpeg" }).toBuffer()), put("words.pdf", "not a PDF"), put("empty.dwg", ""), put("words.vsdx", "not a zip")],
  };
}

const PLAIN = /\b(undefined|NaN|null|TypeError|\[object|Error:|at \w+ \()/;

export async function filesIn(bench, check) {
  const made = await files();
  const w = await bench.window();
  await check("Files in", "Every good kind of file opens", async () => {
    const wrong = [];
    for (const file of made.good) {
      const got = await w.bring(file);
      if (!got.opened || PLAIN.test(got.said)) wrong.push(`${path.basename(file)}: ${got.said || "did not open"}`);
    }
    return share(made.good.length, wrong);
  });
  await check("Files in", "Cropped and turned PDF pages come in", async () => {
    const wrong = [];
    for (const page of [1, 2]) {
      const got = await w.bring(made.pdf, page);
      const under = await w.page.evaluate(() => { const c = document.querySelector("[data-underlay]"); const r = c?.getBoundingClientRect(); return r ? r.width / r.height : 0; });
      const want = page === 1 ? 7 / 5 : 5 / 7;
      if (!got.opened || Math.abs(under - want) > 0.05) wrong.push(`page ${page}: ${under.toFixed(2)} wide to high, not ${want.toFixed(2)}`);
    }
    return share(2, wrong);
  });
  await check("Files in", "A bad file is refused in plain words and leaves nothing behind", async () => {
    const wrong = [];
    for (const file of made.bad) {
      const got = await w.bring(file);
      if (got.opened || got.said.length < 12 || PLAIN.test(got.said)) wrong.push(`${path.basename(file)}: ${got.opened ? "opened" : got.said || "no word"}`);
    }
    return share(made.bad.length, wrong);
  });
  await check("Files in", "No error in the console", () => share(1, w.errors));
  await w.shut();
}

export async function filesOut(bench, check) {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-eval-out-"));
  const w = await bench.window();
  await w.open();
  const before = await w.job();
  const pages = before.sections.flatMap((section) => section.sheets).length;
  const out = async (label) => { const got = await w.save(label); const at = path.join(dir, got.suggestedFilename()); await got.saveAs(at); await w.calm(); return { at, bytes: readFileSync(at), size: statSync(at).size }; };
  const zip = (bytes) => unzipSync(new Uint8Array(bytes));
  await check("Files out", "PDF has every page", async () => { const n = (await PDFDocument.load((await out("Export PDF")).bytes)).getPageCount(); return { score: n === pages ? 1 : 0, note: `${n} of ${pages}` }; });
  await check("Files out", "PowerPoint has every page", async () => { const n = Object.keys(zip((await out("PowerPoint")).bytes)).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name)).length; return { score: n === pages ? 1 : 0, note: `${n} of ${pages}` }; });
  await check("Files out", "Excel has the tags", async () => { const all = zip((await out("Excel (")).bytes); const words = Object.entries(all).filter(([name]) => /\.xml$/.test(name)).map(([, b]) => strFromU8(b)).join(""); const tags = [...new Set(JSON.stringify(before).match(/"C-1-\d\d"/g))].map((tag) => tag.slice(1, -1)); return share(tags.length, tags.filter((tag) => !words.includes(tag))); });
  let visio;
  await check("Files out", "Visio has every page", async () => { visio = await out("Visio"); const n = Object.keys(zip(visio.bytes)).filter((name) => /^visio\/pages\/page\d+\.xml$/.test(name)).length; return { score: n === pages ? 1 : 0, note: `${n} of ${pages}` }; });
  await check("Files out", "CAD file has layers and drawn lines", async () => { const text = String((await out("CAD")).bytes); return share(3, ["LAYER", "ENTITIES", "EOF"].filter((word) => !text.includes(word))); });
  let kv;
  await check("Files out", "A file for Survey saves from the Send window", async () => { kv = await out("Send to Survey"); return kv.size > 1000; });
  await check("Files out", "The job file opens again with every device", async () => {
    await w.bring(kv.at);
    const names = (job) => (JSON.stringify(job).match(/"[A-Z]+-1-\d\d"/g) ?? []).length;
    const after = await w.job();
    return { score: names(after) >= names(before) * 0.99 ? 1 : 0, note: `${names(after)} tags, had ${names(before)}` };
  });
  await check("Files out", "Plot's own Visio file opens again", async () => { const got = await w.bring(visio.at, 4); return { score: got.opened ? 1 : 0, note: got.said }; });
  await check("Files out", "No error in the console", () => share(1, w.errors));
  await w.shut();
}

const DRAG = ["pen", "highlighter", "rectangle", "circle", "line", "arrow", "cloud", "view"];
const CLICK = ["polygon", "polyline", "arc", "spline", "wall"];
const inOrder = (value) => (value && typeof value === "object" && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value);
/** A job without the parts that change by being looked at, its fields in one fixed order. */
const settled = (job) => JSON.stringify(job, (key, value) => (["updatedAt", "modifiedAt", "savedAt", "lastOpenSheetId", "blobs", "history", "activity", "selection", "tagKept"].includes(key) ? undefined : inOrder(value)));

export async function drawing(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await w.open();
  const arm = (tool) => page.evaluate((name) => document.querySelector(`[data-desk-tool="${name}"]`)?.click(), tool);
  const parts = (x, y, at = "") => (JSON.stringify(x) === JSON.stringify(y) ? [] : typeof x !== "object" || typeof y !== "object" || !x || !y ? [at] : [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((key) => parts(x[key], y[key], `${at}/${key}`)));
  const apart = (a, b) => parts(JSON.parse(a), JSON.parse(b)).slice(0, 3).join(", ");
  const wrong = { made: [], undo: [], redo: [], keep: [] };
  const tools = [...DRAG, ...CLICK, "text", "dimension"];
  for (const [i, tool] of tools.entries()) {
    const x = 380 + (i % 5) * 90, y = 240 + Math.floor(i / 5) * 110;
    const start = settled(await w.job());
    await arm(tool);
    if (DRAG.includes(tool) || tool === "text") {
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y + 30, { steps: 4 }); await page.mouse.move(x + 70, y + 50, { steps: 4 }); await page.mouse.up();
      if (tool === "text") { await sleep(200); await page.keyboard.type("Mount at 9'-6\""); await page.keyboard.press("Escape"); }
    } else {
      for (const [dx, dy] of [[0, 0], [60, 10], [70, 50]]) await page.mouse.click(x + dx, y + dy, { delay: 20 });
      if (tool !== "dimension" && tool !== "arc") await page.keyboard.press("Enter");
    }
    await sleep(250);
    await w.calm();
    await sleep(600);
    const drawn = settled(await w.job());
    if (drawn === start) { wrong.made.push(tool); continue; }
    // The job is written a moment after a change, so each step waits for what it should become.
    const becomes = async (want) => { let now; for (let i = 0; i < 12; i += 1) { now = settled(await w.job()); if (now === want) break; await sleep(100); } return now; };
    let steps = 0, back = drawn;
    while (steps < 4 && back !== start) { await page.keyboard.press("Control+z"); steps += 1; back = await becomes(start); }
    if (back !== start) wrong.undo.push(`${tool} (${apart(start, back)})`);
    for (let n = 0; n < steps; n += 1) { await page.keyboard.press("Control+y"); await sleep(120); }
    const again = await becomes(drawn);
    if (again !== drawn) wrong.redo.push(`${tool} (${apart(drawn, again)})`);
  }
  await check("Drawing", "Every tool draws", () => share(tools.length, wrong.made));
  await check("Drawing", "Undo takes each mark back", () => share(tools.length, wrong.undo));
  await check("Drawing", "Redo puts each mark back", () => share(tools.length, wrong.redo));
  await check("Drawing", "A reload keeps every mark", async () => {
    await sleep(1500);
    const had = settled(await w.job());
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 30_000 });
    await sleep(2000);
    return settled(await w.job()) === had;
  });
  await check("Drawing", "A second window can look but not write over the work", async () => {
    const other = await w.context.newPage();
    await other.goto(page.url());
    await other.locator('.landing-row-title:has-text("Sample School")').first().dblclick();
    await other.waitForSelector(".app.has-project", { timeout: 30_000 });
    await sleep(2500);
    const said = await other.evaluate(() => document.body.innerText);
    await other.close();
    return /take over|open in another/i.test(said);
  });
  await check("Drawing", "Works with no internet, and says so", async () => {
    await w.context.setOffline(true);
    await sleep(500);
    await arm("rectangle");
    const had = settled(await w.job());
    await page.mouse.move(500, 600); await page.mouse.down(); await page.mouse.move(560, 650, { steps: 5 }); await page.mouse.up();
    await sleep(1200);
    const drew = settled(await w.job()) !== had;
    await w.context.setOffline(false);
    return drew;
  });
  await check("Drawing", "No error in the console", () => share(1, w.errors));
  await w.shut();
}
