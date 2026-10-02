// A made-up one-story K-12 school for the live test site, drawn at
// 1/8" = 1'-0" on a 32" x 20" sheet as a plain black-and-white vector PDF.
//   node scripts/demo/make-school-plan.mjs <out.pdf> [ground|upper]
// "ground": classroom wing, offices, MDF, IDF, cafeteria, gym, exterior doors.
// "upper": the second floor of the two-story sample, classrooms over the wing.
// Plan feet: x east, y north, from the south-west corner. SCHOOL_ROOMS below
// is shared with make-site-jobs.ts so Devices land in the right rooms.
import { writeFileSync } from "node:fs";
import { onePagePdf, planPen } from "./pdf-plan.mjs";

export const SCHOOL = { ftPt: 9, x0: 72, y0: 270, widthPt: 2304, heightPt: 1440 };

const EXT = 0.67;
const INT = 0.4;

function ground(pen) {
  const { wall, door, window, text, width } = pen;
  width(2.2);
  // Exterior: classroom wing 0..150 x 0..74, east block 150..240 x 0..110.
  wall([0, 0], [240, 0], EXT, [[201, 209]]); // main entry pair on the south
  wall([240, 0], [240, 110], EXT, [[35, 41], [70, 76]]); // corridor end, gym exit
  wall([240, 110], [150, 110], EXT, [[60, 64]]); // kitchen service door, x 176..180
  wall([150, 110], [150, 74], EXT);
  wall([150, 74], [0, 74], EXT);
  wall([0, 74], [0, 0], EXT, [[32, 40]]); // west corridor exit
  for (let x = 5; x < 150; x += 30) {
    window([0, 0], [240, 0], EXT, x, x + 18);
    window([150, 74], [0, 74], EXT, 150 - x - 20, 150 - x - 2);
  }
  width(1.3);
  // The corridor, y 32..42, runs the whole length.
  wall([0, 32], [240, 32], INT, [[22, 25], [52, 55], [82, 85], [112, 115], [142, 145], [168, 171], [195, 215], [221, 224]]);
  wall([0, 42], [240, 42], INT, [[22, 25], [52, 55], [82, 85], [112, 115], [122, 125], [140, 143], [170, 176], [200, 206]]);
  // South classrooms 101-105 and north classrooms 106-109.
  for (const x of [30, 60, 90, 120, 150]) wall([x, 0], [x, 32], INT);
  for (const x of [30, 60, 90, 120]) wall([x, 42], [x, 74], INT);
  wall([132, 42], [132, 74], INT);
  wall([120, 58], [132, 58], INT);
  wall([150, 42], [150, 74], INT);
  // Office side: principal 150..175, main office 175..195, lobby 195..215, MDF and nurse 215..240.
  wall([175, 0], [175, 32], INT, [[20, 23]]);
  wall([195, 0], [195, 32], INT, [[24, 27]]);
  wall([215, 0], [215, 32], INT);
  wall([215, 16], [240, 16], INT);
  // Cafeteria 150..195 x 42..80, kitchen above it, gym 195..240 x 42..110.
  wall([150, 80], [195, 80], INT, [[20, 26]]);
  wall([195, 42], [195, 110], INT, [[20, 26]]);
  width(1);
  for (const x of [25, 55, 85, 115, 145]) door([x, 32], [-1, 0], [0, -1]);
  for (const x of [22, 52, 82, 112]) door([x, 42], [1, 0], [0, 1]);
  door([125, 42], [-1, 0], [0, 1]);
  door([140, 42], [1, 0], [0, 1]);
  door([171, 32], [-1, 0], [0, -1]);
  door([224, 32], [-1, 0], [0, -1]);
  door([175, 20], [0, 1], [-1, 0]);
  door([195, 24], [0, 1], [-1, 0]);
  door([201, 0], [1, 0], [0, 1], 4);
  door([209, 0], [-1, 0], [0, 1], 4);
  door([0, 34], [0, 1], [1, 0], 4);
  door([0, 42], [0, -1], [1, 0], 4);
  door([240, 35], [0, 1], [-1, 0], 3);
  door([240, 41], [0, -1], [-1, 0], 3);
  door([240, 70], [0, 1], [-1, 0], 3);
  door([240, 76], [0, -1], [-1, 0], 3);
  door([180, 110], [-1, 0], [0, -1], 4);
  door([170, 42], [1, 0], [0, 1], 3);
  door([176, 42], [-1, 0], [0, 1], 3);
  door([200, 42], [1, 0], [0, 1], 3);
  door([206, 42], [-1, 0], [0, 1], 3);
  const rooms = [
    [15, 16, "CLASSROOM 101"], [45, 16, "CLASSROOM 102"], [75, 16, "CLASSROOM 103"], [105, 16, "CLASSROOM 104"], [135, 16, "CLASSROOM 105"],
    [15, 58, "CLASSROOM 106"], [45, 58, "CLASSROOM 107"], [75, 58, "CLASSROOM 108"], [105, 58, "CLASSROOM 109"],
    [126, 50, "IDF 110"], [126, 66, "STOR."], [141, 58, "RESTROOMS"], [120, 37, "CORRIDOR"],
    [162, 16, "PRINCIPAL"], [185, 16, "MAIN OFFICE"], [205, 16, "LOBBY"], [227, 8, "MDF 120"], [227, 24, "NURSE"],
    [172, 61, "CAFETERIA"], [172, 95, "KITCHEN"], [217, 76, "GYMNASIUM"],
  ];
  for (const [x, y, name] of rooms) text(x, y, 15, name, true);
}

function upper(pen) {
  const { wall, door, window, text, width } = pen;
  width(2.2);
  wall([0, 0], [150, 0], EXT);
  wall([150, 0], [150, 74], EXT);
  wall([150, 74], [0, 74], EXT);
  wall([0, 74], [0, 0], EXT, [[32, 40]]);
  for (let x = 5; x < 150; x += 30) {
    window([0, 0], [150, 0], EXT, x, x + 18);
    window([150, 74], [0, 74], EXT, 150 - x - 20, 150 - x - 2);
  }
  width(1.3);
  wall([0, 32], [150, 32], INT, [[22, 25], [52, 55], [82, 85], [112, 115], [142, 145]]);
  wall([0, 42], [150, 42], INT, [[22, 25], [52, 55], [82, 85], [112, 115], [122, 125], [140, 143]]);
  for (const x of [30, 60, 90, 120]) wall([x, 0], [x, 32], INT);
  for (const x of [30, 60, 90, 120]) wall([x, 42], [x, 74], INT);
  wall([132, 42], [132, 74], INT);
  wall([120, 58], [132, 58], INT);
  width(1);
  for (const x of [25, 55, 85, 115, 145]) door([x, 32], [-1, 0], [0, -1]);
  for (const x of [22, 52, 82, 112]) door([x, 42], [1, 0], [0, 1]);
  door([125, 42], [-1, 0], [0, 1]);
  door([140, 42], [1, 0], [0, 1]);
  door([0, 34], [0, 1], [1, 0], 4);
  const rooms = [
    [15, 16, "CLASSROOM 201"], [45, 16, "CLASSROOM 202"], [75, 16, "SCIENCE LAB 203"], [105, 16, "CLASSROOM 204"], [135, 16, "LIBRARY 205"],
    [15, 58, "CLASSROOM 206"], [45, 58, "CLASSROOM 207"], [75, 58, "ART ROOM 208"], [105, 58, "MUSIC 209"],
    [126, 50, "IDF 210"], [126, 66, "STOR."], [141, 58, "RESTROOMS"], [75, 37, "CORRIDOR"], [15, 37, "STAIR"],
  ];
  for (const [x, y, name] of rooms) text(x, y, 15, name, true);
}

function frame(pen, title, widthFt, dimY) {
  const { line, width, text } = pen;
  width(0.8);
  line(pen.p(0, dimY), pen.p(widthFt, dimY));
  for (const x of [0, widthFt]) line(pen.p(x, dimY - 2), pen.p(x, dimY + 2));
  text(widthFt / 2, dimY + 3, 18, `${widthFt}'-0"`);
  width(1.2);
  line(pen.p(0, -14), pen.p(64, -14));
  for (let x = 0; x <= 64; x += 16) line(pen.p(x, -15.5), pen.p(x, -12.5));
  for (const x of [0, 16, 32, 64]) text(x, -19, 12, `${x}'`);
  text(32, -25, 15, "SCALE: 1/8\" = 1'-0\"", true);
  text(170, -18, 26, title, true);
  text(170, -25, 13, "Sample drawing for trying Plot. Not a real building.");
}

const isMain = process.argv[1]?.endsWith("make-school-plan.mjs");
if (isMain) {
  const out = process.argv[2] ?? "school-floor-plan.pdf";
  const variant = process.argv[3] ?? "ground";
  const pen = planPen(SCHOOL);
  if (variant === "upper") {
    upper(pen);
    frame(pen, "SAMPLE SCHOOL  -  SECOND FLOOR PLAN", 150, 82);
  } else {
    ground(pen);
    frame(pen, "SAMPLE SCHOOL  -  FIRST FLOOR PLAN", 240, 118);
  }
  const pdf = onePagePdf(pen.ops, SCHOOL.widthPt, SCHOOL.heightPt);
  writeFileSync(out, pdf);
  console.log(out, Buffer.byteLength(pdf), "bytes", variant);
}
