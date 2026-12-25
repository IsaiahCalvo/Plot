import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { panelJob, powerBudget } from "../src/document/panel-layout/index.ts";
import { BATTERY_7AH } from "../src/document/panel-layout/catalog.ts";
import { batteriesText, batterySets, hoursText, standbyRows, standbyTable } from "../src/document/panel-layout/standby.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import { closetPlanOf } from "../src/document/closets.ts";
import { halfSizeTransform } from "../src/document/print-paper.ts";
import { BACKBONE_HEADING } from "../src/document/set-schedules/cable.ts";
import { backboneCableFeet } from "../src/document/set-schedules/route-estimate.ts";
import { PATCHING_FILL_IN_PT, patchingExcelKeys, patchingFillInNote, patchingPrintCell, patchingPrintedColumns } from "../src/document/patching-print.ts";
import { deviceMatchesSchedule } from "../src/document/schedule.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { drawingNumber } from "../src/document/sheet.ts";

/**
 * Beat Schneider, schedules (Nov 10, /mnt/project-files/handoff/beat-schneider.md rows 2 and 6):
 * VA 28 05 00, 1.6.F.1.k and F.2 ask each door and camera row for its floor plan and standard detail;
 * 1.14.B asks battery-backed supplies sized for hours "at actual connected load".
 */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("every Door and Camera row names its plan Sheet and its detail", () => {
  for (const [kind, detail] of [["camera", "Installation Detail"], ["access", "Typical Wiring Detail"]] as const) {
    it(`${kind}: Sheet is the last column and holds the Device's plan Sheet; the detail column is filled`, () => {
      const table = setScheduleOf(school, kind);
      const keys = table.columns.map((column) => column.key);
      expect(keys.at(-1)).toBe("sheet");
      const detailAt = table.columns.findIndex((column) => column.header === detail);
      const rows = table.groups.flatMap((group) => group.rows);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        const device = school.devices.find((item) => item.id === row.deviceIds![0])!;
        expect(row.cells).toHaveLength(keys.length);
        expect(row.cells.at(-1)).toBe(device.placement.kind === "placed" ? drawingNumber(device.placement.sheetId) : "Unplaced");
        expect(row.cells[detailAt], device.name).toMatch(/^[A-Z]\d+/);
      }
    });
  }
});

describe("Battery Standby", () => {
  it("gives each battery to one supply, and hours from the batteries' energy over the budget's own load", () => {
    const builds = panelJob(school).builds.filter((build) => build.family !== "lens");
    expect(builds.length).toBeGreaterThan(0);
    for (const build of builds) {
      const sets = batterySets(build)!;
      expect(sets.flatMap((set) => set.batteries)).toHaveLength(build.batteries.length);
      const budget = new Map(powerBudget(build).map((row) => [row.supply, row]));
      for (const row of standbyRows(build)!) {
        const load = row.set.supplies.reduce((sum, name) => sum + (budget.get(name)?.totalMa ?? 0), 0);
        expect(row.loadMa).toBe(load);
        if (row.hours === null) expect(row.why).toBeTruthy();
        else {
          const wh = row.set.batteries.reduce((sum, battery) => sum + battery.volts * battery.ah, 0);
          expect(row.hours).toBeCloseTo(wh / ((load / 1000) * 12), 6);
        }
      }
      const table = standbyTable(build)!;
      expect(table.head).toEqual(["Backs", "Batteries", "Load at 12 VDC", "Standby at This Load"]);
      expect(table.rows.every((cells) => cells[3] !== "")).toBe(true);
    }
  });

  it("says what is missing and prints no hours for it", () => {
    const build = panelJob(school).builds.find((item) => item.family !== "lens")!;
    // A battery the build's own rules do not place: no split is shown.
    const odd = { ...build, batteries: [...build.batteries, BATTERY_7AH] };
    expect(batterySets(odd)).toBeNull();
    expect(standbyTable(odd)!.rows).toEqual([["", "Plot can't tell which supply each battery backs here", "", "Not worked out"]]);
    // No doors yet: no load, so no hours.
    const empty = { ...build, landings: [], intercomLocks: [] };
    for (const row of standbyRows(empty)!) if (row.loadMa === 0) expect(row).toMatchObject({ hours: null, why: "No load yet" });
  });

  it("words batteries and hours plainly, rounding hours down", () => {
    expect(batteriesText([BATTERY_7AH, BATTERY_7AH])).toBe("2 x 12 V 7 Ah");
    expect(batteriesText([BATTERY_7AH])).toBe("12 V 7 Ah");
    expect(hoursText(4.29)).toBe("4.2 h");
    expect(hoursText(27.9)).toBe("27 h");
  });
});

/** Look pass six (Nov 10, audit-nov9/look6/A.md): the rest of the schedules name their Sheet, and a lock on a plan is in a schedule. */
describe("look pass six: Sheet on every schedule, and no Device left out", () => {
  for (const kind of ["av", "intrusion", "lens", "clocks", "stations"] as const) {
    it(`${kind}: Sheet is the last column and every row has a cell for it`, () => {
      const table = setScheduleOf(school, kind);
      expect(table.columns.at(-1)).toMatchObject({ key: "sheet", header: "Page" });
      for (const row of table.groups.flatMap((group) => group.rows)) {
        expect(row.cells).toHaveLength(table.columns.length);
        const device = school.devices.find((item) => item.id === row.deviceIds?.[0]);
        if (device?.placement.kind === "placed") expect(row.cells.at(-1)).toBe(drawingNumber(device.placement.sheetId));
      }
    });
  }

  it("clocks and stations name the Typical beside the Sheet", () => {
    for (const kind of ["clocks", "stations"] as const) expect(setScheduleOf(school, kind).columns.at(-2)?.header).toBe("Typical");
  });

  it("Patching prints Typical and Sheet last, and a blank Typical asks for no fill-in note", () => {
    const columns = patchingPrintedColumns(school);
    expect(columns.slice(-2).map((column) => column.header)).toEqual(["Typical", "Page"]);
    const rows = patchingRowsOf(school);
    const placed = rows.find((row) => !row.unplaced && row.typical)!;
    expect(placed).toBeDefined();
    expect(patchingPrintCell(placed, "typical")).toMatch(/^[A-Z]+\d+$/);
    expect(patchingPrintCell(placed, "sheet")).toBe(placed.sheet);
    // Excel keeps its own columns: the two reference columns are paper only.
    expect(patchingExcelKeys(school)).not.toContain("typical");
    const full = { ...placed, description: "x", location: "x", ip: "x", mac: "x", serial: "x", switch: "x", switchPort: "x", patchPanel: "x", patchPort: "x", vlan: "x", notes: "x" };
    const only = columns.filter((column) => column.key === "tag" || column.key === "typical" || column.key === "sheet");
    expect(patchingFillInNote([{ ...full, typical: undefined } as never], only)).toBeNull();
  });

  it("a lock in a Category of its own lists on the Access schedule under its own tag", () => {
    const stencil = school.stencil;
    const from = stencil.blocks.find((block) => block.categoryId === "access-control") ?? stencil.blocks[0]!;
    const plan = school.devices.find((device) => device.placement.kind === "placed")!;
    const lock = { ...plan, id: "wl-1", blockId: "block-wl", name: "WL-1-01", typical: undefined };
    const doc = {
      ...school,
      stencil: {
        ...stencil,
        categories: [...stencil.categories, { ...stencil.categories[0]!, id: "wireless-locks", name: "Wireless Locks" }],
        blocks: [...stencil.blocks, { ...from, id: "block-wl", name: "WL", categoryId: "wireless-locks", figure: "lock" }],
      },
      devices: [...school.devices, lock],
    } as PlotDocument;
    expect(deviceMatchesSchedule(doc.stencil, lock as never, "door")).toBe(true);
    expect(deviceMatchesSchedule(doc.stencil, lock as never, "camera")).toBe(false);
    const rows = setScheduleOf(doc, "access").groups.flatMap((group) => group.rows);
    const row = rows.find((item) => item.deviceIds?.includes("wl-1"))!;
    expect(row).toBeDefined();
    expect(row.cells).toContain("WL-1-01");
    expect(row.cells.at(-1)).toBe(drawingNumber((plan.placement as { sheetId: string }).sheetId));
    // The doors already there keep their rows and names.
    const before = setScheduleOf(school, "access").groups.flatMap((group) => group.rows).map((item) => item.cells.join("|"));
    const after = rows.filter((item) => !item.deviceIds?.includes("wl-1")).map((item) => item.cells.join("|"));
    expect(after).toEqual(before);
  });
});

/** The rest of look pass six (look6.md, Nov 10). */
describe("look pass six: plan tags, backbones, the count's gap, the Patching note", () => {
  it("each Point Schedule row names the tag the plan shows at the door, before its Sheet", () => {
    const table = setScheduleOf(school, "access");
    expect(table.columns.at(-2)).toMatchObject({ key: "planTag", header: "Plan Tag" });
    const rows = table.groups.flatMap((group) => group.rows);
    for (const row of rows) expect(row.cells.at(-2)).toBe(school.devices.find((item) => item.id === row.deviceIds[0])!.name);
  });

  it("a desk station on a plan lists on the Intercom schedule", () => {
    const stencil = school.stencil;
    const plan = school.devices.find((device) => device.placement.kind === "placed")!;
    const desk = { ...plan, id: "ds-1", blockId: "block-ds-test", name: "DS-1-09", typical: undefined };
    const doc = {
      ...school,
      stencil: {
        ...stencil,
        categories: stencil.categories.some((item) => item.id === "desk-stations") ? stencil.categories : [...stencil.categories, { ...stencil.categories[0]!, id: "desk-stations", name: "Desk Stations" }],
        blocks: [...stencil.blocks, { ...stencil.blocks[0]!, id: "block-ds-test", name: "DS", categoryId: "desk-stations", figure: "deskStation" }],
      },
      devices: [...school.devices, desk],
    } as PlotDocument;
    const rows = setScheduleOf(doc, "av").groups.flatMap((group) => group.rows);
    expect(rows.some((row) => row.deviceIds.includes("ds-1") && row.cells.includes("DS-1-09"))).toBe(true);
  });

  it("the Cable Schedule lists each backbone cable with the length the Bill of Materials counts", () => {
    const plan = closetPlanOf(school as never);
    const wanted = plan.backbones.flatMap((line) => line.cables.filter((item) => item.count > 0 && school.cableTypes.some((type) => type.id === item.cableTypeId)).map(() => line));
    const table = setScheduleOf(school, "cable");
    const group = table.groups.find((item) => item.heading === BACKBONE_HEADING);
    if (wanted.length === 0) return expect(group).toBeUndefined();
    expect(group!.rows).toHaveLength(wanted.length);
    const lengthAt = table.columns.findIndex((column) => column.key === "length");
    group!.rows.forEach((row, index) => {
      expect(row.cells).toHaveLength(table.columns.length);
      expect(row.cells[0]).toBe(`BB-${String(index + 1).padStart(2, "0")}`);
      const feet = backboneCableFeet(school as never, wanted[index]!);
      if (lengthAt >= 0) expect(row.cells[lengthAt]).toBe(feet === null ? "" : `${Math.round(feet)} ft`);
    });
  });

  it("the sample job has a backbone, so the test above checks real rows", () => {
    expect(closetPlanOf(school as never).backbones.length).toBeGreaterThan(0);
  });

  it("the Device Count's Total reconciles plotted devices and calls out exclusions", () => {
    const plotted = "Plotted: 52 field devices + 2 head-end controllers = 54 devices.";
    const before = setScheduleOf(school, "bom").total!;
    expect(before.at(-1)).toBe(plotted);
    const pick = school.devices.find((device) => device.placement.kind === "placed" && setScheduleOf(school, "camera").groups.some((group) => group.rows.some((row) => row.deviceIds.includes(device.id))))!;
    const doc = { ...school, devices: school.devices.map((device) => (device.id === pick.id ? { ...device, status: "existing" as const } : device)) } as PlotDocument;
    const after = setScheduleOf(doc, "bom").total!;
    expect(Number(after[5])).toBe(Number(before[5]) - 1);
    expect(after.at(-1)).toBe(`New work only. The plans and Legend also show 1 existing. ${plotted}`);
  });

  it("the Patching note prints at 4.5 pt or more on an 11x17 half-size set", () => {
    expect(PATCHING_FILL_IN_PT * halfSizeTransform().scale).toBeGreaterThanOrEqual(4.5);
  });
});
