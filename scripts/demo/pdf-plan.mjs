// A tiny vector-PDF pen for the sample floor plans: walls as two faces with
// door gaps, door leaves with a quarter swing, room names, and a one-page PDF.
// Coordinates are plan feet from the building's south-west corner, y up.

export function planPen({ ftPt, x0, y0 }) {
  const ops = [];
  const p = (xFt, yFt) => [x0 + xFt * ftPt, y0 + yFt * ftPt];
  const fmt = (n) => (Math.round(n * 100) / 100).toString();
  const line = (a, b) => ops.push(`${fmt(a[0])} ${fmt(a[1])} m ${fmt(b[0])} ${fmt(b[1])} l S`);
  const width = (w) => ops.push(`${w} w`);
  const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const text = (xFt, yFt, size, s, bold = false) => {
    const [x, y] = p(xFt, yFt);
    const tw = s.length * size * 0.55;
    ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${fmt(x - tw / 2)} ${fmt(y - size / 3)} Td (${esc(s)}) Tj ET`);
  };

  // A wall is two parallel faces t feet apart. Gaps are [startFt, endFt]
  // measured along the wall from its first point.
  function wall(a, b, t, gaps = []) {
    const [ax, ay] = a;
    const [bx, by] = b;
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    const nx = -uy * (t / 2);
    const ny = ux * (t / 2);
    const cuts = [[0, 0], ...[...gaps].sort((g, h) => g[0] - h[0]), [len, len]];
    for (let i = 0; i < cuts.length - 1; i += 1) {
      const s = cuts[i][1];
      const e = cuts[i + 1][0];
      if (e - s <= 0.01) continue;
      for (const side of [1, -1]) {
        line(p(ax + ux * s + nx * side, ay + uy * s + ny * side), p(ax + ux * e + nx * side, ay + uy * e + ny * side));
      }
      for (const at of [s, e]) line(p(ax + ux * at + nx, ay + uy * at + ny), p(ax + ux * at - nx, ay + uy * at - ny));
    }
  }

  // A door leaf plus a quarter-circle swing, hinged at h: closed along
  // `along`, open toward `into` (unit vectors).
  function door(h, along, into, size = 3) {
    const [hx, hy] = h;
    width(0.7);
    line(p(hx, hy), p(hx + into[0] * size, hy + into[1] * size));
    let prev = [hx + along[0] * size, hy + along[1] * size];
    for (let i = 1; i <= 12; i += 1) {
      const a = (Math.PI / 2) * (i / 12);
      const pt = [hx + (along[0] * Math.cos(a) + into[0] * Math.sin(a)) * size, hy + (along[1] * Math.cos(a) + into[1] * Math.sin(a)) * size];
      line(p(prev[0], prev[1]), p(pt[0], pt[1]));
      prev = pt;
    }
  }

  // A window: three thin lines across the wall opening [s, e] on a straight wall.
  function window(a, b, t, s, e) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len;
    const uy = (b[1] - a[1]) / len;
    width(0.5);
    for (const k of [-0.5, 0, 0.5]) {
      const nx = -uy * t * k;
      const ny = ux * t * k;
      line(p(a[0] + ux * s + nx, a[1] + uy * s + ny), p(a[0] + ux * e + nx, a[1] + uy * e + ny));
    }
  }

  return { ops, p, line, width, text, wall, door, window };
}

/** One page, Helvetica and Helvetica-Bold, the content stream as given. */
export function onePagePdf(ops, widthPt, heightPt) {
  const content = ops.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt} ${heightPt}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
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
  return pdf;
}
