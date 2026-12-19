import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// One ACP, as these tests were written for (bughunt 36 hung a second in IDF 1).
import { onePanel } from "./sample-one-panel.ts";

// UI audit 37 (docs/ui/audit-ui/ROUND-37.md).
let school: PlotDocument;
beforeAll(() => {
  school = onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
}, 120_000);

/** What History calls a step, as `applyTracked` in main.ts names it. */
function step(document: PlotDocument, action: PlotAction): { name: string; next: PlotDocument } {
  const next = applyAction({ document, action });
  return { name: nameTheStep(historyLabel(action)!, action, document, next), next };
}

/** A name made from the action's own code: "Set Main Closet", "Lock Pages". */
const CODE_LIKE = /^(Place Sheet Table|Move Sheet Table|Put Schedule On Sheets|Lock Pages|Update Pages|Detach Page|Set Floor Rule|Set Main Closet|Set Riser Systems|Set Cable Rounding|Set Mounting Height)$| or (out|off|show)\b/;

describe("History names the schedule-on-a-Sheet steps (UI audit 37)", () => {
  it("says which schedule, which Sheet, and a move from a resize", () => {
    const placed = step(school, { type: "placeSheetTable", sheetId: "B1", kind: "camera" });
    expect(placed.name).toBe("Place the Camera Schedule on B01");
    const table = placed.next.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!.sheetTable!;
    expect(step(placed.next, { type: "moveSheetTable", sheetId: "B1", xIn: table.xIn + 1, yIn: table.yIn }).name).toBe("Move the Camera Schedule on B01");
    expect(step(placed.next, { type: "moveSheetTable", sheetId: "B1", xIn: table.xIn, yIn: table.yIn, widthIn: table.widthIn - 1, heightIn: table.heightIn }).name).toBe("Resize the Camera Schedule on B01");
  });

  it("names the Sheets a schedule went onto", () => {
    expect(step(school, { type: "putScheduleOnSheets", kind: "demo" }).name).toMatch(/^Put the Demolition List on (G\d\d(, G\d\d)*|Sheets)$/);
  });
});

describe("History names page and set steps the way they went (UI audit 37)", () => {
  it("locks, unlocks, updates and detaches a page by its number", () => {
    const locked = step(school, { type: "lockPages", sheetIds: ["C1"] });
    expect(locked.name).toBe("Lock C01");
    expect(step(school, { type: "lockPages", sheetIds: ["C1", "G1"], revision: "2" }).name).toBe("Lock 2 pages for Revision 2");
    expect(step(locked.next, { type: "updatePages", sheetIds: ["C1"] }).name).toBe("Unlock C01");
    // The job moves on: the card says Update, and so does History.
    const moved = applyAction({ document: locked.next, action: { type: "setMainCloset", closetId: "closet-idf1" } });
    expect(step(moved, { type: "updatePages", sheetIds: ["C1"] }).name).toBe("Update C01");
    expect(step(school, { type: "detachPage", sheetId: "C1" }).name).toBe("Detach C01");
  });

  it("puts a Sheet in or takes it out of the set, and turns For Record on or off", () => {
    const out = step(school, { type: "setSheetInSet", sheetId: "B2", inSet: false });
    expect(out.name).toBe("Take B02 out of the set");
    expect(step(out.next, { type: "setSheetInSet", sheetId: "B2", inSet: true }).name).toBe("Put B02 in the set");
    const on = step(school, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "forRecord", value: true } });
    expect(on.name).toBe("Turn For Record on");
    expect(step(on.next, { type: "editTitleBlockField", sheetId: "B1", edit: { field: "forRecord", value: false } }).name).toBe("Turn For Record off");
  });
});

describe("History names the closet, riser, cable and height steps (UI audit 37)", () => {
  it("names the closet and the floor", () => {
    expect(step(school, { type: "setMainCloset", closetId: "closet-idf1" }).name).toBe("Make IDF 1 the main closet");
    const sent = step(school, { type: "setFloorRule", buildingFloor: 1, closetId: "closet-idf1" });
    expect(sent.name).toBe("Send 1st Floor to IDF 1");
    expect(step(sent.next, { type: "setFloorRule", buildingFloor: 1, closetId: null }).name).toBe("Send 1st Floor back to the nearest closet");
  });

  it("names the one system the riser hid or showed", () => {
    const hid = step(school, { type: "setRiserSystems", hidden: ["video"] });
    expect(hid.name).toBe("Hide Video on the riser");
    expect(step(hid.next, { type: "setRiserSystems", hidden: [] }).name).toBe("Show Video on the riser");
    expect(step(school, { type: "setRiserSystems", hidden: ["video", "access"] }).name).toBe("Change what the riser shows");
  });

  it("says how cable lengths round and where a part mounts", () => {
    expect(step(school, { type: "setCableRounding", rounding: "nearest" }).name).toBe("Round cable lengths to the nearest foot");
    expect(step(school, { type: "setCableRounding", rounding: "upTenth" }).name).toBe("Round cable lengths up, unless a tenth of a foot over");
    expect(step(school, { type: "setMountingHeight", kind: "cardReader", heightIn: 44 }).name).toBe("Set the card reader to 44 in");
    expect(step(school, { type: "setMountingHeight", kind: "rex", heightIn: 6 }).name).toBe("Set the REX motion sensor to 6 in above the door frame");
  });

  it("hides, shows and takes out a board on its panel", () => {
    const panelId = school.devices.find((device) => device.name === "ACP-1-01")!.id;
    const added = applyAction({ document: school, action: { type: "addPanelBoard", panelId, model: "MR52" } });
    const hid = step(added, { type: "setPanelBoard", panelId, position: "C", hidden: true });
    expect(hid.name).toBe("Hide board C on ACP-1-01");
    expect(step(hid.next, { type: "setPanelBoard", panelId, position: "C", hidden: false }).name).toBe("Show board C on ACP-1-01");
    expect(step(hid.next, { type: "setPanelBoard", panelId, position: "D", hidden: true }).name).toBe("Take out board D on ACP-1-01");
    expect(step(added, { type: "setPanelBoard", panelId: "ACP-1-01", position: "c", hidden: true }).name).toBe("Hide board C on ACP-1-01");
  });

  it("leaves no step named from its code", () => {
    const actions: PlotAction[] = [
      { type: "setMainCloset", closetId: "closet-mdf" },
      { type: "setCableRounding", rounding: "up" },
      { type: "lockPages", sheetIds: ["D1"] },
      { type: "setSheetInSet", sheetId: "B1", inSet: false },
    ];
    for (const action of actions) expect(step(school, action).name).not.toMatch(CODE_LIKE);
  });
});

describe("the Libraries tab while a symbol is armed (UI audit 37)", () => {
  const read = (file: string) => readFileSync(file, "utf8");

  it("keeps the placing bar inside a canvas narrower than 578", () => {
    const css = read("src/styles/chrome.css");
    const stack = css.slice(css.indexOf(".command-stack {"), css.indexOf("}", css.indexOf(".command-stack {")));
    expect(stack).toContain("min-width: min(578px, 100%)");
    const region = '.region-tool-bar:has(> [data-slot-shows="command"]) {';
    expect(css.slice(css.indexOf(region), css.indexOf("}", css.indexOf(region)))).toContain("min-width: min(578px, calc(100% - var(--sp-4)))");
    // A phone's stack keeps fitting its own words.
    expect(css).toContain(`.is-phone ${region}\n  min-width: 0;`);
  });

  it("arms a symbol the way a Block arms: no toast, and the panel over the plan steps aside", () => {
    const place = read("src/sheet/library-place.ts");
    const arm = place.slice(place.indexOf("export function armSymbol("), place.indexOf("/** A press on a card"));
    expect(arm).toContain("closeOverlaidLeftPanel();");
    expect(arm).toContain("`Click the plan to place ${symbol.name}. R turns it, Esc stops.`");
    // "Click …" is a status-line word, not a toast (main.ts toastWorthy).
    const main = read("src/main.ts");
    expect(main.slice(main.indexOf("function toastWorthy("))).toContain("/^(Set|Click|Pick|Type|Drag|Choose|Press) /");
  });

  it("says a card's two ways to place in plain words", () => {
    for (const file of ["src/sheet/library-panel.ts", "src/sheet/stencil-search.ts"]) {
      expect(read(file)).toContain("Drag it onto the Viewport, or click it and then click the Viewport.");
      expect(read(file)).not.toContain("click then click");
    }
  });
});
