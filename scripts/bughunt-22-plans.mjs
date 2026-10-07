// Bughunt 22's test building: a made-up mid-rise apartment block, one plain vector PDF per level,
// drawn at 1/4" = 1'-0" on a 42" x 30" sheet (as scripts/demo/make-floor-plan.mjs draws its office).
//   node scripts/bughunt-22-plans.mjs <out dir>
// Levels: P2, P1 (garage), 1 (lobby, package room, MDF), 2 to 7 (apartments), 8 (amenity), R (roof).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const FT = 18;
const W = 3024;
const H = 2160;
const X0 = 600;
const Y0 = 520;

function plan(level) {
  const ops = [];
  const p = (x, y) => [X0 + x * FT, Y0 + y * FT];
  const f = (n) => (Math.round(n * 100) / 100).toString();
  const line = (a, b) => ops.push(`${f(p(...a)[0])} ${f(p(...a)[1])} m ${f(p(...b)[0])} ${f(p(...b)[1])} l S`);
  const width = (w) => ops.push(`${w} w`);
  const text = (x, y, size, s, bold = true) => {
    const [px, py] = p(x, y);
    ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${f(px - (s.length * size * 0.55) / 2)} ${f(py - size / 3)} Td (${s}) Tj ET`);
  };
  // A wall with gaps [from, to] along it (feet from its first point).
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
  const box = (x0, y0, x1, y1, t = 0.4, gaps = {}) => {
    wall([x0, y0], [x1, y0], t, gaps.s ?? []);
    wall([x1, y0], [x1, y1], t, gaps.e ?? []);
    wall([x1, y1], [x0, y1], t, gaps.n ?? []);
    wall([x0, y1], [x0, y0], t, gaps.w ?? []);
  };
  const stairs = (x0, y0, name) => {
    box(x0, y0, x0 + 10, y0 + 18, 0.67, { s: [[3, 6]] });
    width(0.6);
    for (let y = y0 + 4; y < y0 + 16; y += 1) line([x0 + 1, y], [x0 + 9, y]);
    width(1.4);
    text(x0 + 5, y0 + 20, 14, name);
  };
  const garage = level.startsWith("P");
  const roof = level === "R";
  width(2.4);
  box(0, 0, 100, 60, 0.67, garage ? { s: level === "P1" ? [[40, 64]] : [] } : roof ? {} : { s: level === "1" ? [[46, 54]] : [] });
  width(1.4);
  stairs(2, 40, "STAIR A");
  stairs(88, 2, "STAIR B");
  box(44, 40, 54, 50, 0.67, { s: [[3, 7]] });
  text(49, 45, 14, "ELEV");
  if (garage) {
    width(1);
    for (let x = 20; x < 100; x += 20) for (const y of [15, 35]) box(x - 1, y - 1, x + 1, y + 1, 0.2);
    for (let x = 22; x < 86; x += 9) line([x, 2], [x, 12]);
    if (level === "P1") text(52, 4, 18, "RAMP UP");
    box(40, 30, 58, 40, 0.4, { s: [[7, 10]] });
    text(49, 33, 16, `ELEV LOBBY ${level}00`);
    text(70, 25, 20, "PARKING");
  } else if (level === "1") {
    box(36, 0, 64, 8, 0.4, { n: [[12, 16]] });
    text(50, 4, 16, "VESTIBULE 100");
    text(50, 20, 22, "LOBBY 101");
    box(64, 8, 86, 30, 0.4, { w: [[4, 8]] });
    text(75, 19, 16, "PACKAGE ROOM 102");
    box(14, 8, 36, 30, 0.4, { e: [[4, 8]] });
    text(25, 19, 16, "LEASING 103");
    box(14, 30, 28, 40, 0.4, { e: [[2, 5]] });
    text(21, 35, 16, "MDF 110");
    box(64, 40, 80, 58, 0.4, { w: [[2, 5]] });
    text(72, 49, 16, "MAIL 104");
  } else if (roof) {
    width(1);
    box(30, 20, 60, 34, 0.4);
    text(45, 27, 18, "MECHANICAL UNITS");
    text(50, 10, 22, "ROOF");
  } else if (level === "8") {
    box(14, 2, 44, 30, 0.4, { n: [[10, 14]] });
    text(29, 16, 18, "FITNESS 801");
    box(56, 30, 86, 58, 0.4, { s: [[10, 14]] });
    text(71, 44, 18, "LOUNGE 802");
    box(14, 30, 28, 40, 0.4, { e: [[2, 5]] });
    text(21, 35, 16, "STOR 810");
    text(60, 16, 18, "ROOF DECK ACCESS 803");
  } else {
    // Apartments either side of a 6' corridor at y 27 to 33.
    wall([12, 27], [86, 27], 0.4, [[6, 9], [24, 27], [42, 45], [60, 63]]);
    wall([12, 33], [44, 33], 0.4, [[6, 9], [22, 25]]);
    wall([54, 33], [86, 33], 0.4, [[6, 9], [22, 25]]);
    for (const x of [30, 48, 66]) wall([x, 0], [x, 27], 0.4);
    for (const x of [28, 70]) wall([x, 33], [x, 60], 0.4);
    const n = (k) => `${level}${String(k).padStart(2, "0")}`;
    [[21, 14], [39, 14], [57, 14], [76, 14], [20, 46], [36, 54], [62, 54], [78, 46]].forEach(([x, y], i) => text(x, y, 16, `APT ${n(i + 1)}`));
    if (["3", "5", "7"].includes(level)) {
      box(14, 33, 28, 40, 0.4, { e: [[2, 5]] });
      text(21, 36, 16, `IDF ${level}10`);
    }
  }
  width(0.8);
  line([0, 66], [100, 66]);
  for (const x of [0, 100]) line([x, 64], [x, 68]);
  text(50, 68, 22, "100'-0\"", false);
  const title = level === "R" ? "ROOF PLAN" : level.startsWith("P") ? `LEVEL ${level} PARKING PLAN` : `LEVEL ${level} PLAN`;
  text(50, -10, 30, `MIDRISE APARTMENTS  -  ${title}`);
  text(50, -14, 16, "SCALE: 1/4\" = 1'-0\". Made up for testing Plot. Not a real building.", false);
  const content = ops.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, "0")} 00000 n \n`;
  return `${pdf}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}

const out = process.argv[2] ?? ".";
mkdirSync(out, { recursive: true });
for (const level of ["P2", "P1", "1", "2", "3", "4", "5", "6", "7", "8", "R"]) writeFileSync(path.join(out, `level-${level}.pdf`), plan(level));
console.log("wrote 11 plans to", out);
