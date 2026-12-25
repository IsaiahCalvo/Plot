// Build the round 5 test job: the Demo Office site plan (Colour aerial) plus a walled room with a door,
// a Zone and a library desk on the roof, and a door with its reader, contact and push button on B1.
// Run: node --experimental-strip-types docs/ui/build-v3/round5/probes/mkjob.ts <in.plt> <out.plt>
import { readFileSync, writeFileSync } from "node:fs";
import { applyAction, parsePlot, serializePlot, findSheet } from "../../../../../src/document/index.ts";

type Doc = ReturnType<typeof parsePlot>;
type Action = Parameters<typeof applyAction>[0]["action"];
const [from, to] = process.argv.slice(2);
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: Doc, ...actions: Action[]): Doc => actions.reduce((d, action) => applyAction({ document: d, action }), doc);

let doc = parsePlot(readFileSync(from!, "utf8"));
doc = apply(doc, { type: "drawWalls", sheetId: "B2", points: [P(3, 12.5), P(9, 12.5), P(9, 17), P(3, 17)], closed: true, thicknessIn: 0.12 });
const north = findSheet(doc, "B2")!.shapes.find((s) => s.geom.kind === "wall" && s.geom.a.yIn === 12.5 && s.geom.b.yIn === 12.5)!;
doc = apply(
  doc,
  { type: "editWalls", sheetId: "B2", edit: { op: "addOpening", shapeId: north.id, id: "door-1", kind: "door", offsetIn: 2, widthIn: 0.8, side: 1 } },
  { type: "drawZone", sheetId: "B2", at: P(6, 15), name: "Guard shack" },
  { type: "placeSymbol", sheetId: "B2", symbolId: "drawio-floorplan/desk-corner", at: P(5, 14.6), id: "desk" },
  { type: "drawText", sheetId: "B2", origin: P(20, 3), widthIn: 1.4, heightIn: 0.2, text: "Lot lights on the east row share circuit 12" },
  { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: 12, yIn: 8 },
  { type: "dropDevice", sheetId: "B1", blockId: "block-cr", xIn: 12.4, yIn: 8 },
  { type: "dropDevice", sheetId: "B1", blockId: "block-dc", xIn: 12, yIn: 8.35 },
  { type: "dropDevice", sheetId: "B1", blockId: "block-pb", xIn: 11.7, yIn: 8.2 },
  { type: "clearSelection" },
);
writeFileSync(to!, serializePlot(doc));
console.log("wrote", to);
