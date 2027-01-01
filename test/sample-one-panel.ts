import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";

/**
 * The Sample School with one ACP, as it was before bughunt 36 hung ACP-1-02 in IDF 1 for the wing's
 * doors: ACP-1-02 deleted and the west exit's reader and the kitchen door homed to the MDF again, so every door
 * lands on ACP-1-01 and CR-1-06 runs on over the backbone to it. The tests that hold Plot's panel
 * mechanics to a six-door panel use this.
 */
export function onePanel(document: PlotDocument): PlotDocument {
  const id = (name: string) => document.devices.find((device) => device.name === name)!.id;
  const actions = [
    { type: "deleteDevice", deviceId: id("ACP-1-02") },
    // Back to the floor's own pick (the MDF): the west exit's reader and the kitchen door.
    { type: "setHomeCloset", deviceIds: [id("CR-1-02"), id("CR-1-05"), id("DC-1-05")], closetId: null },
    // This one panel serves every closet, as an ACP did before KAL-1008.
    { type: "setPanelDoors", deviceId: id("ACP-1-01"), from: "any" },
  ] as PlotAction[];
  const doc = actions.reduce((one, action) => applyAction({ document: one, action }), document);
  // Its revision 0 went out with one panel, so no door is held on the two-panel ports the Sample School issued (bughunt 38).
  return { ...doc, issues: doc.issues?.map(({ doorPorts: _two, ...issue }) => issue) };
}
