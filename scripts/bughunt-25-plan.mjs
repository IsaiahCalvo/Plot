// Bughunt 25's test building: a made-up one-storey school wing with its parking lot, fence and
// vehicle gate, one plain vector PDF drawn at 1/8" = 1'-0" on a 36" x 24" sheet.
//   node scripts/bughunt-25-plan.mjs <out dir>
// Feet: the wing runs 0 to 150 east and 0 to 60 north; the lot and fence sit south of it (y < 0).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export const FT = 9;
export const W = 2592;
export const H = 1728;
export const X0 = 560;
export const Y0 = 620;

function plan() {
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
  width(2.4);
  // The shell: the entry in the south face by the office, an exit at the corridor's east end.
  box(0, 0, 150, 60, 0.67, { s: [[12, 18]], e: [[27, 33]] });
  width(1.4);
  box(8, 0, 22, 8, 0.5, { n: [[4, 8]] });
  text(15, 4, 11, "VESTIBULE 100");
  box(22, 0, 44, 26, 0.5, { w: [[10, 13]], n: [[3, 6]] });
  text(33, 14, 12, "MAIN OFFICE 101");
  [[44, 74, "102"], [74, 104, "104"], [104, 134, "106"]].forEach(([a, b, n]) => {
    box(a, 0, b, 26, 0.5, { n: [[3, 6]] });
    text((a + b) / 2, 13, 13, `CLASSROOM ${n}`);
  });
  box(134, 0, 150, 26, 0.5, { n: [[3, 6]] });
  text(142, 13, 11, "STAIR");
  box(0, 34, 12, 46, 0.5, { e: [[1, 4]] });
  text(6, 40, 10, "MDF 120");
  box(12, 34, 44, 60, 0.5, { s: [[4, 8]] });
  text(28, 47, 13, "LIBRARY 121");
  [[44, 74, "122"], [74, 104, "124"], [116, 150, "126"]].forEach(([a, b, n]) => {
    box(a, 34, b, 60, 0.5, { s: [[3, 6]] });
    text((a + b) / 2, 47, 13, `CLASSROOM ${n}`);
  });
  box(104, 34, 116, 46, 0.5, { s: [[1, 4]] });
  text(110, 40, 10, "IDF 140");
  text(75, 30, 14, "CORRIDOR 110");
  // The site: a parking lot, a fence with a slide gate, a light pole.
  width(0.8);
  for (let x = 10; x <= 130; x += 10) line([x, -14], [x, -22]);
  for (let x = 10; x <= 130; x += 10) line([x, -30], [x, -38]);
  text(70, -26, 16, "PARKING");
  width(1.6);
  wall([-10, -48], [160, -48], 0.3, [[60, 84]]);
  wall([-10, -48], [-10, 60], 0.3);
  wall([160, -48], [160, 60], 0.3);
  text(72, -51, 12, "VEHICLE SLIDE GATE");
  text(30, -51, 10, "CHAIN LINK FENCE", false);
  box(118, -26, 120, -24, 0.3);
  text(119, -22, 10, "LIGHT POLE");
  width(0.8);
  line([0, 66], [150, 66]);
  for (const x of [0, 150]) line([x, 64], [x, 68]);
  text(75, 68, 14, "150'-0\"", false);
  text(75, -58, 20, "ELM STREET ELEMENTARY  -  NORTH WING PLAN");
  text(75, -62, 11, "SCALE: 1/8\" = 1'-0\". Made up for testing Plot. Not a real building.", false);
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

if (process.argv[1]?.endsWith("bughunt-25-plan.mjs")) {
  const out = process.argv[2] ?? ".";
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "north-wing.pdf"), plan());
  console.log("wrote north-wing.pdf to", out);
}
