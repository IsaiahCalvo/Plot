import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { defaultCableTypes } from "../src/document/cable-types.ts";
import { issuedSheets, renderIssuePdf } from "../src/document/print.ts";
import { PDFDocument } from "pdf-lib";
import { SET_SCHEDULE_KINDS } from "../src/document/set-schedules/index.ts";
import { isSetScheduleSheet } from "../src/document/set-schedules/sheets.ts";

/**
 * The schedules walk's job (`scripts/schedules-walk.mjs`) and the auditor's
 * PDF. The demo office plan (B1 at 3/16" = 1'-0") with the EDC library's
 * cable codes and Typicals, an MDF with the ACP and a switch in it, a home
 * run drawn from the doors and cameras back to the MDF, two speakers, and
 * all five set schedules on Sheets. Written into the jobs root given as the
 * first argument as "Schedules/Schedules.plt"; with --pdf <file> it also
 * prints just the schedule Sheets.
 */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((next, action) => applyAction({ document: next, action }), document);
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

export function schedulesJob(): PlotDocument {
  let doc = parsePlot(readFileSync(path.join(import.meta.dirname, "..", "src", "demo", "demo-job.json"), "utf8"));
  doc = act(doc, { type: "renameProject", name: "Schedules" });
  // The EDC cable codes (L4 lock is 2 conductors), plus any code the demo has that they lack.
  const fresh = defaultCableTypes();
  doc = { ...doc, cableTypes: [...fresh, ...doc.cableTypes.filter((type) => !fresh.some((item) => item.id === type.id))] };
  const library = builtinTypicalsLibrary();
  const copy = (id: string): PlotAction => ({ type: "copyLibraryTypical", typical: library.typicals.find((t) => t.id === id || t.library?.id === id)!, cableTypes: library.cableTypes });
  const before = new Set(doc.typicals.map((t) => t.id));
  doc = act(doc, copy("lib-door-a2"), copy("lib-av-v1"), copy("lib-av-v7"));
  const added = doc.typicals.filter((t) => !before.has(t.id));
  const byKind = (word: RegExp) => added.find((t) => word.test(t.subtitle))!;
  const wiegand = byKind(/Wiegand/);
  const ceiling = byKind(/^Ceiling Speaker/);
  const ipSpeaker = byKind(/IP Ceiling Speaker/);
  const named = (name: string) => doc.devices.find((d) => d.name === name)!;
  // A Wiegand door on CR-1-02, so the access schedule shows both reader cables.
  doc = act(doc, { type: "setDeviceLinkText", deviceId: named("CR-1-02").id, field: "typical", text: "A2" });
  doc = act(doc, { type: "setDeviceLinkText", deviceId: named("CR-1-02").id, field: "cable", text: "LW" });
  void wiegand;
  doc = act(
    doc,
    { type: "dropDevice", sheetId: "B1", blockId: "block-ic", xIn: 12.2, yIn: 12.4 },
    { type: "dropDevice", sheetId: "B1", blockId: "block-ic", xIn: 21.5, yIn: 12.4 },
  );
  const speakers = doc.devices.filter((d) => d.blockId === "block-ic");
  doc = act(
    doc,
    { type: "setDeviceLinkText", deviceId: speakers[0]!.id, field: "typical", text: ceiling.code ?? `${ceiling.family}${ceiling.number}` },
    { type: "setDeviceLinkText", deviceId: speakers[1]!.id, field: "typical", text: ipSpeaker.code ?? `${ipSpeaker.family}${ipSpeaker.number}` },
  );
  doc = act(doc, { type: "addCloset", closet: { id: "closet-mdf", name: "MDF", room: "1-10", buildingFloor: 1 } });
  doc = act(
    doc,
    { type: "addEquipment", equipment: { id: "eq-acp", kind: "panel", name: "ACP-1-01", closetId: "closet-mdf", deviceId: named("ACP-1-01").id } },
    { type: "addEquipment", equipment: { id: "eq-sw1", kind: "switch", name: "SW1", closetId: "closet-mdf", portCount: 48 } },
    // The paging amplifier is closet equipment too; its maker is still to choose.
    { type: "addEquipment", equipment: { id: "eq-amp1", kind: "amplifier", name: "AMP-1", closetId: "closet-mdf" } },
  );
  // One home run down the plan's middle to the MDF beside the ACP, passing the doors and cameras.
  doc = act(doc, {
    type: "drawPathway",
    sheetId: "B1",
    id: "path-home",
    kind: "homeRun",
    toLabel: "MDF",
    points: [P(14.4, 18.8), P(16, 15.1), P(16.3, 12), P(20.4, 14.7), P(23.8, 14), P(16.3, 8.7), P(10.7, 5), P(18.7, 5)],
  });
  // Rooms as he would type them (the issued set also reads them off the plan PDF).
  const rooms: Record<string, string> = {
    "C-1-01": "Lobby (1-01)", "C-1-02": "Corridor (1-02)", "C-1-03": "Open Office (1-05)", "C-1-04": "Copy Room (1-07)",
    "CR-1-01": "Main Entry (1-01)", "CR-1-02": "Stair A (1-12)", "CR-1-03": "Server Room (1-10)",
    "IC-1-01": "Break Room (1-08)", "IC-1-02": "Conference (1-04)",
  };
  for (const [tag, room] of Object.entries(rooms)) doc = act(doc, { type: "editScheduleField", deviceId: named(tag).id, field: "location", value: room });
  for (const kind of SET_SCHEDULE_KINDS) doc = act(doc, { type: "putScheduleOnSheets", kind });
  return doc;
}

const isMain = process.argv[1]?.endsWith("schedules-job.ts");
if (isMain) {
  const root = process.argv[2];
  if (!root) throw new Error("Usage: node scripts/schedules-job.ts <jobs root> [--pdf file.pdf]");
  const doc = schedulesJob();
  const file = path.join(root, "Schedules", "Schedules.plt");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, serializePlot(doc));
  console.log(file);
  const at = process.argv.indexOf("--pdf");
  if (at > 0) {
    // Print the whole set, so the schedules read the plans' Pathways and the
    // detail Sheets, then keep just the schedule pages.
    const sheets = issuedSheets(doc);
    const keep = sheets.flatMap((sheet, index) => (isSetScheduleSheet(sheet) ? [index] : []));
    const whole = await PDFDocument.load(await renderIssuePdf(doc));
    const out = await PDFDocument.create();
    for (const page of await out.copyPages(whole, keep)) out.addPage(page);
    writeFileSync(process.argv[at + 1]!, await out.save());
    console.log(process.argv[at + 1]);
  }
}
