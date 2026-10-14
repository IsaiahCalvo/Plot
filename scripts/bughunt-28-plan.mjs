// Bughunt 28's test campus: a made-up two-building campus with a guard booth and a vehicle gate.
// One plain vector PDF on a 36" x 24" sheet: page 1 the site at 1" = 40'-0", page 2 the Admin
// Building (100 x 60 ft) and page 3 the Warehouse (120 x 80 ft), both at 1/8" = 1'-0".
//   node scripts/bughunt-28-plan.mjs <out dir>
// Site feet: 0 to 900 east, 0 to 500 north. Each building's feet from its own south-west corner.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pdfOf } from "./bughunt-27-pdf.mjs";

export const W = 2592;
export const H = 1728;
/** Each page's points per foot and where its 0,0 sits, in PDF points from the page's bottom left. */
export const PAGES = { site: { FT: 1.8, X0: 486, Y0: 380 }, admin: { FT: 9, X0: 850, Y0: 600 }, warehouse: { FT: 9, X0: 760, Y0: 500 } };
/** Where each building sits on the site, in site feet (south-west corner, width, depth). */
export const ON_SITE = { admin: [150, 250, 100, 60], warehouse: [550, 230, 120, 80], booth: [420, 40, 12, 10] };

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
  if (kind === "site") {
    width(2);
    for (const [name, [x, y, w, d]] of Object.entries(ON_SITE)) {
      box(x, y, x + w, y + d, name === "booth" ? 0.6 : 1.2);
      text(x + w / 2, y + d / 2, name === "booth" ? 7 : 14, name === "admin" ? "ADMIN BUILDING (SEE B02)" : name === "warehouse" ? "WAREHOUSE (SEE B03)" : "GUARD", name !== "booth");
    }
    width(0.8);
    // The fence along the road with the vehicle gate at x 440 to 470, the drive up to the lot.
    line([0, 30], [440, 30]);
    line([470, 30], [900, 30]);
    text(455, 22, 9, "VEHICLE GATE", false);
    line([440, 30], [440, 200]);
    line([470, 30], [470, 200]);
    box(300, 120, 800, 200, 0.4);
    text(550, 160, 14, "PARKING");
    text(450, 0, 12, "CAMPUS DRIVE");
    text(450, -40, 20, "RIVERBEND LOGISTICS CAMPUS  -  SITE PLAN");
    text(450, -60, 11, "SCALE: 1\" = 40'-0\". Made up for testing Plot. Not a real site.", false);
  } else if (kind === "admin") {
    width(2.4);
    box(0, 0, 100, 60, 0.67, { s: [[46, 54]], e: [[25, 29]] });
    width(1.4);
    wall([0, 40], [100, 40], 0.5, [[20, 23], [48, 51], [78, 81]]);
    for (const x of [35, 65, 88]) wall([x, 40], [x, 60], 0.5);
    text(17, 50, 12, "OFFICES 110");
    text(50, 50, 12, "CONFERENCE 112");
    text(76, 50, 12, "MDF 114");
    text(94, 50, 9, "ELEC 116");
    text(50, 20, 18, "LOBBY / OPEN OFFICE 100");
    text(50, -12, 20, "RIVERBEND LOGISTICS  -  ADMIN BUILDING FLOOR PLAN");
    text(50, -16, 11, "SCALE: 1/8\" = 1'-0\". Made up for testing Plot. Not a real building.", false);
  } else {
    width(2.4);
    box(0, 0, 120, 80, 0.67, { s: [[10, 14], [40, 56], [70, 86]], w: [[30, 34]] });
    width(1.4);
    wall([90, 60], [120, 60], 0.5, [[5, 8]]);
    wall([90, 60], [90, 80], 0.5);
    wall([105, 60], [105, 80], 0.5);
    text(97.5, 70, 10, "IDF 210");
    text(112.5, 70, 10, "OFFICE 212");
    text(50, 45, 18, "WAREHOUSE 200");
    text(48, 4, 9, "DOCK DOOR 1", false);
    text(78, 4, 9, "DOCK DOOR 2", false);
    text(60, -12, 20, "RIVERBEND LOGISTICS  -  WAREHOUSE FLOOR PLAN");
    text(60, -16, 11, "SCALE: 1/8\" = 1'-0\". Made up for testing Plot. Not a real building.", false);
  }
  return ops.join("\n");
}

/** The site and both buildings as one PDF's text. */
export function plan() {
  return pdfOf([page("site"), page("admin"), page("warehouse")], W, H);
}

if (process.argv[1]?.endsWith("bughunt-28-plan.mjs")) {
  const out = process.argv[2] ?? ".";
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "riverbend.pdf"), plan());
  console.log("wrote riverbend.pdf to", out);
}
