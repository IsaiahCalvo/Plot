import { describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { actionsForEdits, gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

/** Two floors of cameras, each floor its own closet. */
function twoClosets(): PlotDocument {
  let doc = schoolJob(2, { cameras: 2, doors: 0 });
  doc = withClosets(doc, [
    { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
    { id: "idf2", name: "IDF 2", floor: 2 },
  ]);
  return act(doc, { type: "setMainCloset", closetId: "mdf" });
}

const camera = (doc: PlotDocument, name: string) => doc.devices.find((device) => device.name === name)!;
const closetOf = (doc: PlotDocument, name: string) => patchingRowsOf(doc).find((row) => row.tag === name)?.closet;
const riserCloset = (doc: PlotDocument, name: string) => buildRiserModel(doc).groups.find((group) => group.deviceIds.includes(camera(doc, name).id))?.closetId;

describe("a Device's closet set from the Patching Schedule", () => {
  it("offers the job's closets in the Closet column", () => {
    const view = gridViewOf(twoClosets(), "patching");
    const closet = view.columns.find((column) => column.key === "closet");
    expect(closet?.readOnly).toBe(false);
    expect(view.closetSource?.map((item) => item.label)).toEqual(["MDF (1-03)", "IDF 2"]);
  });

  it("sends the row's Device to the picked closet, and the riser follows", () => {
    let doc = twoClosets();
    const view = gridViewOf(doc, "patching");
    const cam = camera(doc, "C-2-01");
    const actions = actionsForEdits(view, [{ deviceId: cam.id, key: "closet", value: "mdf (1-03)" }]);
    expect(actions).toEqual([{ type: "setHomeCloset", deviceIds: [cam.id], closetId: "mdf" }]);
    for (const action of actions) doc = act(doc, action as never);
    expect(closetOf(doc, "C-2-01")).toBe("MDF (1-03)");
    expect(riserCloset(doc, "C-2-01")).toBe("mdf");
  });

  it("takes a short name, gives the choice back with Plot's pick, and refuses an unknown name", () => {
    let doc = twoClosets();
    const cam = camera(doc, "C-2-01");
    const short = actionsForEdits(gridViewOf(doc, "patching"), [{ deviceId: cam.id, key: "closet", value: "MDF" }]);
    expect(short[0]).toMatchObject({ closetId: "mdf" });
    doc = act(doc, short[0] as never);
    const back = actionsForEdits(gridViewOf(doc, "patching"), [{ deviceId: cam.id, key: "closet", value: "Plot's pick" }]);
    expect(back[0]).toMatchObject({ closetId: null });
    doc = act(doc, back[0] as never);
    expect(riserCloset(doc, "C-2-01")).toBe("idf2");
    expect(() => actionsForEdits(gridViewOf(doc, "patching"), [{ deviceId: cam.id, key: "closet", value: "IDF 9" }])).toThrow(/No closet is named IDF 9/);
  });

  it("writes nothing when the picked closet is the one it already runs to", () => {
    const doc = twoClosets();
    const cam = camera(doc, "C-2-01");
    expect(actionsForEdits(gridViewOf(doc, "patching"), [{ deviceId: cam.id, key: "closet", value: "IDF 2" }])).toEqual([]);
  });
});
