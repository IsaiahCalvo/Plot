// A dummy architect's floor plan for the hosted demo: a 120' x 80' office drawn
// at 1/4" = 1'-0" on a 42" x 30" sheet, written as a plain vector PDF.
import { writeFileSync } from "node:fs";

const FT = 18; // 1/4" = 1'-0": one foot is 0.25 in = 18 pt
const W = 3024; // 42 in
const H = 2160; // 30 in
const X0 = 432; // plan origin, bottom-left corner of the building, in pt
const Y0 = 360;
const ops = [];

const p = (xFt, yFt) => [X0 + xFt * FT, Y0 + yFt * FT];
const fmt = (n) => (Math.round(n * 100) / 100).toString();
const line = (a, b) => ops.push(`${fmt(a[0])} ${fmt(a[1])} m ${fmt(b[0])} ${fmt(b[1])} l S`);
const width = (w) => ops.push(`${w} w`);
const text = (xFt, yFt, size, s, bold = false) => {
  const [x, y] = p(xFt, yFt);
  const tw = s.length * size * 0.55;
  ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${fmt(x - tw / 2)} ${fmt(y - size / 3)} Td (${s}) Tj ET`);
};

// A wall is two parallel faces; t is the thickness in feet. Openings are
// [startFt, endFt] gaps measured along the wall from its first point.
function wall(a, b, t, gaps = []) {
  const [ax, ay] = a;
  const [bx, by] = b;
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const nx = -uy * (t / 2);
  const ny = ux * (t / 2);
  const cuts = [[0, 0], ...gaps.sort((g, h) => g[0] - h[0]), [len, len]];
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const s = cuts[i][1];
    const e = cuts[i + 1][0];
    if (e - s <= 0.01) continue;
    for (const side of [1, -1]) {
      line(p(ax + ux * s + nx * side, ay + uy * s + ny * side), p(ax + ux * e + nx * side, ay + uy * e + ny * side));
    }
    // cap each wall run so the faces read as one solid wall
    for (const at of [s, e]) {
      line(p(ax + ux * at + nx, ay + uy * at + ny), p(ax + ux * at - nx, ay + uy * at - ny));
    }
  }
}

// A 3' door: leaf plus a quarter-circle swing, hinged at h, opening toward dir.
function door(h, along, into, size = 3) {
  const [hx, hy] = h;
  const leaf = [hx + into[0] * size, hy + into[1] * size];
  width(0.8);
  line(p(hx, hy), p(leaf[0], leaf[1]));
  const steps = 12;
  let prev = [hx + along[0] * size, hy + along[1] * size];
  for (let i = 1; i <= steps; i += 1) {
    const a = (Math.PI / 2) * (i / steps);
    const pt = [hx + (along[0] * Math.cos(a) + into[0] * Math.sin(a)) * size, hy + (along[1] * Math.cos(a) + into[1] * Math.sin(a)) * size];
    line(p(prev[0], prev[1]), p(pt[0], pt[1]));
    prev = pt;
  }
}

width(2.4);
// Exterior shell, 8" walls, with the main entry on the south wall.
wall([0, 0], [120, 0], 0.67, [[52, 58]]);
wall([120, 0], [120, 80], 0.67);
wall([120, 80], [0, 80], 0.67);
wall([0, 80], [0, 0], 0.67);

width(1.4);
// Interior partitions, 4-7/8" studs.
const t = 0.4;
wall([40, 0], [40, 80], t, [[20, 23], [50, 53]]); // west offices / lobby line
wall([0, 20], [40, 20], t, [[30, 33]]);
wall([0, 40], [40, 40], t, [[30, 33]]);
wall([0, 60], [40, 60], t, [[30, 33]]);
wall([80, 0], [80, 34], t, [[24, 27]]); // lobby / conference
wall([80, 34], [120, 34], t, [[4, 7]]);
wall([40, 34], [66, 34], t);
wall([80, 56], [120, 56], t, [[4, 7]]); // break room
wall([80, 56], [80, 80], t, [[8, 11]]);
wall([96, 56], [96, 80], t, [[8, 11]]); // restrooms split
wall([66, 64], [80, 64], t, [[3, 6]]); // IDF closet
wall([66, 64], [66, 80], t);

// Doors, hinged at the jamb, swinging into the room.
door([40, 20], [0, 1], [-1, 0]);
door([40, 50], [0, 1], [-1, 0]);
door([30, 20], [1, 0], [0, 1]);
door([30, 40], [1, 0], [0, 1]);
door([30, 60], [1, 0], [0, 1]);
door([80, 24], [0, 1], [1, 0]);
door([84, 34], [1, 0], [0, 1]);
door([84, 56], [1, 0], [0, 1]);
door([80, 64], [0, 1], [1, 0]);
door([96, 64], [0, 1], [1, 0]);
door([69, 64], [1, 0], [0, 1]);

// Room names.
const rooms = [
  [20, 10, "OFFICE 101"], [20, 30, "OFFICE 102"], [20, 50, "OFFICE 103"], [20, 70, "OFFICE 104"],
  [60, 17, "LOBBY"], [60, 12, "RECEPTION"], [60, 52, "OPEN OFFICE"], [100, 17, "CONFERENCE 110"],
  [100, 45, "WORKROOM 111"], [88, 68, "RESTROOM"], [108, 68, "BREAK ROOM"], [73, 72, "IDF 120"],
];
for (const [x, y, name] of rooms) text(x, y, 20, name, true);

// Overall dimension along the top, the line calibration reads.
width(0.8);
line(p(0, 86), p(120, 86));
for (const x of [0, 120]) line(p(x, 84), p(x, 88));
text(60, 88, 22, "120'-0\"");
line(p(-6, 0), p(-6, 80));
for (const y of [0, 80]) line(p(-8, y), p(-4, y));

// Graphic scale bar and title.
width(1.2);
line(p(0, -5), p(32, -5));
for (let x = 0; x <= 32; x += 8) line(p(x, -6), p(x, -4));
for (const x of [0, 8, 16, 32]) text(x, -8, 14, `${x}'`);
text(16, -12, 18, "SCALE: 1/4\" = 1'-0\"", true);
text(90, -8, 30, "DEMO OFFICE  -  FIRST FLOOR PLAN", true);
text(90, -12, 16, "Sample drawing for trying Plot. Not a real building.");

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
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

const out = process.argv[2] ?? "demo-floor-plan.pdf";
writeFileSync(out, pdf);
console.log(out, Buffer.byteLength(pdf), "bytes; top wall runs", p(0, 0)[0] / 72, "->", p(120, 0)[0] / 72, "in");
