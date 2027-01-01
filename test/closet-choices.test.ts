import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { closetPlanOf } from "../src/document/closets.ts";
import { choiceKey, closetChoicesOf } from "../src/document/wall-fields/closet-choices.ts";
import { overrideRows, overridesOnSheet } from "../src/document/overrides-list.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/** BUILD-PLAN slice 10's leftover: the closet's four choices live in the one overrides store. */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

const run = (doc: PlotDocument, actions: readonly PlotAction[]): PlotDocument => actions.reduce((next, action) => applyAction({ document: next, action }), doc);
const texts = (doc: PlotDocument): string[] => wallFieldSet(doc).columns.flatMap((c) => [c.title, ...c.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []))]);
const sheet = (doc: PlotDocument, id: string) => doc.sections.flatMap((s) => s.sheets).find((one) => one.id === id)!;
const CHOICES: PlotAction[] = [
  { type: "setClosetSetting", closetKey: "closet-mdf", network: "edc", rack: "18", switchMaker: "meraki" },
  { type: "setClosetSetting", closetKey: "closet-idf1", wall: "existing" },
];

describe("closet choices in the overrides store", () => {
  it("keeps each choice under wall/<closet>/choice/<prop>, and Plot's own choice drops it", () => {
    const doc = run(school, CHOICES);
    expect(Object.keys(doc.overrides ?? {}).sort()).toEqual([choiceKey("closet-idf1", "wall"), choiceKey("closet-mdf", "network"), choiceKey("closet-mdf", "rack"), choiceKey("closet-mdf", "switches")]);
    // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
    expect(closetPlanOf(doc).closets.find((c) => c.id === "closet-mdf")!.contents).toContain("SW (By Contractor)");
    const back = run(doc, [{ type: "setClosetSetting", closetKey: "closet-mdf", network: "others", rack: "auto", switchMaker: "aruba" }, { type: "setClosetSetting", closetKey: "closet-idf1", wall: "new" }]);
    expect(back.overrides).toBeUndefined();
    expect(back.closets).toEqual(school.closets);
    expect(texts(back)).toEqual(texts(school));
  });

  it("opens an old PLT's closetSettings as store entries and draws the same", () => {
    const now = run(school, CHOICES);
    const raw = JSON.parse(serializePlot(now)) as Record<string, unknown>;
    delete raw.overrides;
    // The old PLT also kept Plot's own choices; those stay out of the store.
    raw.closetSettings = [{ key: "closet-mdf", network: "edc", rack: "18", switchMaker: "meraki", wall: "new" }, { key: "closet-idf1", wall: "existing", network: "others" }];
    const old = parsePlot(JSON.stringify(raw));
    expect(Object.keys(old.overrides ?? {}).sort()).toEqual(Object.keys(now.overrides ?? {}).sort());
    expect("closetSettings" in old).toBe(false);
    expect(texts(old)).toEqual(texts(now));
    expect(closetPlanOf(old).closets).toEqual(closetPlanOf(now).closets);
    expect(closetChoicesOf(parsePlot(serializePlot(old)))).toEqual(closetChoicesOf(now));
  });

  it("lists each choice on its G Sheet's page card, and Use Plot's choice puts the riser words back", () => {
    const doc = run(school, CHOICES);
    const rows = overrideRows(doc);
    expect(rows.every((row) => row.used)).toBe(true);
    expect(overridesOnSheet(doc, sheet(doc, "G2")).map((row) => row.words).sort()).toEqual([
      "Rack in MDF (120): 18U wall rack",
      // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
      "Rack, switches, UPS and PDU in MDF (120): by you",
      "Switches in MDF (120): Cisco Meraki MS130",
    ]);
    expect(rows.find((row) => row.key === choiceKey("closet-idf1", "wall"))!.words).toBe("Wall in IDF 1 (110): existing wall, field verify");
    const reset = run(doc, [{ type: "resetOverride", key: choiceKey("closet-mdf", "network") }]);
    expect(closetPlanOf(reset).closets.find((c) => c.id === "closet-mdf")!.contents).toContain("SW (By Others)");
  });

  it("follows the Inside words he types: SW (By EDC) is his choice, SW (By Others) is Plot's", () => {
    let doc = run(school, [{ type: "editCloset", closetId: "closet-mdf", patch: { contents: ["PP (C6)", "SW (By EDC)"] } }]);
    expect(doc.overrides?.[choiceKey("closet-mdf", "network")]?.value).toBe("edc");
    doc = run(doc, [{ type: "editCloset", closetId: "closet-mdf", patch: { contents: ["PP (C6)", "SW (By Others)"] } }]);
    expect(doc.overrides).toBeUndefined();
  });

  it("plot closet wall sets each choice and --plot puts Plot's back", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-choices-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: school, path: path.join(root, "School", "School.plt") });
      const plot = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      await plot("closet", "wall", "School", "MDF", "--rack", "6", "--switches", "meraki");
      const list = (await plot("closet", "list", "School")).closets as { name: string; rack: string; switches: string; yourChoices: string[] }[];
      // --rack 6 is the true 6U pick "6e", Hillsdale Verkada calculator 3.7 row 46 (owner OK 2026-12-02).
      expect(list.find((c) => c.name === "MDF")).toMatchObject({ rack: "6e", switches: "meraki", yourChoices: ["rack", "switches"] });
      const words = ((await plot("override", "list", "School")).overrides as { words: string; by: string }[]).map((one) => `${one.by}: ${one.words}`);
      expect(words.sort()).toEqual(["cli: Rack in MDF (120): 6U wall rack", "cli: Switches in MDF (120): Cisco Meraki MS130"]);
      await plot("closet", "wall", "School", "MDF", "--plot", "rack");
      const after = parsePlot(readFileSync(path.join(root, "School", "School.plt"), "utf8"));
      expect(Object.keys(after.overrides ?? {})).toEqual([choiceKey("closet-mdf", "switches")]);
      await expect(plot("closet", "wall", "School", "MDF", "--plot", "rack")).rejects.toThrow(/already uses Plot's choice/);
      await expect(plot("closet", "wall", "School", "MDF", "--plot", "door")).rejects.toThrow(/--plot takes wall, network, rack, switches or all/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
