import { afterEach, describe, expect, it } from "vitest";
import { createProject } from "../src/document/model.ts";
import { setScheduleWants } from "../src/document/set-schedules/sheets.ts";
import { allSheets } from "../src/document/sheet.ts";
import { setDerivedRooms } from "../src/sheet/derived-rooms.ts";
import { renderSetScheduleSheetSvg } from "../src/sheet/set-schedule-sheet-view.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1005: what the schedules of a job made from a walk said on the desk. */
const job = async () => (await landed(createProject({ name: "Schedules" }), await walkOf({ nodes: [
  { id: "c1", tag: "Camera 1", category: "Camera", x: 0.2, y: 0.3 }, { id: "i1", tag: "Intercom 1", category: "Intercom", x: 0.4, y: 0.3 },
] }))).document;

describe("schedule Sheets on the desk", () => {
  afterEach(() => { setDerivedRooms(new Map()); });

  it("show the room the plan gives a blank Location, as the Patching Schedule and the print do", async () => {
    const document = await job();
    const sheet = allSheets(document).find((one) => one.kind === "schedule" && (one.sheetTable?.kind === "camera" || one.alsoSchedules?.includes("camera")))!;
    expect(renderSetScheduleSheetSvg({ document, sheet })).not.toContain("Kitchen");
    setDerivedRooms(new Map(document.devices.map((one) => [one.id, one.name === "Camera 1" ? "Kitchen" : "Main Office"])));
    const svg = renderSetScheduleSheetSvg({ document, sheet });
    expect(svg).toContain("Kitchen");
    expect(svg).toContain("Main Office");
  });

  it("are never two named Schedules", async () => {
    const document = await job();
    const titles = (shared: Parameters<typeof setScheduleWants>[2]) => setScheduleWants(document, ["cable", "bom"], shared).map((want) => want.title);
    expect(titles(new Map([["cable", ["access"]], ["bom", ["av", "camera"]]]))).toEqual(["Cable Schedule and other Schedules", "Block Count and Bill of Materials and other Schedules"]);
    // One such Sheet keeps the short name.
    expect(titles(new Map([["cable", ["bom", "camera"]]]))).toEqual(["Schedules"]);
  });
});
