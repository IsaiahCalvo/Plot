// Bughunt 26's test building: a made-up three-storey office with a riser closet stacked on every
// floor, an elevator and a parking lot with one light pole. One plain vector PDF, a page per floor,
// drawn at 1/8" = 1'-0" on a 36" x 24" sheet.
//   node scripts/bughunt-26-plan.mjs <out dir>
// Feet: the building runs 0 to 120 east and 0 to 60 north; the lot sits south of it (y < 0), on floor 1 only.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export const FT = 9;
export const W = 2592;
export const H = 1728;
export const X0 = 750;
export const Y0 = 620;

function floorPage(floor) {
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
  const n = (room) => `${floor}${String(room).padStart(2, "0")}`;
  width(2.4);
  box(0, 0, 120, 60, 0.67, floor === 1 ? { s: [[54, 62]], e: [[27, 33]] } : {});
  width(1.4);
  // The core, the same on every floor: elevator, stair and the riser closet stacked over each other.
  box(48, 34, 58, 44, 0.5, { s: [[2, 7]] });
  text(53, 39, 10, "ELEV 1");
  box(58, 34, 72, 50, 0.5, { s: [[2, 5]] });
  text(65, 42, 10, "STAIR 2");
  box(72, 34, 82, 44, 0.5, { s: [[1, 4]] });
  text(77, 39, 9, floor === 1 ? `MDF ${n(10)}` : `IDF ${n(10)}`);
  text(60, 30, 14, `CORRIDOR ${n(1)}`);
  if (floor === 1) {
    box(50, 0, 66, 10, 0.5, { n: [[4, 10]] });
    text(58, 5, 11, "LOBBY 100");
  }
  [[0, 24, 2], [24, 48, 3], [72, 96, 4], [96, 120, 5]].forEach(([a, b, room]) => {
    if (floor === 1 && room === 4) return;
    box(a, 0, b, 26, 0.5, { n: [[3, 6]] });
    text((a + b) / 2, 13, 12, `OFFICE ${n(room)}`);
  });
  if (floor === 1) {
    box(72, 0, 96, 26, 0.5, { n: [[3, 6]] });
    text(84, 13, 12, "SUITE 104");
  }
  box(0, 34, 48, 60, 0.5, { s: [[20, 24]] });
  text(24, 47, 12, floor === 2 ? "SERVER ROOM 206" : `OPEN OFFICE ${n(6)}`);
  box(82, 34, 120, 60, 0.5, { s: [[4, 8]] });
  text(101, 47, 12, `CONFERENCE ${n(7)}`);
  if (floor === 1) {
    width(0.8);
    for (let x = 10; x <= 110; x += 10) line([x, -14], [x, -22]);
    for (let x = 10; x <= 110; x += 10) line([x, -30], [x, -38]);
    text(60, -26, 16, "PARKING");
    box(89, -26, 91, -24, 0.3);
    text(90, -22, 10, "LIGHT POLE");
  }
  text(60, -50, 20, `HARBOR POINT OFFICES  -  FLOOR ${floor} PLAN`);
  text(60, -54, 11, "SCALE: 1/8\" = 1'-0\". Made up for testing Plot. Not a real building.", false);
  return ops.join("\n");
}

export function plan() {
  const pages = [1, 2, 3].map(floorPage);
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`];
  const fonts = 3 + pages.length * 2;
  pages.forEach((content, i) => {
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${fonts} 0 R /F2 ${fonts + 1} 0 R >> >> >>`);
    objects.push(`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`);
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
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

if (process.argv[1]?.endsWith("bughunt-26-plan.mjs")) {
  const out = process.argv[2] ?? ".";
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "harbor-point.pdf"), plan());
  console.log("wrote harbor-point.pdf to", out);
}
