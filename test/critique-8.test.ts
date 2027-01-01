import { describe, expect, it } from "vitest";
import { inflateSync } from "node:zlib";
import { applyAction, createProject, findSheet, renderIssuePdf, type PlotDocument } from "../src/document/index.ts";
import { isPatchingSheet } from "../src/document/patching.ts";
import { titleFieldFit, titleBlockOverflows } from "../src/document/title-block-fit.ts";
import { titleBlockPrintLayout } from "../src/document/print-title-block-layout.ts";
import { ZONE_TINT_ALPHA, wallScene } from "../src/document/wall-scene.ts";
import { wallSceneBelowSvg } from "../src/sheet/wall-svg.ts";
import { networkWarnings } from "../src/sheet/print-ui.ts";
import { renderPhoneToolsHtml } from "../src/shell/phone-bar.ts";
import { gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { nameTheStep } from "../src/document/history.ts";
import { setDerivedRooms } from "../src/sheet/derived-rooms.ts";
import { locationOf } from "../src/document/set-schedules/table.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

/**
 * The eighth review's fixes that need no browser. The browser half is in
 * `test/critique-8-walk.test.ts`.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function zoned(): PlotDocument {
  const doc = apply(noAutoSchedules(createProject({ name: "Review 8" })), { type: "createSheet", section: "B", buildingFloor: 1 });
  return apply(
    doc,
    { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 },
    { type: "drawZone", sheetId: S, at: P(5, 5), name: "Library 103" },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 5, yIn: 5 },
  );
}

const patchingSheets = (doc: PlotDocument) => doc.sections.flatMap((s) => s.sheets).filter((s) => isPatchingSheet(s));

describe("a Zone lets the plan under it read (P1)", () => {
  it("fills with its color at 12% on screen, not an opaque pale solid", () => {
    const sheet = findSheet(zoned(), S)!;
    const svg = wallSceneBelowSvg(wallScene(sheet), 96);
    expect(svg).toContain(`fill-opacity="${ZONE_TINT_ALPHA}"`);
    expect(ZONE_TINT_ALPHA).toBeLessThan(0.2);
  });

  it("prints no fill on paper: Schneider's rooms are plain paper, outlined in gray", async () => {
    const pdf = Buffer.from(await renderIssuePdf(zoned()));
    const text = pdf.toString("latin1");
    expect(text).not.toMatch(/\/ca 0\.12/);
    const streams = [...text.matchAll(/stream\r?\n([\s\S]*?)endstream/g)].map((m) => {
      const raw = Buffer.from(m[1]!, "latin1");
      try { return inflateSync(raw).toString("latin1"); } catch { return raw.toString("latin1"); }
    });
    expect(streams.some((s) => /\/GA120 gs/.test(s))).toBe(false);
  });
});

describe("the Systems Description fits its box (P1)", () => {
  it("takes the firm's longer description on two smaller lines, inside the box", () => {
    const fit = titleFieldFit("systemsDescription", "Security Cameras & Access Control");
    expect(fit.overflows).toBe(false);
    expect(fit.scale).toBeLessThan(0.7);
    expect(fit.scale).toBeGreaterThanOrEqual(0.6);
    const layout = titleBlockPrintLayout({
      systemsDescription: "Security Cameras, Access Control and Intrusion", sheetInSet: "1 of 1", drawingSize: "Arch D", drawingNumber: "B01", drawingScale: "NTS",
      projectName: "Maple", site: "", address: "", drawingTitle: "Plan", forRecord: false, revisions: [], companyAddress: "", companyPhone: "", companySite: "", legalLine: "",
    });
    const lines = layout.texts.filter((t) => /Security|Access|Intrusion/.test(t.text));
    expect(lines.length).toBe(2);
    // Both baselines sit above the box's bottom rule (0.72 in).
    for (const line of lines) expect(line.baseline).toBeLessThan(0.72);
  });

  it("still lists one that cannot fit even on two lines", () => {
    let d = zoned();
    d = apply(d, { type: "editTitleBlockField", sheetId: S, edit: { field: "systemsDescription", value: "Security, Access Control, Intrusion Detection, Fire Alarm, Nurse Call, Paging and CCTV" } });
    expect(titleBlockOverflows(d.sections.flatMap((s) => s.sheets)).map((o) => o.label)).toEqual(["Systems Description"]);
  });
});

describe("the Patching Sheets keep step with the Devices (P1)", () => {
  function onSheets(): PlotDocument {
    let d = zoned();
    for (let i = 0; i < 20; i += 1) d = apply(d, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 3 + (i % 8), yIn: 3 + Math.floor(i / 8) });
    return apply(d, { type: "buildPatchingSchedule" });
  }

  it("Duplicate Sheet adds the Patching Sheet it needs in the same step, titled for the count", () => {
    const d = onSheets();
    expect(patchingSheets(d).map((s) => s.id)).toEqual(["D1"]);
    const dup = apply(d, { type: "duplicateSheet", sheetId: S, buildingFloor: 2, bringDevices: true });
    expect(patchingSheets(dup).map((s) => s.id)).toEqual(["D1", "D2"]);
    expect(patchingSheets(dup).map((s) => s.titleBlock.drawingTitle)).toEqual(["Patching Schedule 1 of 2", "Patching Schedule 2 of 2"]);
  });

  it("an edit that leaves the count alone leaves the Sheets as they were", () => {
    const d = onSheets();
    const next = apply(d, { type: "editPatchingField", deviceId: d.devices[0]!.id, field: "ip", value: "10.0.0.1" });
    expect(patchingSheets(next)).toEqual(patchingSheets(d));
  });
});

describe("Issue lists the network cells the installer's sheet would print wrong", () => {
  it("names an impossible IP and a repeated one, only when Patching Sheets print", () => {
    let d = zoned();
    d = apply(d, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 6, yIn: 5 });
    const [a, b] = d.devices;
    d = apply(d, { type: "editPatchingField", deviceId: a!.id, field: "ip", value: "10.20.1.300" }, { type: "editPatchingField", deviceId: b!.id, field: "ip", value: "10.20.1.300" });
    expect(networkWarnings(d)).toEqual([]);
    d = apply(d, { type: "buildPatchingSchedule" });
    const texts = networkWarnings(d).map((w) => `${w.tag}: ${w.text}`);
    expect(texts).toContain("C-1-01: IP 10.20.1.300 is not a real IPv4 address.");
    expect(texts).toContain("C-1-02: IP 10.20.1.300 is also C-1-01's.");
  });
});

describe("smaller things", () => {
  it("the phone's Tools drawer has the Elements group", () => {
    const html = renderPhoneToolsHtml("select");
    for (const tool of ["wall", "opening", "zone", "divider"]) expect(html).toContain(`data-desk-tool="${tool}"`);
    expect(html).toContain("Elements");
  });

  it("the grid knows which Locations are the plan's and which are typed", () => {
    let d = zoned();
    d = apply(d, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 6, yIn: 5 });
    d = apply(d, { type: "editScheduleField", deviceId: d.devices[1]!.id, field: "location", value: "Server Room" });
    setDerivedRooms(new Map([[d.devices[0]!.id, "Library 103"]]));
    const view = gridViewOf(d, "camera");
    expect([...(view.autoLocation ?? [])]).toEqual([d.devices[0]!.id]);
    expect(view.cells[0]).toContain("Library 103");
    expect(view.cells[1]).toContain("Server Room");
    setDerivedRooms(new Map());
  });

  it("a reopened job's table shows the plan's rooms that are read after it is first drawn", () => {
    setDerivedRooms(new Map());
    const d = zoned();
    expect(gridViewOf(d, "camera").cells[0]).not.toContain("Library 103");
    setDerivedRooms(new Map([[d.devices[0]!.id, "Library 103"]]));
    expect(gridViewOf(d, "camera").cells[0]).toContain("Library 103");
    setDerivedRooms(new Map());
  });

  it("fills Location from the room the Device sits in, and typed text wins (Isaiah, 2026-10-02)", () => {
    let d = zoned();
    const id = d.devices[0]!.id;
    expect(locationOf(d.devices[0]!, d)).toBe("Library 103");
    d = apply(d, { type: "editScheduleField", deviceId: id, field: "location", value: "Library, north wall" });
    expect(locationOf(d.devices[0]!, d)).toBe("Library, north wall");
    d = apply(d, { type: "editScheduleField", deviceId: id, field: "location", value: "" });
    expect(locationOf(d.devices[0]!, d)).toBe("Library 103");
  });

  it("History names the Zone renamed and the Patching column edited", () => {
    const d = zoned();
    const zone = findSheet(d, S)!.shapes.find((s) => s.geom.kind === "zone")!;
    const renamed = apply(d, { type: "editWalls", sheetId: S, edit: { op: "zoneName", shapeId: zone.id, name: "Media Center" } });
    expect(nameTheStep("Change Wall", { type: "editWalls", sheetId: S, edit: { op: "zoneName", shapeId: zone.id, name: "Media Center" } }, d, renamed)).toBe("Rename Location: Media Center");
    const action = { type: "editPatchingField", deviceId: d.devices[0]!.id, field: "ip", value: "10.0.0.9" } as const;
    expect(nameTheStep("Edit a Patching cell", action, d, apply(d, action))).toBe("Edit C-1-01: IP");
  });
});
