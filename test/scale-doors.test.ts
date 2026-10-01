import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { parsePlot } from "../src/document/model.ts";
import { scheduleRowsOf } from "../src/document/schedule.ts";

describe("Door Schedule finds the Demo's front door (critique 5, finding 8)", () => {
  it("pairs the reader beside the frame with the contact over the pair of doors", () => {
    const demo = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
    const rows = scheduleRowsOf(demo, "door");
    const front = rows.find((row) => row.reader === "CR-1-01");
    expect(front).toMatchObject({ reader: "CR-1-01", contact: "DC-1-01" });
    expect(rows.some((row) => row.tag === "DC-1-01")).toBe(false);
  });

  it("does not pair two readers, or a reader with a contact that has a nearer reader", () => {
    let d = applyAction({ document: createProject({ name: "Doors" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    // Unscaled plan: 0.5 in joins, 1 in pairs a lone reader and a lone contact.
    for (const [blockId, xIn, yIn] of [["block-cr", 5, 5], ["block-cr", 5.8, 5], ["block-cr", 12, 5], ["block-dc", 12.7, 5], ["block-cr", 13.3, 5]] as const) {
      d = applyAction({ document: d, action: { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn } });
    }
    const rows = scheduleRowsOf(d, "door");
    // CR-1-01 and CR-1-02 stay apart; DC-1-01 pairs with its nearest reader CR-1-04 (0.6 in), not CR-1-03 (0.7 in).
    expect(rows.find((row) => row.contact === "DC-1-01")).toMatchObject({ reader: "CR-1-04" });
    expect(rows.filter((row) => row.reader === "CR-1-01" || row.reader === "CR-1-02").every((row) => row.contact === "")).toBe(true);
  });
});
