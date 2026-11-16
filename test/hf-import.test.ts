import { describe, expect, it } from "vitest";
import { defaultStencil } from "../src/document/device.ts";
import { deviceWordsOf, namesADevice, roomsFromPlans, type PlanRead } from "../src/sheet/room-match.ts";

/** Rocket (ClickUp job 146 gap 8): the design's camera tags became Locations "Ms-dual-1" and "Wap". */
describe("room finder skips words that name a device", () => {
  const words = deviceWordsOf({ devices: [{ name: "C-1-01" }] as never, stencil: defaultStencil() });
  it.each(["MS-DUAL-1", "C-1-01", "WAP", "WAP 3", "CR-2-14"])("%s names a device", (text) => expect(namesADevice(text, words)).toBe(true));
  it.each(["OFFICE 104", "LOBBY", "IDF-1", "MDF", "CLASSROOM", "STAIR 2", "MECH-ELEC"])("%s is a room", (text) => expect(namesADevice(text, words)).toBe(false));

  it("fills the room, not the tag beside the camera", async () => {
    const doc = {
      stencil: defaultStencil(),
      devices: [{ id: "d1", name: "C-1-01", placement: { kind: "placed", sheetId: "s1", xIn: 5, yIn: 5, widthIn: 0.3, heightIn: 0.3 }, fields: {} }],
      sections: [{ letter: "B", sheets: [{ id: "s1", shapes: [], viewport: { underlay: { source: { kind: "pdf", fileName: "a.pdf", page: 1, bytesBase64: "" }, placement: { xIn: 0, yIn: 0, widthIn: 20, heightIn: 10 } } } }] }],
    };
    const label = (text: string, xIn: number) => ({ text, xIn, yIn: 5, px: xIn, py: 5, box: [xIn, 5, xIn, 5] as const });
    const read = async (): Promise<PlanRead> => ({ labels: [label("MS-DUAL-1", 5.2), label("WAP", 5.1), label("LIBRARY", 6.5)], mask: null, pxPerIn: 1, x0: 0, y0: 0 });
    expect(await roomsFromPlans(doc as never, read)).toEqual([{ deviceId: "d1", room: "Library" }]);
  });
});
