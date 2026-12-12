// Hatch v2 on paper (docs/ui/hatch-v2/README.md): a floor plan with a room of Walls, a desk
// drawn as four loose Lines with a round column (a Circle) inside, a bay closed by an Arc,
// and a site box of Polylines; each area hatched by a click spot, as the Hatch tool does,
// then a sampler of all 24 patterns. Issues the PDF and draws it with poppler.
//   node scripts/hatch-v2-proof.mjs <out dir> [--dpi 110]
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const argv = process.argv.slice(2);
const out = path.resolve(argv[0] ?? "docs/ui/hatch-v2");
const dpi = argv.includes("--dpi") ? argv[argv.indexOf("--dpi") + 1] : "110";
mkdirSync(out, { recursive: true });

const { applyAction, createProject, findSheet, renderIssuePdf } = await import("../src/document/index.ts");
const { HATCH_PATTERNS, paperFactor } = await import("../src/document/hatch.ts");
const apply = (doc, ...actions) => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const P = (xIn, yIn) => ({ xIn, yIn });
const S = "B1";
const hatch = (at, pattern, color, scale = 0.5, angleDeg = 0) => ({ type: "drawHatch", sheetId: S, at, fillStyle: { kind: "hatch", pattern, color, scale, angleDeg } });

let doc = apply(createProject({ name: "Hatch v2" }), { type: "createSheet", section: "B", buildingFloor: 1 });
doc = apply(
  doc,
  // A room of Walls with a door, and a closet wall inside it.
  { type: "drawWalls", sheetId: S, points: [P(1, 1), P(7, 1), P(7, 5), P(1, 5)], closed: true, thicknessIn: 0.12 },
  { type: "drawWalls", sheetId: S, points: [P(5, 1), P(5, 2.6), P(7, 2.6)], thicknessIn: 0.08 },
  // A desk of four loose Lines that overshoot, a round column inside.
  { type: "drawLine", sheetId: S, a: P(1.8, 3), b: P(4.4, 3) },
  { type: "drawLine", sheetId: S, a: P(4.3, 2.9), b: P(4.3, 4.4) },
  { type: "drawLine", sheetId: S, a: P(4.4, 4.3), b: P(1.8, 4.3) },
  { type: "drawLine", sheetId: S, a: P(1.9, 4.4), b: P(1.9, 2.9) },
  { type: "drawCircle", sheetId: S, construction: "radius", points: [P(3.1, 3.65), P(3.4, 3.65)] },
  // A bay: a straight side closed by an Arc.
  { type: "drawLine", sheetId: S, a: P(8.5, 1.5), b: P(8.5, 4.5) },
  { type: "drawArc", sheetId: S, construction: "3point", points: [P(8.5, 1.5), P(10, 3), P(8.5, 4.5)] },
  // A site box drawn as a Polyline, crossed by a path.
  { type: "drawPolygon", sheetId: S, points: [P(10.8, 1), P(15, 1), P(15, 5), P(10.8, 5)] },
  { type: "drawLine", sheetId: S, a: P(10.6, 3.2), b: P(15.2, 2.4) },
);
doc = apply(
  doc,
  hatch(P(2, 1.5), "AR-CONC", "#555555", 0.03),
  hatch(P(3, 3.2), "ANSI31", "#1e6fd9"),
  hatch(P(3.1, 3.65), "NET3", "#d32f2f", 0.4),
  hatch(P(6, 2), "BRICK", "#7a4fb5", 0.4),
  hatch(P(9, 3), "DASH", "#2e9e4f", 0.5, 30),
  hatch(P(12, 1.5), "GRASS", "#2e9e4f", 0.5),
  hatch(P(12, 4.5), "ZIGZAG", "#ef7d22", 0.5),
);
// The sampler: one square per pattern, hatched by a click in its middle.
HATCH_PATTERNS.forEach((pattern, i) => {
  const x = 1 + (i % 8) * 1.8;
  const y = 6 + Math.floor(i / 8) * 1.5;
  doc = apply(doc, { type: "drawRectangle", sheetId: S, a: P(x, y), b: P(x + 1.4, y + 1.1) }, hatch(P(x + 0.7, y + 0.55), pattern.name, "#000000", Math.round(0.5 * paperFactor(pattern.name) * 1000) / 1000));
  doc = apply(doc, { type: "drawText", sheetId: S, origin: P(x, y + 1.12), widthIn: 1.6, heightIn: 0.2, text: `${pattern.name} ${pattern.label}`, background: "none" });
});
const regions = findSheet(doc, S).shapes.filter((s) => s.geom.kind === "polyline" && s.geom.region === "hatch");
console.log(`${regions.length} hatch regions, ${regions.filter((r) => r.geom.holes).length} with islands`);
const pdf = await renderIssuePdf(doc);
const file = path.join(os.tmpdir(), "hatch-v2-issued.pdf");
writeFileSync(file, pdf);
execFileSync("pdftoppm", ["-png", "-r", dpi, "-f", "1", "-l", "1", "-singlefile", file, path.join(out, "pdf-page")]);
// Close-ups at 220 dpi: the hatched areas, then the 24 patterns.
const crop = (name, x, y, w, h) =>
  execFileSync("pdftoppm", ["-png", "-r", "220", "-f", "1", "-l", "1", "-x", String(x), "-y", String(y), "-W", String(w), "-H", String(h), "-singlefile", file, path.join(out, name)]);
crop("pdf-areas", 240, 110, 1520, 500);
crop("pdf-patterns", 240, 640, 1520, 490);
console.log(`wrote ${path.join(out, "pdf-page.png")}, pdf-areas.png and pdf-patterns.png`);
