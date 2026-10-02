// Camera typicals in the review set (review.mjs): one whole-column region per
// Schneider camera typical in the four jobs, Schneider's crop beside Plot's,
// lined up on the title (its center and baseline). Rows: job, PDF page,
// typical code, title anchor on the page (pt), column crop (pt). Measured
// with PyMuPDF from each job's camera detail sheets.

/** PDFs under SCHNEIDER_DIR (the references/schneider folder), by job. */
export const CAMERA_PDFS = {
  rc: "Rockefeller Center Hotel/SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf",
  "550": "550 Madison/550 Madison - Security Shop Drawing Submittal Rev2 - 2021-04-28 - 77 pages.pdf",
  col: "Columbia University/Columbia Site O - Security Shop Drawings Rev4 - 2024-03-01 - 68 pages.pdf",
  gx: "Project Galaxy - 310 Hudson/Galaxy Core and Shell - Combined Rev3 - 2023-04-26 - 158 pages.pdf",
};

const JOB = { rc: "Rock Center SE-011", "550": "550 Madison", col: "Columbia Site O", gx: "Galaxy Core and Shell" };

const ART = "Camera and mount art is the maker's own vector line work: Axis parts lifted from Axis's public dimension-drawing PDFs (scripts/typical-gen/extract-camera-art.py), Hanwha parts drawn from the size Schneider prints; Schneider pasted raster crops. So the shapes differ in detail and the scale is one per view.";
const CALLOUTS = "Callout words are Schneider's; their spots are chosen by the collision-free placer (words beside the drawing, leaders that cross no words), so they sit a little off Schneider's.";
const WIRING = "The wiring column uses SE-011's N1 boxes, plugs, label box and code tags for every job, so the boxes of 550 Madison, Columbia and Galaxy (other sizes, \"8-pin Modular Jack\" and \"RJ45 Connector\" arrows) read the SE-011 way.";
// Rock Center and Columbia are lifted scenes (scripts/typical-gen/lift-scene.py): only these stay different.
const LIFTED = "Lifted from Schneider's PDF by construction (scripts/typical-gen/lift-scene.py): every path and word of his column in place, the pattern hatches as vector line work at his pitch and phase; only the device rasters are replaced and the revision clouds and deltas left off.";
const LIFT_ART = "Device art: the maker's crisp vector drawing of the device and view Schneider pictured (Axis dimension drawings), fitted to the ink bounds of his raster, so outline, size and position are his. Where his picture is the P3265-LV dome (P1, P2, P3, P5, whatever the key names) the P3265-LV is drawn; R1 is the P4705-PLVE front view with both domes. The TQ5001-E wall mount (P3) and the Q2 P3265-LVE have no matching maker view and are his picture traced to line work.";
const LIFT_FONTS = "Fonts: Carlito for Calibri, Liberation Sans for Arial (metric twins), so glyph edges differ by under a pixel at 300 dpi.";
const LIFT_CLOUDS = "Columbia's revision clouds and delta 4 are job revision marks and are left off (needs Isaiah's sign-off).";
// Galaxy: lifted too (scene-regions/gx.json); its columns run rule to rule.
const GX_ART = "Device art: where Axis's own vector drawing matches Schneider's picture (N1 mount, the soffit and wall side views N6 to N9 and N16, the N12 to N14 pendant, arm and corner kits) it fills his ink box; where it does not (his generic dome picture on N1, N2, N4, N5, N10, N11, N12, N13, N17; the N3 dome and gang box plate; O1's sensor, accessory and main unit) his picture is redrawn as filled vector regions per gray band, so outline, size, shading and paint order are his.";
const GX_MARKS = "Revision clouds and deltas (N5, N6, N8, N10, N12, N13, N14, O1, N16) are job revision marks and are left off, per the rulings.";
const RENDER = "Schneider's CAD export stacks each line several times, so his crop looks heavier on screen; widths are the same in print.";

const ROWS = [
  ["rc", 95, "N2", [846.04, 34.51], [576, 22, 1111.6, 782]],
  ["rc", 96, "N3", [215.99, 34.51], [58, 22, 360, 782]],
  ["rc", 96, "P1", [623.26, 34.51], [360, 22, 886.5, 782]],
  ["rc", 97, "P2", [274.47, 34.51], [58, 22, 477, 782]],
  ["rc", 97, "P3", [652.49, 34.51], [477, 22, 828, 782]],
  ["rc", 97, "P4", [972.03, 34.51], [828, 22, 1112, 782]],
  ["rc", 98, "Q1", [224.99, 34.51], [58, 22, 378, 782]],
  ["rc", 98, "Q2", [522.02, 34.51], [378, 22, 666, 782]],
  ["rc", 98, "O1", [855.07, 34.51], [666, 22, 1044, 782]],
  ["rc", 99, "P5", [224.96, 34.51], [58, 22, 378, 782]],
  ["rc", 99, "R1", [522.02, 34.51], [378, 22, 666, 782]],
  ["550", 66, "N1", [207.05, 28.26], [54, 18, 360, 774], [936, 18, 1119.6, 774]],
  ["550", 66, "N2", [498.65, 28.26], [360, 18, 648, 774], [936, 18, 1119.6, 774]],
  ["550", 66, "N3", [791.99, 28.26], [648, 18, 936, 774], [936, 18, 1119.6, 774]],
  ["550", 67, "N4", [216.05, 28.26], [54, 18, 360, 774], [936, 18, 1119.6, 774]],
  ["550", 67, "N5", [504.05, 28.26], [360, 18, 648, 774], [936, 18, 1119.6, 774]],
  ["550", 67, "O1", [784.81, 28.26], [648, 18, 936, 774], [936, 18, 1119.6, 774]],
  ["550", 68, "O2", [205.21, 28.26], [54, 18, 360, 774], [936, 18, 1119.6, 774]],
  ["550", 68, "O3", [504.04, 28.26], [360, 18, 648, 774], [936, 18, 1119.6, 774]],
  ["550", 68, "O4", [792.01, 28.26], [648, 18, 936, 774], [936, 18, 1119.6, 774]],
  ["550", 69, "P1", [198.00, 28.26], [54, 18, 345.6, 774], [921.6, 18, 1119.6, 774]],
  ["550", 69, "P2", [489.60, 28.26], [345.6, 18, 633.6, 774], [921.6, 18, 1119.6, 774]],
  ["550", 69, "Q1", [777.69, 28.26], [633.6, 18, 921.6, 774], [921.6, 18, 1119.6, 774]],
  ["550", 70, "Q2", [198.01, 28.26], [54, 18, 345.6, 774], [939.6, 18, 1119.6, 774]],
  ["550", 70, "R1", [498.63, 28.26], [345.6, 18, 651.6, 774], [939.6, 18, 1119.6, 774]],
  ["550", 70, "S1", [795.63, 28.26], [651.6, 18, 939.6, 774], [939.6, 18, 1119.6, 774]],
  ["550", 71, "E1", [207.00, 28.26], [54, 18, 360, 774], [936, 18, 1119.6, 774]],
  ["550", 71, "E2", [504.01, 28.26], [360, 18, 648, 774], [936, 18, 1119.6, 774]],
  ["550", 71, "Q3", [792.09, 28.26], [648, 18, 936, 774], [936, 18, 1119.6, 774]],
  ["550", 72, "N6", [198.05, 28.26], [54, 18, 345.6, 774], [941, 18, 1119.6, 774]],
  ["550", 72, "N7", [489.61, 28.26], [345.6, 18, 637.2, 774], [941, 18, 1119.6, 774]],
  ["col", 67, "N1", [187.35, 41.88], [58, 22, 320.3, 782]],
  ["col", 67, "N2", [453.64, 41.88], [320.3, 22, 590.4, 782]],
  ["col", 67, "N3", [720.04, 41.88], [590.4, 22, 853.2, 782]],
  ["col", 67, "O1", [987.9, 35.88], [853.2, 22, 1112, 782]],
  ["col", 68, "O2", [201.04, 41.88], [58, 22, 363.4, 782]],
  ["gx", 146, "N1", [314.99, 34.51], [58, 22, 576.3, 782]],
  ["gx", 146, "N2", [778.53, 34.51], [575.7, 22, 1112, 782]],
  ["gx", 147, "N3", [205.02, 34.51], [58, 22, 360.3, 782]],
  ["gx", 147, "N4", [490.5, 34.51], [359.7, 22, 630.5, 782]],
  ["gx", 147, "N5", [774.04, 34.51], [629.9, 22, 918.3, 782]],
  ["gx", 148, "N6", [196.07, 34.51], [58, 22, 322.4, 782]],
  ["gx", 148, "N7", [452.58, 34.51], [321.8, 22, 596.9, 782]],
  ["gx", 148, "N8", [727.12, 34.51], [596.3, 22, 857.5, 782]],
  ["gx", 148, "N9", [981.06, 34.51], [856.9, 22, 1112, 782]],
  ["gx", 149, "N10", [170.27, 34.51], [58, 22, 316.8, 782]],
  ["gx", 149, "N11", [454.48, 34.78], [316.2, 22, 609.8, 782]],
  ["gx", 149, "N12", [729.02, 34.78], [609.2, 22, 912.6, 782]],
  ["gx", 150, "N13", [202.46, 34.51], [58, 22, 351.7, 782]],
  ["gx", 150, "N14", [463.34, 34.51], [351.1, 22, 638.2, 782]],
  ["gx", 150, "O1", [744.79, 34.51], [637.6, 22, 875.3, 782]],
  ["gx", 150, "N16", [1003.53, 34.51], [874.7, 22, 1112, 782]],
  ["gx", 151, "N17", [203.58, 34.51], [58, 22, 360.3, 782]],

];

export const CAMERA_REVIEW = ROWS.map(([job, page, code, s, rect]) => ({
  pdf: { rc: "se011", "550": "madison", col: "columbia", gx: "galaxy" }[job],
  page,
  job: `${job}-${code}`,
  name: `cam-${job}-${code.toLowerCase()}`,
  title: `${JOB[job]} Camera Type ${code}, whole detail`,
  rect,
  s,
  ours: { tag: "title", at: "anchor" },
  changed: job === "rc" || job === "col" || job === "gx" ? LIFTED : "New: generated from data (camera, mounts, mounting views, chain) instead of copied.",
  justified: job === "rc" ? [LIFT_ART, LIFT_FONTS] : job === "col" ? [LIFT_FONTS, LIFT_CLOUDS] : job === "gx" ? [GX_ART, LIFT_FONTS, GX_MARKS] : [ART, CALLOUTS, WIRING, RENDER],
}));

// 550 Madison is lifted too (scene-regions/550.json): each column with its sheet's numbered "Notes:" column set
// to its right (`notes`: that column's rect on the page; review.mjs crops both and sets them side by side).
const LIFT_550_ART = "Device art: 550 Madison draws most devices as vector line work, kept as his. His Hanwha pictures (P1, P2, Q1, Q2, Q3) have no maker vector drawing in his pose and are his pictures traced to line work in his outline box.";
const LIFT_550_FONTS = "Fonts: 550 Madison sets every word in Verdana; Plot draws and prints it in DejaVu Sans (Bitstream Vera's heir), each run scaled to the width his Verdana set (needs Isaiah's approval of the substitute).";
const LIFT_550_NOTES = "The sheet's numbered Notes column stands right of each column, so \"See Note 2\" and \"See Note 3\" resolve; R1 and S1's revision cloud and delta 2 are left off.";
for (const r of CAMERA_REVIEW) {
  if (!r.job.startsWith("550-")) continue;
  const row = ROWS.find(([job, , code]) => job === "550" && `550-${code}` === r.job);
  Object.assign(r, { notes: row[5], changed: LIFTED, justified: [LIFT_550_ART, LIFT_550_FONTS, LIFT_550_NOTES] });
}
