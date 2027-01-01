import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// One ACP, as these tests were written for (bughunt 36 hung a second in IDF 1).
import { onePanel } from "./sample-one-panel.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { patchingPagesOf } from "../src/document/patching.ts";
import { setScheduleOf, tableRows } from "../src/document/set-schedules/index.ts";
import { tableData } from "../src/document/tables/index.ts";
import { otherRowChanges } from "../src/agent/row-changes.ts";
import { chipLabel, noteMirrorHtml, tokenSpans } from "../src/sheet/note-chips.ts";
import { movePlanBarHtml } from "../src/sheet/move-plan.ts";

/** UI audit 11: the Left list of round 10 (docs/ui/audit-ui/ROUND-11.md). */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));
const acp = (doc: PlotDocument) => panelJob(doc).builds.find((build) => build.panel.tag === "ACP-1-01")!;

beforeAll(() => {
  sample();
}, 180000);

describe("UI audit 11", { timeout: 60000 }, () => {
  it("prints each wire of a Mercury input on its own screw, and says the screws have no + or −", () => {
    const rows = terminationRows(acp(sample()).landings[0]!);
    const panel = (cable: string, color: string) => rows.find((row) => row.cable === cable && row.color === color)?.panel;
    expect([panel("L3", "Red"), panel("L3", "Black")]).toEqual(["Reader 1 IN1 (1st)", "Reader 1 IN1 (2nd)"]);
    expect([panel("L2", "White"), panel("L2", "Green")]).toEqual(["Reader 1 IN2 (1st)", "Reader 1 IN2 (2nd)"]);
    // I01 names the input once.
    const i01 = tableRows(setScheduleOf(sample(), "access")).find((row) => row.includes("D-1-06"))!;
    expect(i01.join(" ")).toContain("DC(L3)-Reader 1 IN1 / REX(L2)-Reader 1 IN2");
  });

  it("prints the Patching Schedule in switch and port order with no sort picked, empties last", () => {
    const rows = patchingPagesOf(sample()).flat().flatMap((line) => (line.kind === "row" ? [line.row] : []));
    const sw = rows.filter((row) => row.switch === "SW-1-01");
    expect(sw.slice(0, 3).map((row) => row.switchPort)).toEqual(["1", "2", "3"]);
    expect(sw[0]!.tag).toBe("C-1-17");
    const ports = sw.map((row) => Number(row.switchPort)).filter(Number.isFinite);
    expect(ports).toEqual([...ports].sort((a, b) => a - b));
  });

  it("names a door one way on I01, H02 and the Termination Schedule, and fills Lock Type from the Typical", () => {
    const names = acp(sample()).landings.map((landing) => landing.door.name);
    expect(names).toEqual(["D-1-06", "D-1-02", "D-1-03", "D-1-04", "D-1-05", "Main Entry"]);
    // Then the intercom door whose strike runs on the panel's lock supply, a row of its own (bughunt 17).
    const intercoms = (acp(sample()).intercomLocks ?? []).map((item) => item.door.name);
    expect(tableData(sample(), "termination").rows.map((row) => row.cells[2])).toEqual([...names, ...intercoms]);
    const table = tableRows(setScheduleOf(sample(), "access"));
    const at = table[0]!.indexOf("Point Name");
    const lock = table[0]!.findIndex((cell) => cell.startsWith("Lock Type"));
    const corridor = table.find((row) => row[at] === "D-1-06")!;
    // UI audit 12: A1 unlocks on a fire alarm, so its lock is fail safe (typical-gen/lock-fail.ts).
    expect(corridor[lock]).toBe("Fail Safe");
  });

  it("says what else a typed cell moved", () => {
    const before = { columns: [{ header: "Door" }, { header: "Port" }], rows: [{ key: "a", cells: ["D-1-02", "Reader 2"] }, { key: "b", cells: ["D-1-06", "Reader 1"] }] };
    const after = { columns: before.columns, rows: [{ key: "a", cells: ["D-1-02", "Reader 1"] }, { key: "b", cells: ["D-1-06", "Reader 2"] }] };
    expect(otherRowChanges(before, after, "a", 0)).toEqual(["D-1-06's Port from Reader 1 to Reader 2"]);
  });

  it("shows a page reference as a chip the token's own width", () => {
    expect(chipLabel(sample(), "{sheet:riser}")).toBe("Riser · C01");
    expect(tokenSpans("See {sheet:riser} now")).toEqual([{ start: 4, end: 17, token: "{sheet:riser}" }]);
    expect(noteMirrorHtml(sample(), "See {sheet:riser}")).toContain('<span class="nl-chip" data-chip="Riser · C01">{sheet:riser}</span>');
  });

  it("names the arrow keys in Move plan's strip", () => {
    expect(movePlanBarHtml()).toContain("Drag or use the arrow keys");
  });
});
