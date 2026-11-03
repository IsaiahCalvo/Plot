// A job with one of every plan symbol (docs/ui/build-v4/PLAN-SYMBOLS.md):
// eight Verkada cameras on their own Typicals, two turned, then every access,
// sensor, paging and network kind, and the front Sheets for the Legend.
//   node scripts/plan-symbols-job.ts <jobs root> [pdf dir]
// Writes "<jobs root>/Plan Symbols/Plan Symbols.plt"; with a pdf dir, also the
// Issue PDF in EDC color, in black ink and in the Line set.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, createProject, savePlot, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { EDC_N1, EDC_N4, EDC_N7, EDC_P1, EDC_Q1, EDC_R1, EDC_R2 } from "../src/document/typical-gen/presets/camera-library.ts";
import { EDC_S1 } from "../src/document/typical-gen/presets/camera-pole-ptz-lpr.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const cables = builtinTypicalsLibrary().cableTypes;

const CAMERAS: readonly [string, TypicalSpec][] = [["N1", EDC_N1], ["N4", EDC_N4], ["N7", EDC_N7], ["P1", EDC_P1], ["Q1", EDC_Q1], ["R1", EDC_R1], ["R2", EDC_R2], ["S1", EDC_S1]];

/** Blocks the default Stencil lacks: name, figure, Category. */
const MORE: readonly [string, string, string][] = [
  ["K", "keypad", "doors"], ["REX", "rex", "doors"], ["PNC", "lockdown", "buttons"], ["STB", "strobe", "paging"], ["CLK", "clock", "paging"],
  ["GW", "gateway", "waps"], ["H", "hub", "motions"], ["AQ", "airSensor", "motions"], ["PIM", "equipment", "doors"],
  // Schneider's corner letters (SE-011): a mullion reader, a video master station, a door release; head-end boxes by code.
  ["MR", "cardReader", "doors"], ["ICM", "intercom", "doors"], ["DR", "button", "buttons"],
  ["NVR", "equipment", "doors"], ["RACK", "equipment", "doors"], ["ES", "lock", "doors"],
];

export function planSymbolsJob(): PlotDocument {
  let doc = act(createProject({ name: "Plan Symbols" }), { type: "createFrontSheets" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
  CAMERAS.forEach(([code, spec], index) => {
    const subtitle = spec.title.replace(/^Camera Type \w+: /, "");
    const typical = { ...BUILTIN_A1, id: `t-${code}`, kind: "camera" as const, family: code[0]!, number: Number(code.slice(1)), subtitle, parts: [], wiring: spec };
    doc = act(doc, { type: "copyLibraryTypical", typical, cableTypes: cables, id: `t-${code}` });
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3 + index * 2.4, yIn: 3 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: `t-${code}` } });
  });
  // Turned: one by his Rotation, one by its view heading.
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 6 });
  doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: "t-N4" } });
  doc = act(doc, { type: "setDeviceRotation", deviceIds: [doc.devices.at(-1)!.id], rotationDeg: 45 });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5.4, yIn: 6 });
  doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: "t-N1" } });
  doc = act(doc, { type: "setDeviceView", deviceId: doc.devices.at(-1)!.id, view: { headingDeg: 120 } });
  for (const [name, figure, category] of MORE) doc = act(doc, { type: "addBlock", name, figure, category });
  const blockOf = (name: string): string => doc.stencil.blocks.find((block) => block.name === name)!.id;
  const rows: readonly (readonly string[])[] = [
    ["CR", "K", "DC", "REX", "MD", "PB", "PNC", "IC"],
    ["SPK", "STB", "CLK", "WAP", "GW", "H", "AQ", "PIM", "AMP", "Switch", "ACP"],
    ["MR", "ICM", "DR", "NVR", "RACK", "ES"],
  ];
  rows.forEach((names, row) =>
    names.forEach((name, index) => {
      doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: blockOf(name), xIn: 3 + index * 2.4, yIn: 9 + row * 3 });
    }),
  );
  // The words that set the corner letters ride on each Device's Typical.
  const SAID: readonly [string, string][] = [["MR", "Mullion card reader, online"], ["ICM", "Video intercom, master station"], ["DR", "Door release button"], ["ES", "Electric strike"]];
  SAID.forEach(([name, subtitle], index) => {
    const id = `t-mark-${index}`;
    doc = act(doc, { type: "copyLibraryTypical", typical: { ...BUILTIN_A1, id, number: 90 + index, subtitle }, cableTypes: cables, id });
    const device = doc.devices.find((item) => item.blockId === blockOf(name))!;
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [device.id], value: { kind: "ref", typicalId: id } });
  });
  // A turned reader: the symbol turns, its corner letters stay upright.
  const reader = doc.devices.find((item) => item.blockId === blockOf("MR"))!;
  doc = act(doc, { type: "setDeviceRotation", deviceIds: [reader.id], rotationDeg: 45 });
  return doc;
}

const [root, pdfDir] = process.argv.slice(2);
if (root) {
  const doc = planSymbolsJob();
  const folder = path.join(root, "Plan Symbols");
  mkdirSync(folder, { recursive: true });
  savePlot({ document: doc, path: path.join(folder, "Plan Symbols.plt") });
  if (pdfDir) {
    mkdirSync(pdfDir, { recursive: true });
    writeFileSync(path.join(pdfDir, "plan-symbols-edc.pdf"), await renderIssuePdf(doc));
    writeFileSync(path.join(pdfDir, "plan-symbols-black.pdf"), await renderIssuePdf(act(doc, { type: "setSymbolStyle", blackSymbols: true })));
    writeFileSync(path.join(pdfDir, "plan-symbols-line.pdf"), await renderIssuePdf(act(doc, { type: "setSymbolStyle", lineSymbols: true, blackSymbols: true })));
  }
  console.log(`wrote ${folder}`);
}
