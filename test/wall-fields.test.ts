import { describe, expect, it } from "vitest";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";
import { createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetChoicesOf } from "../src/document/wall-fields/closet-choices.ts";
import { closetGear, controllersFor } from "../src/document/wall-fields/gear.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { enclosureScheduleRows, wallColumnsOnSheet } from "../src/document/wall-fields/sheets.ts";
import { tagRanges } from "../src/document/wall-fields/draw-tables.ts";
import { titleBlockScaleLabel } from "../src/document/sheet.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { inspectIssuePdf } from "../src/document/pdf-write.ts";
import { act, copyLib, drop, schoolJob } from "./wall-fields-job.ts";

const g = (doc: PlotDocument) => doc.sections.find((s) => s.letter === "G")!;
const texts = (doc: PlotDocument) => wallFieldSet(doc).columns.flatMap((c) => c.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])));

describe("closets and their gear come from the job", () => {
  it("picks Verkada controllers by door count", () => {
    expect(controllersFor(1).map((e) => e.id)).toEqual(["AC12"]);
    expect(controllersFor(4).map((e) => e.id)).toEqual(["AC43"]);
    expect(controllersFor(6).map((e) => e.id)).toEqual(["AC43", "AC43"]);
    expect(controllersFor(12).map((e) => e.id)).toEqual(["AC62"]);
    expect(controllersFor(20).map((e) => e.id)).toEqual(["AC62", "AC43"]);
  });

  it("homes each Device to its floor's closet, by room name", () => {
    const doc = schoolJob({ floor2Cameras: 3 });
    const closets = closetsOf(doc);
    expect(closets.map((c) => [c.name, c.floor, c.headEnds.map((d) => d.name)])).toEqual([["IDF 1-05", 1, ["ACP-1-01", "SW-1-01"]], ["IDF 2-05", 2, ["SW-2-01"]]]);
    expect(closets.map((c) => c.field.length)).toEqual([38, 3]);
  });

  it("hangs EDC's 12U Middle Atlantic rack by default, and takes his 6U, 18U or the existing rack (Isaiah, 2026-10-02)", () => {
    let doc = schoolJob({ doors: 1 });
    const frame = (d: PlotDocument) => closetGear(d, closetsOf(d)[0]!, 1).rack!.frame;
    const key = closetsOf(doc)[0]!.key;
    const small = schoolJob({ doors: 1, cameras: 4, aps: 0 });
    expect([frame(small).partNumber, frame(small).maker, frame(small).byOthers]).toEqual(["EWR-12-17SD", "Middle Atlantic", false]);
    doc = act(doc, { type: "setClosetSetting", closetKey: key, rack: "existing" });
    expect([frame(doc).description, frame(doc).byOthers]).toEqual(["Existing Rack (by others)", true]);
    doc = act(doc, { type: "setClosetSetting", closetKey: key, rack: "6" });
    // The "6" pick buys Middle Atlantic's smallest closed rack, the 8U EWR-8-17SD (KAL-627).
    expect([frame(doc).units, frame(doc).partNumber]).toEqual([8, "EWR-8-17SD"]);
    expect(closetGear(doc, closetsOf(doc)[0]!, 1).warnings.some((w) => /Pick a bigger rack/.test(w))).toBe(true);
    expect(closetChoicesOf(parsePlot(serializePlot(doc)))).toEqual([{ key, rack: "6" }]);
  });

  it("takes no rack: the switch, panels and UPS hang on the wall, and no rack frame, cable manager or PDU is drawn or bought (job 63 gap 3)", () => {
    let doc = schoolJob({ doors: 1, cameras: 4, aps: 0 });
    const key = closetsOf(doc)[0]!.key;
    doc = act(doc, { type: "setClosetSetting", closetKey: key, rack: "none" });
    const gear = closetGear(doc, closetsOf(doc)[0]!, 1);
    expect(gear.rack).toBeNull();
    const kinds = gear.wall.map((g) => g.kind);
    expect(kinds).toContain("networkSwitch");
    expect(kinds).toContain("patchPanel");
    expect(kinds.filter((k) => k === "rack" || k === "cableManager" || k === "pdu")).toEqual([]);
    expect(gear.wall.every((g) => !g.rackU)).toBe(true);
    expect(closetChoicesOf(parsePlot(serializePlot(doc)))).toEqual([{ key, rack: "none" }]);
  });

  it("draws HPE Aruba switches by default, and Cisco Meraki MS130s when he picks Meraki for the closet", () => {
    let doc = schoolJob();
    const key = closetsOf(doc)[0]!.key;
    const sw = (d: PlotDocument) => closetGear(d, closetsOf(d)[0]!, 1).rack!.items.filter((i) => i.kind === "networkSwitch");
    expect(sw(doc).map((i) => [i.maker, i.partNumber, i.art])).toEqual([["HPE Aruba", "JL675A", "vendor:hpe-aruba/JL675A:front"]]);
    doc = act(doc, { type: "setClosetSetting", closetKey: key, switchMaker: "meraki" });
    expect(sw(doc).map((i) => [i.maker, i.partNumber, i.art])).toEqual([["Cisco Meraki", "MS130-48P", "vendor:meraki/MS120-48FP:front"]]);
    expect(closetChoicesOf(parsePlot(serializePlot(doc)))).toEqual([{ key, switchMaker: "meraki" }]);
    // A small closet (18 drops or fewer on the switch) takes the 24-port MS130-24P.
    let small = schoolJob({ doors: 1, cameras: 4, aps: 0 });
    small = act(small, { type: "setClosetSetting", closetKey: closetsOf(small)[0]!.key, switchMaker: "meraki" });
    expect(sw(small).map((i) => i.partNumber)).toEqual(["MS130-24P"]);
  });

  it("sizes the rack from the drops: 24-port panels around a 48-port switch, the ACPs' own drops counted", () => {
    const doc = schoolJob();
    const gear = closetGear(doc, closetsOf(doc)[0]!, 1);
    expect(gear.wall.map((i) => i.partNumber || i.label)).toEqual(["SRW18USDP", "AC43", "AC43"]);
    expect(gear.runs).toEqual([{ code: "A1", count: 30 }, { code: "A4", count: 2 }, { code: "L", count: 6 }]);
    const rack = gear.rack!;
    expect(rack.onWall).toBe(true);
    expect(rack.items.map((i) => i.tag || i.label)).toEqual(["HCM-1", "PP-1", "SW-1-01", "PP-2", "HCM-2", "PP-3", "PDU-1", "UPS-1"]);
    // 30 cameras plus the two controllers on CAT6, the two APs on CAT6A.
    expect(rack.items.find((i) => i.tag === "PP-2")!.lands.map((l) => l.tag)).toEqual(["C-1-25", "C-1-26", "C-1-27", "C-1-28", "C-1-29", "C-1-30", "ACP-1-01-A", "ACP-1-01-B"]);
    expect(rack.items.find((i) => i.tag === "PP-3")!.partNumber).toMatch(/CJ6X88TGBL/);
    expect(gear.wall[1]!.lands.map((l) => l.at)).toEqual(["Door 1", "Door 2", "Door 3", "Door 4"]);
    // Section H puts all six doors on ACP-1-01 as two AC43s (Positions A and B); the wall shows the same two boxes.
    expect(gear.wall.slice(1).map((i) => [i.tag, i.lands.length])).toEqual([["ACP-1-01-A", 4], ["ACP-1-01-B", 2]]);
    // Two AC43s plus the rack the UPS feeds stay under the 16 A a 20 A circuit carries.
    expect(gear.warnings).toEqual([]);
  });

  it("moves to a floor rack when a wall rack is too small, and an AC62 past eight doors", () => {
    const doc = schoolJob({ doors: 12, cameras: 300, aps: 0 });
    const gear = closetGear(doc, closetsOf(doc)[0]!, 1);
    expect(gear.wall.map((i) => i.partNumber)).toEqual(["AC62"]);
    expect(gear.rack!.frame.partNumber).toBe("R2P");
    expect(gear.rack!.onWall).toBe(false);
    expect(gear.rack!.items.filter((i) => i.kind === "networkSwitch")).toHaveLength(7);
    // A 300-camera school takes about 5 s on a loaded one-worker run; 5 s was the default limit.
  }, 30000);

  it("makes one closet for a job with no ACP or switch, says so, and waits to print it", () => {
    const doc = drop(act(noAutoSchedules(createProject({ name: "Cameras only" })), { type: "createSheet", section: "B" }), "B1", "block-c", 4, 4);
    const closets = closetsOf(doc);
    expect(closets.map((c) => [c.name, c.implicit, c.field.length])).toEqual([["Main closet", true, 1]]);
    expect(closetGear(doc, closets[0]!, 1).warnings[0]).toMatch(/^No ACP or switch is on the plan/);
    // No Section G until an ACP or switch names the closet.
    expect(doc.sections.find((s) => s.letter === "G")!.sheets).toEqual([]);
  });

  it("writes tag ranges the way the riser does", () => {
    expect(tagRanges(["C-1-01", "C-1-02", "C-1-03", "C-1-05", "WAP-1-01"])).toBe("C-1-01 thru C-1-03, C-1-05, WAP-1-01");
  });
});

describe("Section G lays itself out and follows the plan", () => {
  it("opens with the Enclosure Schedule on G01, then one closet a Sheet (its wall and rack), scale None, and adds a Sheet for a new closet", () => {
    let doc = schoolJob({ floor2Cameras: 3 });
    expect(g(doc).sheets.map((s) => [s.id, s.titleBlock.drawingTitle])).toEqual([["G1", "Schedules"], ["G2", "Wall Layouts and Rack Elevations 1 of 2"], ["G3", "Wall Layouts and Rack Elevations 2 of 2"]]);
    expect(g(doc).title).toBe("Wall Layouts and Rack Elevations");
    expect(titleBlockScaleLabel(g(doc).sheets[1]!)).toBe("None");
    expect(wallColumnsOnSheet(doc, g(doc).sheets[0]!)).toEqual([]);
    expect(wallColumnsOnSheet(doc, g(doc).sheets[1]!).map((c) => c.title)).toEqual(["Wall Layout IDF 1-05", "Rack Elevation IDF 1-05"]);
    expect(wallColumnsOnSheet(doc, g(doc).sheets[2]!).map((c) => c.title)).toEqual(["Wall Layout IDF 2-05", "Rack Elevation IDF 2-05"]);
    expect(enclosureScheduleRows(doc).map((r) => [r.floor, r.location, r.name, r.partNumber, r.panelType, r.drawing])).toEqual([
      ["1", "IDF 1-05", "ACP-1-01-A", "AC43", "A", "H01"],
      ["1", "IDF 1-05", "ACP-1-01-B", "AC43", "A", "H01"],
    ]);
    const sheet3 = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = drop(doc, sheet3, "block-sw", 30, 15, "MDF 1-01");
    // The new MDF's page draws no rack: "Wall Layouts", as Galaxy SEC-G01-P1 titles a rack-less page (owner OK 2026-12-02).
    expect(g(doc).sheets.map((s) => s.titleBlock.drawingTitle)).toEqual(["Schedules", "Wall Layouts and Rack Elevations 1 of 2", "Wall Layouts", "Wall Layouts and Rack Elevations 2 of 2"]);
    expect(() => act(doc, { type: "deleteSheet", sheetId: "G1", devices: "unplace" })).toThrow();
  });

  it("redraws when a door is added on the plan, and undoes with it", () => {
    let doc = schoolJob({ doors: 4 });
    expect(closetGear(doc, closetsOf(doc)[0]!, 1).wall.map((i) => i.partNumber || i.label)).toEqual(["SRW18USDP", "AC43"]);
    const typicalId = doc.typicals.find((t) => t.family === "A")!.id;
    doc = drop(doc, "B1", "block-d", 12, 6);
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId } });
    expect(texts(doc)).toContain("Incoming Cables: (30) A1, (2) A4, (5) L");
    expect(closetGear(doc, closetsOf(doc)[0]!, 1).wall.map((i) => i.partNumber || i.label)).toEqual(["SRW18USDP", "AC43", "AC43"]);
  });

  it("draws an existing closet as field-verify words over only EDC's gear, and keeps the setting through save and reopen", () => {
    let doc = schoolJob({ floor2Cameras: 3 });
    doc = act(doc, { type: "setClosetSetting", closetKey: "IDF 2-05", wall: "existing" });
    const titles = wallFieldSet(doc).columns.map((c) => c.title);
    expect(titles).toEqual(["Wall Layout IDF 1-05", "Rack Elevation IDF 1-05", "Wall Layout IDF 2-05, Existing Conditions"]);
    expect(texts(doc)).toContain("Existing conditions, field verify");
    // A customer reads the sheet: no note to ourselves and no empty box where a drawing would go (look pass 2, item 6).
    expect(texts(doc).some((word) => /not surveyed/i.test(word))).toBe(false);
    const column = wallFieldSet(doc).columns.find((c) => c.title.endsWith("Existing Conditions"))!;
    expect((column.column.drawing.prims as readonly { tag?: string }[]).some((prim) => prim.tag === "existingBox")).toBe(false);
    // The reminder is the Issue box's, with the Sheet it is about.
    const warning = setWarnings(doc).find((one) => one.kind === "wallNotSurveyed");
    // The lone unsurveyed wall prints under the schedules on G01 (wallRide), so the reminder names that Sheet.
    expect(warning).toMatchObject({ closet: "IDF 2-05", number: "G01" });
    expect(setWarningText(warning!)).toBe(`IDF 2-05's wall is marked existing and has no layout: G01 prints "Existing conditions, field verify" and the equipment to fit. Once the wall is surveyed, set it to new plywood in the Closets pane and Plot draws it.`);
    const back = parsePlot(serializePlot(doc));
    expect(closetChoicesOf(back)).toEqual([{ key: "idf 2-05", wall: "existing" }]);
    expect(wallFieldSet(back).columns.map((c) => c.title)).toEqual(titles);
  });

  it("marks the network gear by others, and homes a Device to another closet by hand", () => {
    let doc = schoolJob({ floor2Cameras: 3 });
    doc = act(doc, { type: "setClosetSetting", closetKey: "idf 1-05", network: "others" });
    const gear = closetGear(doc, closetsOf(doc)[0]!, 2);
    expect(gear.rack!.items.filter((i) => i.byOthers).map((i) => i.kind).sort()).toEqual(["networkSwitch", "pdu", "ups"]);
    expect(gear.rack!.frame.byOthers).toBe(true);
    const camera = doc.devices.find((d) => d.name === "C-1-01")!;
    // Integration: homing by hand is model-linking's setHomeCloset, on the job's own closets.
    doc = act(doc, { type: "addCloset", closet: { id: "closet-1", name: "IDF 1-05", buildingFloor: 1, room: "1-05" } });
    doc = act(doc, { type: "addCloset", closet: { id: "closet-2", name: "IDF 2-05", buildingFloor: 2, room: "2-05" } });
    expect(closetsOf(doc).map((c) => [c.key, c.headEnds.map((d) => d.name)])).toEqual([["closet-1", ["ACP-1-01", "SW-1-01"]], ["closet-2", ["SW-2-01"]]]);
    expect(closetsOf(doc)[1]!.field.map((d) => d.name)).not.toContain("C-1-01");
    doc = act(doc, { type: "setHomeCloset", deviceIds: [camera.id], closetId: "closet-2" });
    expect(closetsOf(doc)[1]!.field.map((d) => d.name)).toContain("C-1-01");
    doc = act(doc, { type: "setHomeCloset", deviceIds: [camera.id], closetId: null });
    expect(closetsOf(doc)[1]!.field.map((d) => d.name)).not.toContain("C-1-01");
  });

  it("keeps Schneider-style doors off the Verkada count and puts them in Section H's Mercury enclosure", () => {
    let doc = schoolJob({ doors: 0, cameras: 0, aps: 0 });
    const a1 = copyLib(doc, "A1");
    doc = a1.doc;
    for (let k = 0; k < 3; k += 1) {
      doc = drop(doc, "B1", "block-d", 4 + k, 8);
      doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: a1.id } });
    }
    const gear = closetGear(doc, closetsOf(doc)[0]!, 1);
    expect(gear.wall.map((i) => i.partNumber)).toContain("Trove2M2");
    expect(gear.wall.some((i) => i.kind === "controller")).toBe(false);
  });

  it("issues the G Sheet in the PDF with its words", async () => {
    const doc = schoolJob({ floor2Cameras: 3 });
    const bytes = await renderIssuePdf(doc);
    expect(inspectIssuePdf(bytes).pageCount).toBeGreaterThanOrEqual(2);
    const raw = Buffer.from(bytes).toString("latin1");
    expect(raw).toMatch(/\(Wall Layout IDF 1-05\) Tj/);
    expect(raw).toMatch(/Incoming Cables/);
  });
});
