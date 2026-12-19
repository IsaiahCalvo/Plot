import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * The Sample School's main entry on library A5 (electric strike, REX motion), as the sample shipped it
 * before 2026-11-03. Isaiah made the sample's main entry a plain A1 door (card reader, door contact, lock,
 * no REX); the tests that hold a fail-secure strike door beside the fail-safe A1 doors use this.
 */
export function strikeMainEntry(document: PlotDocument): PlotDocument {
  const library = builtinTypicalsLibrary();
  const typical = library.typicals.find((t) => t.id === "lib-door-a5")!;
  const reader = document.devices.find((device) => device.name === "CR-1-01")!;
  const actions = [
    { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id: "sample-door-a5" },
    { type: "setDeviceTypical", deviceIds: [reader.id], value: { kind: "ref", typicalId: "sample-door-a5" } },
  ] as PlotAction[];
  return actions.reduce((one, action) => applyAction({ document: one, action }), document);
}
