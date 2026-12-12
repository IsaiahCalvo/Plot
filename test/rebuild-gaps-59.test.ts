import { describe, expect, it } from "vitest";
import { enclosureRows } from "../src/document/gear-model/enclosure-schedule.ts";

/** ClickUp rebuild job 59 (Waldo) gap 8: an existing ACM8 printed a blank part on the Enclosure Schedule. */
describe("rebuild gap 59-8", () => {
  it("names an existing panel's typed model, marked existing", () => {
    const panel = { name: "ACP-1-01", status: "existing", fields: { model: "ACM8" } };
    const gear = [{
      closet: { key: "c", name: "IT Closet", floor: 1, setting: { wall: "existing" }, headEnds: [panel] },
      wall: [{ kind: "controller", tag: "ACP-1-01", panelTag: "ACP-1-01", partNumber: "", maker: "", description: "", byOthers: false }],
    }] as never;
    const [row] = enclosureRows(gear, () => null);
    expect(row?.partNumber).toBe("ACM8 (existing)");
  });
});
