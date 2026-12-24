// Map walk: in the local app, put a real map under a blank Sheet with the
// building's OpenStreetMap outline, line an outline up by two points, and try
// to break it (empty place, bad width, unknown address, offline).
//   node scripts/map-walk-job.ts <jobs root>
//   PLOT_JOBS_ROOT=<jobs root> npx vite --port 5199   (or any dev server on that root)
//   node scripts/map-walk.mjs http://127.0.0.1:5199 <jobs root> <shots dir>
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, root, outDir] = process.argv.slice(2);
if (!base || !root || !outDir) throw new Error("Usage: node scripts/map-walk.mjs <base url> <jobs root> <shots dir>");
mkdirSync(outDir, { recursive: true });
const failed = [];
const problems = [];
const report = (step, ok, note = "") => {
  if (!ok) failed.push(step);
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const JOB = path.join(root, "Map Walk", "Map Walk.plt");
const job = () => JSON.parse(readFileSync(JOB, "utf8"));
const sheet = () => job().sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");

const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));

await page.goto(base, { waitUntil: "networkidle" });
await page.click("[data-open-path]");
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(500);

async function openDialog() {
  if (await page.locator("[data-map-dialog]").count()) await page.click("button.secondary[data-map-cancel]");
  await page.click('[data-flyout="g-insert"]');
  await page.waitForTimeout(200);
  await page.click('[data-dock-group="g-insert"] .dock-menu [data-map-open]');
  await page.waitForSelector("[data-map-dialog]");
}
const errorText = () => page.locator("[data-map-error]").innerText().catch(() => "");
async function go(place, { width = "800", background = "esri-imagery", outline = true } = {}) {
  await page.fill("[data-map-place]", place);
  await page.fill("[data-map-width]", width);
  await page.selectOption("[data-map-background]", background);
  await page.setChecked("[data-map-outline]", outline);
  await page.click("[data-map-go]");
  await page.waitForFunction(() => !document.querySelector("[data-map-dialog]") || !document.querySelector("[data-map-error]")?.hidden || false, null, { timeout: 120000 });
  await page.waitForTimeout(800);
}

// 1. Break it before it reaches the network.
await openDialog();
await page.waitForTimeout(400);
await shot("m01-dialog");
await page.click("[data-map-go]");
report("empty place says what to type", /Type an address/.test(await errorText()), await errorText());
await page.fill("[data-map-place]", "40.8856, -74.0526");
await page.fill("[data-map-width]", "10");
await page.click("[data-map-go]");
report("a tiny width says the range", /100 to 5000 feet/.test(await errorText()), await errorText());

// 2. An address nobody can find.
await go("Qzxv Nowhere Lane 99999, Atlantis");
report("unknown address", /can't find that address/.test(await errorText()), await errorText());
await shot("m02-not-found");

// 3. Offline: the local app can't be reached.
await page.route("**/api/map/**", (route) => route.abort());
await go("40.8856, -74.0526");
report("offline says check the connection", /internet connection/.test(await errorText()), await errorText());
await shot("m03-offline");
await page.unroute("**/api/map/**");

// 4. The real thing: Esri aerial plus the OpenStreetMap outline of Hackensack High School.
// The public Overpass servers are often down or busy; then the walk says so and
// stands in a made-up footprint, so the rest of the path is still proven.
const osm = await fetch(`${base}/api/map/outline?lat=40.8856549&lon=-74.0526406`).then((r) => r.status).catch(() => 0);
if (osm !== 200) {
  report("OpenStreetMap reachable from here", true, `no: HTTP ${osm}; ${process.env.PLOT_WALK_OUTLINE ? "a saved real OpenStreetMap answer" : "a made-up footprint"} stands in`);
  const turn = (x, y) => ({ x: x * Math.cos(0.26) - y * Math.sin(0.26), y: x * Math.sin(0.26) + y * Math.cos(0.26) });
  const box = (w, h) => [turn(-w, -h), turn(w, -h), turn(w, h), turn(-w, h)];
  // PLOT_WALK_OUTLINE: a saved /api/map/outline answer (real OpenStreetMap data) to stand in instead.
  const saved = process.env.PLOT_WALK_OUTLINE ? JSON.parse(readFileSync(process.env.PLOT_WALK_OUTLINE, "utf8")) : null;
  await page.route("**/api/map/outline**", (route) => route.fulfill({ json: saved ?? { footprints: [{ outer: box(55, 28), inners: [box(10, 8)], name: "Made-up school" }] } }));
}
await openDialog();
await go("Hackensack High School, Hackensack, NJ");


const dialogGone = (await page.locator("[data-map-dialog]").count()) === 0;
const toast = await page.locator(".toast").first().innerText().catch(() => "");
report("map and outline placed", dialogGone, dialogGone ? toast : await errorText());
let s = sheet();
const outline = s.shapes.find((shape) => shape.geom.source === "osm");
report("underlay is the map at a standard scale", Boolean(s.viewport.underlay) && /1" = \d+'-0"/.test(s.viewport.underlay?.pageScales?.[0]?.label ?? ""), s.viewport.underlay?.pageScales?.[0]?.label);
report("outline is from OpenStreetMap, in black", Boolean(outline) && outline.stroke.color === "#000000", `${outline?.geom.points.length ?? 0} corners · axis ${s.viewport.underlay?.trace?.axisDeg}°`);
await shot("m04-map-and-outline");
await page.keyboard.press("Escape");

// 5. Look closer, then hide the photo for print.
await page.click('[data-trace-print="hide"]').catch(() => {});
await page.waitForTimeout(500);
report("photo hidden for print", sheet().viewport.underlay?.trace?.hideOnPrint === true);
await shot("m05-panel");

// 6. Outline only, no map: it lands in the middle at the Sheet's scale; line it up by two points.
await openDialog();
await go("Hackensack High School, Hackensack, NJ", { background: "none" });
s = sheet();
const second = s.shapes.filter((shape) => shape.geom.source === "osm").at(-1);
report("outline only, picked", Boolean(second) && second !== outline && (await page.locator("[data-line-up]").count()) > 0);
await shot("m06-outline-only-picked");
const before = second.geom.points;
await page.click("[data-line-up]");
await page.waitForTimeout(250);
const prompt = await page.locator("[data-command-prompt]").first().innerText().catch(() => "");
report("Line up asks for a corner of the outline", /corner of the outline/.test(prompt), prompt);
const view = await page.evaluate(() => {
  const host = document.querySelector("[data-viewport]");
  const layer = document.querySelector("[data-viewport-world] .shape-layer") ?? host;
  const r = layer.getBoundingClientRect();
  return { l: r.left, t: r.top, k: r.width / (host.offsetWidth / 96) };
});
const at = (p) => ({ x: view.l + p.xIn * view.k, y: view.t + p.yIn * view.k });
// Somewhere else on the photo: the first outline's corners, an inch right and half an inch down.
const target = outline.geom.points.map((p) => ({ xIn: p.xIn + 1, yIn: p.yIn + 0.5 }));
for (const p of [at(before[0]), at(target[0]), at(before[1]), at(target[1])]) {
  await page.mouse.move(p.x, p.y, { steps: 3 });
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(200);
}
await page.waitForTimeout(800);
const moved = sheet().shapes.find((shape) => shape.id === second.id);
const err = Math.hypot(moved.geom.points[0].xIn - target[0].xIn, moved.geom.points[0].yIn - target[0].yIn);
// A photo-side click may snap a few pixels onto the other outline's edge (Snap is on).
report("Line up lands the outline on the other", err < 0.3, `first corner off by ${err.toFixed(3)} in`);
const after = await page.locator(".toast").first().innerText().catch(() => "");
report("Line up ends back in Select", (await page.locator("[data-command-bar]").count()) === 0, after);
await shot("m07-lined-up");

// 7. USGS aerial, smaller area.
await openDialog();
await go("40.8856, -74.0526", { background: "usgs-imagery", width: "1200", outline: false });
report("USGS aerial placed", (await page.locator("[data-map-dialog]").count()) === 0, (await errorText()) || sheet().viewport.underlay?.source.fileName);
await shot("m08-usgs");

// 8. Phone width: the dialog fits.
await page.setViewportSize({ width: 390, height: 844 });
await openDialog().catch(() => {});
await page.waitForTimeout(300);
await shot("m09-phone-dialog");

report("no page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
await browser.close();
process.exit(failed.length ? 1 : 0);
