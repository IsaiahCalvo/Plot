import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setScheduleOf, tableRows } from "../src/document/set-schedules/index.ts";
import { avDevices, avScheduleTitle } from "../src/document/set-schedules/av.ts";
import { setScheduleWants } from "../src/document/set-schedules/sheets.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));

/** The demo job with three intercoms on it and no paging: Rock Center's K sheet. */
function intercomsOnly(): PlotDocument {
  const document = demo();
  const camera = document.devices.find((device) => device.name === "C-1-01")!;
  const intercoms = [1, 2, 3].map((n) => ({ ...camera, id: `ic-${n}`, blockId: "block-ic", seriesId: "series-ic", name: `IC-1-0${n}`, sequence: n }));
  return { ...document, devices: [...document.devices, ...intercoms] };
}

describe("SE-011 K01: an intercom-only job titles its K schedule Intercom Schedule", () => {
  it("keeps AV and Paging Schedule when the job has no intercoms", () => {
    expect(avScheduleTitle(demo())).toBe("AV and Paging Schedule");
  });

  it("titles the schedule and its Sheet Intercom Schedule when every row is an intercom", () => {
    const document = intercomsOnly();
    expect(avDevices(document)).toHaveLength(3);
    expect(setScheduleOf(document, "av").title).toBe("Intercom Schedule");
    expect(setScheduleWants(document, ["av"]).map((want) => want.title)).toEqual(["Intercom Schedule"]);
  });
});

describe("SE-011 N01: the camera schedule's Installation Detail prints the code alone", () => {
  it("prints N1, not N1(O01)", () => {
    const rows = tableRows(setScheduleOf(demo(), "camera"));
    const column = rows[0]!.indexOf("Installation Detail");
    const details = rows.slice(1).map((row) => row[column]!).filter(Boolean);
    expect(details.length).toBeGreaterThan(0);
    for (const text of details) expect(text).not.toContain("(");
  });
});
