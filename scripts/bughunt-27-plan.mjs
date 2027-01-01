// Bughunt 27's test store: a made-up small retail store with a back-of-house IDF and no MDF, and its
// site plan with a parking lot and one light pole. One plain vector PDF: page 1 the store at
// 1/8" = 1'-0", page 2 the site at 1" = 20'-0", both on a 36" x 24" sheet.
//   node scripts/bughunt-27-plan.mjs <out dir>
// Store feet: 0 to 100 east, 0 to 60 north (the front on y = 0). Site feet: 0 to 400 east, 0 to 260 north.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pdfOf } from "./bughunt-27-pdf.mjs";

export const W = 2592;
export const H = 1728;
/** Each page's points per foot and where its 0,0 sits, in PDF points from the page's bottom left. */
export const PAGES = { store: { FT: 9, X0: 850, Y0: 600 }, site: { FT: 3.6, X0: 576, Y0: 400 } };

function page(kind) {
  const { FT, X0, Y0 } = PAGES[kind];
  const ops = [];
  const p = (x, y) => [X0 + x * FT, Y0 + y * FT];
  const f = (n) => (Math.round(n * 100) / 100).toString();
  const line = (a, b) => ops.push(`${f(p(...a)[0])} ${f(p(...a)[1])} m ${f(p(...b)[0])} ${f(p(...b)[1])} l S`);
  const width = (w) => ops.push(`${w} w`);
  const text = (x, y, size, s, bold = true) => {
    const [px, py] = p(x, y);
    ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${f(px - (s.length * size * 0.55) / 2)} ${f(py - size / 3)} Td (${s}) Tj ET`);
  };
  // A wall as two faces, cut at each gap [from, to] in feet along it.
  const wall = (a, b, t, gaps = []) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const [nx, ny] = [-uy * (t / 2), ux * (t / 2)];
    const cuts = [[0, 0], ...[...gaps].sort((g, h) => g[0] - h[0]), [len, len]];
    for (let i = 0; i < cuts.length - 1; i += 1) {
      const [s, e] = [cuts[i][1], cuts[i + 1][0]];
      if (e - s <= 0.01) continue;
      for (const k of [1, -1]) line([a[0] + ux * s + nx * k, a[1] + uy * s + ny * k], [a[0] + ux * e + nx * k, a[1] + uy * e + ny * k]);
      for (const at of [s, e]) line([a[0] + ux * at + nx, a[1] + uy * at + ny], [a[0] + ux * at - nx, a[1] + uy * at - ny]);
    }
  };
  const box = (x0, y0, x1, y1, t = 0.5, gaps = {}) => {
    wall([x0, y0], [x1, y0], t, gaps.s ?? []);
    wall([x1, y0], [x1, y1], t, gaps.e ?? []);
    wall([x1, y1], [x0, y1], t, gaps.n ?? []);
    wall([x0, y1], [x0, y0], t, gaps.w ?? []);
  };
  if (kind === "store") {
    width(2.4);
    box(0, 0, 100, 60, 0.67, { s: [[44, 52]], n: [[77, 80]] });
    width(1.4);
    // Back of house along the north wall: stockroom, office, IDF, restroom, break room.
    wall([0, 40], [100, 40], 0.5, [[30, 36], [56, 59], [68, 71], [78, 81], [91, 94]]);
    for (const x of [50, 65, 75, 87]) wall([x, 40], [x, 60], 0.5);
    text(25, 50, 12, "STOCKROOM 101");
    text(57.5, 50, 11, "OFFICE 104");
    text(70, 50, 10, "IDF 105");
    text(81, 50, 10, "RR 102");
    text(93.5, 50, 10, "BREAK 106");
    text(23, 58, 9, "REAR EXIT 103", false);
    text(50, 22, 18, "SALES FLOOR 100");
    text(48, 3, 10, "ENTRY 100");
    text(90, 30, 10, "CHECKOUT");
    text(50, -12, 20, "MAPLE AND PINE OUTFITTERS  -  FLOOR PLAN");
    text(50, -16, 11, "SCALE: 1/8\" = 1'-0\". Made up for testing Plot. Not a real store.", false);
  } else {
    width(2);
    box(150, 170, 250, 230, 1);
    text(200, 200, 16, "STORE (SEE FLOOR PLAN)");
    width(0.8);
    box(60, 20, 340, 150, 0.5);
    for (let x = 80; x <= 320; x += 10) line([x, 40], [x, 58]);
    for (let x = 80; x <= 320; x += 10) line([x, 112], [x, 130]);
    text(140, 85, 16, "PARKING");
    box(198, 83, 202, 87, 0.3);
    text(200, 93, 10, "LIGHT POLE");
    text(200, 0, 12, "MAPLE AVENUE");
    text(200, -24, 20, "MAPLE AND PINE OUTFITTERS  -  SITE PLAN");
    text(200, -34, 11, "SCALE: 1\" = 20'-0\". Made up for testing Plot. Not a real site.", false);
  }
  return ops.join("\n");
}

/** The store and its site as one PDF's text. */
export function plan() {
  return pdfOf([page("store"), page("site")], W, H);
}

if (process.argv[1]?.endsWith("bughunt-27-plan.mjs")) {
  const out = process.argv[2] ?? ".";
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "maple-pine.pdf"), plan());
  console.log("wrote maple-pine.pdf to", out);
}
