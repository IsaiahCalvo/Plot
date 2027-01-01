import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, createProject, type PlotDocument } from "../src/document/index.ts";

/**
 * The floor-plan walk's job (`scripts/floor-plans-walk.mjs`): a K-12 corridor
 * at 1/8" = 1'-0", 240 ft long, eight classrooms a side. Each classroom door
 * carries a door, a reader, a contact and a push button within a foot of each
 * other; a camera every 30 ft down the hall; a WAP in each room; and two
 * cameras dropped on the same spot. Every Device has a cable and a Typical, so
 * every tag is a split bubble. Written into the jobs root given as the first
 * argument, as "Floor Plans/Floor Plans.plt".
 */

const root = process.argv[2];
if (!root) {
  throw new Error("Usage: node scripts/floor-plans-job.ts <jobs root>");
}

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument =>
  actions.reduce((next, action) => applyAction({ document: next, action }), doc);

export function floorPlansJob(): PlotDocument {
  const demo = JSON.parse(readFileSync(path.join(import.meta.dirname, "..", "src", "demo", "demo-job.json"), "utf8"));
  let doc = apply(createProject({ name: "Floor Plans" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "createSheet", section: "B", buildingFloor: 2 });
  doc = { ...doc, typicals: demo.typicals, tagStyle: "bubble" };
  const left = 1;
  const right = 31;
  const hallTop = 11.4;
  const hallBottom = 12.6;
  const room = 3.75;
  doc = apply(
    doc,
    { type: "drawWalls", sheetId: S, points: [P(left, hallTop - room), P(right, hallTop - room), P(right, hallBottom + room), P(left, hallBottom + room)], closed: true, thicknessIn: 0.08 },
    { type: "drawWalls", sheetId: S, points: [P(left, hallTop), P(right, hallTop)], thicknessIn: 0.06 },
    { type: "drawWalls", sheetId: S, points: [P(left, hallBottom), P(right, hallBottom)], thicknessIn: 0.06 },
  );
  for (let i = 1; i < 8; i += 1) {
    const x = left + i * room;
    doc = apply(
      doc,
      { type: "drawWalls", sheetId: S, points: [P(x, hallTop - room), P(x, hallTop)], thicknessIn: 0.06 },
      { type: "drawWalls", sheetId: S, points: [P(x, hallBottom), P(x, hallBottom + room)], thicknessIn: 0.06 },
    );
  }
  const drops: { blockId: string; x: number; y: number }[] = [];
  for (let i = 0; i < 8; i += 1) {
    const door = left + i * room + room - 0.6;
    for (const [wallY, inside] of [[hallTop, -1], [hallBottom, 1]] as const) {
      drops.push({ blockId: "block-d", x: door, y: wallY });
      drops.push({ blockId: "block-cr", x: door + 0.3, y: wallY - inside * 0.2 });
      drops.push({ blockId: "block-dc", x: door - 0.12, y: wallY + inside * 0.12 });
      drops.push({ blockId: "block-pb", x: door - 0.3, y: wallY + inside * 0.3 });
      drops.push({ blockId: "block-wap", x: left + i * room + room / 2, y: wallY + inside * room * 0.5 });
    }
    drops.push({ blockId: "block-c", x: left + i * room + room / 2, y: 12 });
  }
  // Two cameras on one spot: a drop he made twice.
  drops.push({ blockId: "block-c", x: 20.6, y: 9.5 }, { blockId: "block-c", x: 20.6, y: 9.5 });
  doc = apply(doc, ...drops.map((d): Action => ({ type: "dropDevice", sheetId: S, blockId: d.blockId, xIn: d.x, yIn: d.y })));
  const cable: Record<string, string> = { "block-d": "cable-l", "block-cr": "cable-g4", "block-dc": "cable-l3", "block-pb": "cable-l2", "block-wap": "cable-a1", "block-c": "cable-a1" };
  const typical: Record<string, string> = { "block-c": "demo-typical-n1", "block-wap": "demo-typical-n1" };
  const devices = doc.devices.map((device) => ({
    ...device,
    cable: { kind: "list" as const, items: [{ cableTypeId: cable[device.blockId] ?? "cable-a1", count: 1 }], override: true as const },
    typical: { kind: "ref" as const, typicalId: typical[device.blockId] ?? "demo-typical-a1", override: true as const },
  }));
  const sections = doc.sections.map((section) => ({
    ...section,
    sheets: section.sheets.map((sheet) => (sheet.id === S ? { ...sheet, viewport: { ...sheet.viewport, drawingScale: '1/8" = 1\'-0"' } } : sheet)),
  }));
  return { ...doc, devices, sections, lastOpenSheetId: S };
}

if (import.meta.main ?? process.argv[1]?.endsWith("floor-plans-job.ts")) {
  const file = path.join(root, "Floor Plans", "Floor Plans.plt");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(floorPlansJob()));
  console.log(file);
}
