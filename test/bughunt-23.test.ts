// Bughunt 23: bughunts 21 and 22's left lists (docs/ui/build-v4/BUGHUNT-23.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { floorLabel, floorsApart, floorText, parseFloor, ROOF_FLOOR } from "../src/document/floor-label.ts";
import { floorName } from "../src/document/riser/riser-words.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { cableMaxRunFt, estimatesOver } from "../src/document/max-run.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { indoorOutside } from "../src/document/indoor-outdoor.ts";
import { missingFacts } from "../src/document/spec-facts.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { applyScheduleExcelOn, type ScheduleExcelRow } from "../src/document/schedule.ts";
import { deviceField } from "../src/document/device.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { checkTypicalSpec } from "../src/agent/check.ts";
import { DOOR_VERKADA_GATE } from "../src/document/typical-gen/presets/door-verkada-gate.ts";
import { retitleForFloor } from "../src/document/duplicate.ts";
import { floorsHtml } from "../src/sheet/closets-pane-parts.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const riserWords = (doc: PlotDocument, id: string): string[] => {
  const sheet = allSheets(doc).find((one) => one.id === id)!;
  return riserItemsForSheet(doc as unknown as RiserHost & { cableTypes: PlotDocument["cableTypes"] }, sheet).flatMap((item) => (item.kind === "text" ? [item.text] : []));
};
const planOrder = (doc: PlotDocument) => doc.sections.find((s) => s.letter === "B")!.sheets.map((s) => `${drawingNumber(s.id)} ${floorLabel(s.buildingFloor)}`);

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh23-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 23: a mezzanine and the roof (bughunt 21 Left 2, bughunt 22 Left 1)", () => {
  it("reads M1, Mezzanine, R and Roof, and leaves old floors as they were", () => {
    expect(parseFloor("M1")).toBe(1.5);
    expect(parseFloor("Mezzanine")).toBe(1.5);
    expect(parseFloor("mezz")).toBe(1.5);
    expect(parseFloor("Floor 2 Mezzanine")).toBe(2.5);
    expect(parseFloor("R")).toBe(ROOF_FLOOR);
    expect(parseFloor("Roof")).toBe(ROOF_FLOOR);
    expect(parseFloor("2")).toBe(2);
    expect(parseFloor("P1")).toBe(-1);
    expect(parseFloor("M0")).toBeNull();
    expect(floorText(1.5)).toBe("Mezzanine");
    expect(floorText(2.5)).toBe("Floor 2 Mezzanine");
    expect(floorText(ROOF_FLOOR)).toBe("Roof");
    expect(floorText(2)).toBe("Floor 2");
    expect(floorName(1.5)).toBe("Mezzanine");
    expect(floorName(ROOF_FLOOR, "Tower")).toBe("Tower, Roof");
    expect(floorName(2)).toBe("2nd Floor");
    expect(floorLabel(1.5)).toBe("M1");
    expect(floorLabel(ROOF_FLOOR)).toBe("R");
    // The roof is one floor over the job's top floor; a mezzanine half a floor over its floor.
    expect(floorsApart(ROOF_FLOOR, 7, [1, 3, 7])).toBe(1);
    expect(floorsApart(ROOF_FLOOR, 1, [1, 3, 7])).toBe(7);
    expect(floorsApart(1.5, 1)).toBe(0.5);
    expect(retitleForFloor("Ninth Floor Security Plan", 9, ROOF_FLOOR)).toBe("Roof Security Plan");
    expect(retitleForFloor("First Floor Plan", 1, 1.5)).toBe("Mezzanine Plan");
  });

  it("tags, sorts and prints a mezzanine and the roof on the riser", { timeout: 240000 }, async () => {
    const JOB = "Plant";
    await ok("job", "new", JOB, "--name", "Plant");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor Plan", "--floor", "2");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Mezzanine Plan", "--floor", "M1");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Roof Plan", "--floor", "Roof");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
    await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 2", "--room", "210");
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B03", "--at", "10,8");
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B04", "--at", "10,8");
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B02", "--at", "10,8");
    const doc = docOf(JOB);
    const tags = doc.devices.map((d) => d.name).sort();
    expect(tags).toEqual(["C-2-01", "C-M1-01", "C-R-01"]);
    const model = buildRiserModel(doc as unknown as RiserHost);
    expect(model.buildings[0]!.floors).toEqual([ROOF_FLOOR, 2, 1.5, 1]);
    const words = riserWords(doc, "C1");
    expect(words).toContain("Mezzanine");
    expect(words).toContain("Roof");
    expect(words.some((w) => /9\d\dth|1000/.test(w))).toBe(false);
    // The Sheets list reads the floors the same way.
    const list = (await ok("sheet", "list", JOB)) as { sheet: string; floor: string }[];
    expect(list.filter((one) => one.sheet.startsWith("B")).map((one) => one.floor)).toEqual(["1", "2", "M1", "R"]);
  });
});

describe("bughunt 23: plan Sheets numbered by floor (bughunt 22 Left 2)", () => {
  it("numbers P2, P1, 1, 2 in one step, and leaves a job alone until asked", { timeout: 240000 }, async () => {
    const JOB = "Midrise";
    await ok("job", "new", JOB, "--name", "Midrise");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Level P2 Plan", "--floor", "P2");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Level P1 Plan", "--floor", "P1");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor Plan", "--floor", "2");
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B02", "--at", "10,8");
    const before = docOf(JOB);
    // Added out of order, the numbers stay as they were: nothing renumbers by itself.
    expect(planOrder(before)).toEqual(["B01 1", "B02 P2", "B03 P1", "B04 2"]);
    await ok("sheet", "number-by-floor", JOB);
    const after = docOf(JOB);
    expect(planOrder(after)).toEqual(["B01 P2", "B02 P1", "B03 1", "B04 2"]);
    // The camera on the P2 plan moved with its Sheet.
    const cam = after.devices.find((d) => d.name === "C-P2-01")!;
    expect(cam.placement.kind === "placed" && drawingNumber(cam.placement.sheetId)).toBe("B01");
    // A second time changes nothing.
    await ok("sheet", "number-by-floor", JOB);
    expect(planOrder(docOf(JOB))).toEqual(["B01 P2", "B02 P1", "B03 1", "B04 2"]);
  });
});

describe("bughunt 23: the site plan, the gate and the long runs (bughunt 21 Left 3 to 6)", { timeout: 300000 }, () => {
  const JOB = "Yard";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", "Yard");
    await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"));
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Site Plan", "--floor", "1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "Guard Shack", "--room", "S100", "--building", "Guard House");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "30,4");
    await ok("closet", "spot", JOB, "Guard Shack", "--sheet", "B02", "--at", "6,6");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "30.5,4.5", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B02", "--at", "7,7", "--location", "Guard Shack");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "8,6", "--door", "S101", "--panel", "ACP-1-01", "--closet", "Guard Shack");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "2,20", "--door", "180", "--panel", "ACP-1-01");
  }, 300000);

  it("hangs a site plan Device under its closet's building on the riser (Left 3)", () => {
    const doc = docOf(JOB);
    const model = buildRiserModel(doc as unknown as RiserHost);
    const cam = doc.devices.find((d) => d.name === "C-1-01")!;
    const group = model.groups.find((g) => g.deviceIds.includes(cam.id))!;
    expect(group.building).toBe("Guard House");
  });

  it("brings in the vehicle gate Typical D2 from the maker's documents (Left 4)", async () => {
    const d2 = builtinTypicalsLibrary().typicals.find((t) => typicalCode(t) === "D2")!;
    expect(d2.subtitle).toMatch(/Vehicle Gate/);
    expect(d2.parts.map((p) => p.partNumber).filter(Boolean)).toEqual(["TD53"]);
    const check = checkTypicalSpec(DOOR_VERKADA_GATE);
    expect(check.pass).toBe(true);
    expect(DOOR_VERKADA_GATE.cables.find((c) => c.code === "E1")!.homeTerminals).toEqual({ Red: "EXIT", Black: "COM" });
    // The visual check: a vehicle slide gate draws no lever on either face.
    expect((DOOR_VERKADA_GATE.context as { trim?: unknown }).trim).toEqual({ entry: "none", exit: "none" });
    await ok("device", "add", JOB, "--block", "IC", "--sheet", "B02", "--at", "4,8", "--typical", "D2", "--closet", "Guard Shack");
    const doc = docOf(JOB);
    expect(doc.typicals.some((t) => typicalCode(t) === "D2")).toBe(true);
    // The pedestal is its box: Issue asks for no back box.
    expect(missingFacts(doc as never, doc.devices.find((d) => d.name.startsWith("IC-"))!)).not.toContain("backBox");
    const check2 = await ok("check", JOB, "D2");
    expect(check2.pass).toBe(true);
    // Its two cables carry two tags; the PoE cable runs to the guard shack's switch, the relay pair stays at the gate.
    const shown = (await ok("schedule", "show", JOB, "cable")) as { rows?: { cells: Record<string, string> }[]; groups?: { rows: { cells: Record<string, string> }[] }[] };
    const rows = (shown.groups ?? [shown]).flatMap((g) => g.rows ?? []).map((r) => r.cells).filter((c) => c.From === "IC-1-01");
    const tags = rows.map((c) => c["Cable Tag"]).sort();
    expect(tags).toHaveLength(2);
    expect(tags[0]).toMatch(/^IC-01-\d\d$/);
    expect(tags[1]).toMatch(/^IC-D-01-\d\d$/);
    const poe = rows.find((c) => c.Cable === "A7")!;
    expect(poe["Termination Location"]).toBe("Guard Shack (S100)");
    const relay = rows.find((c) => c.Cable === "E1")!;
    expect(relay.Pathway).toBe("Estimate: at the door");
    expect(relay.Terminations).toBe("Red: EXIT, Black: COM");
  });

  it("warns when a door's reader run is past Verkada's limit, and names a nearer panel (Left 5)", () => {
    const doc = docOf(JOB);
    const type = (code: string) => doc.cableTypes.find((t) => t.code === code)!;
    expect(cableMaxRunFt(type("L"))).toBe(250);
    expect(cableMaxRunFt(type("L5"))).toBe(250);
    expect(cableMaxRunFt(type("L4"))).toBe(1500);
    expect(cableMaxRunFt(type("L3"))).toBe(1500);
    expect(cableMaxRunFt(type("A1"))).toBe(295);
    expect(cableMaxRunFt(type("E2"))).toBeNull();
    // CR-1-02 sits across the plan from its panel: past the 250 ft Verkada gives a reader on 22 AWG.
    const over = estimatesOver(doc as never).find((o) => o.tag === "CR-1-02");
    expect(over!.lengthFt).toBeGreaterThan(250);
    const warning = setWarnings(doc).find((w) => w.kind === "estimateTooLong" && w.deviceId === over!.deviceId)!;
    expect(setWarningText(warning)).toMatch(/^CR-D-01-02 \(CR-1-02\) on B01 is about \d+ ft by Plot's estimate\. A card reader on 22 AWG stops at 250 ft\. Land CR-1-02 on a panel nearer the door, or draw its route to measure it\.$/);
    // A limit he types is his: 0 means none, so the warning goes.
    let loose = doc;
    for (const reader of doc.cableTypes.filter((t) => /card reader/i.test(t.application))) {
      loose = applyAction({ document: loose, action: { type: "editCableType", cableTypeId: reader.id, patch: { maxRunFt: 0 } } });
    }
    expect(estimatesOver(loose as never).some((o) => o.tag === "CR-1-02")).toBe(false);
  });

  it("warns when an indoor cable rides the backbone to another building (Left 6)", () => {
    const doc = docOf(JOB);
    const found = indoorOutside(doc as unknown as RiserHost);
    const gate = found.find((item) => item.tag === "CR-1-01")!;
    expect(gate.codes).toContain("L");
    const warning = setWarnings(doc).find((w) => w.kind === "indoorOutside" && w.deviceId === gate.deviceId)!;
    expect(setWarningText(warning)).toBe("Indoor cable outdoors: CR-1-01's L is rated for indoors only, and it rides the backbone from Guard Shack in Guard House to MDF. Use a cable rated for outdoors, or land CR-1-01 on a panel in Guard Shack.");
    // The door in the main building rides no backbone.
    expect(found.some((item) => item.tag === "CR-1-02")).toBe(false);
  });

  it("says each floor goes to its nearest closet only where a floor has two (Left 1 of bughunt 21)", () => {
    const doc = docOf(JOB);
    const html = floorsHtml(doc, buildRiserModel(doc as unknown as RiserHost), true);
    expect(html).not.toContain("Nearest (");
    expect(html).toContain("Nearest closet: MDF");
  });
});

describe("bughunt 23: No port, Excel Mount Height and the floor rule's words (bughunt 22 Left 3, 4)", { timeout: 300000 }, () => {
  const JOB = "Ports";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", "Ports");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "150");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "3,3", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "30,3", "--location", "IDF 1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
    await ok("panel", "set", JOB, "ACP-1-02", "--model", "AC42");
    for (const [i, x] of [4, 5, 6, 7, 8].entries()) {
      await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},6`, "--door", `10${i + 1}`, "--panel", "ACP-1-01");
    }
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "12,12");
  }, 300000);

  it("names the panel that has free ports (Left 3)", () => {
    const job = panelJob(docOf(JOB) as never);
    const text = job.findings.find((f) => f.text.startsWith("No port"))!.text;
    expect(text).toMatch(/^No port: 1 door \(.+\) can't land on ACP-1-01\. Its AC42 has 4 door ports, and other doors take them\. ACP-1-02 has 4 free door ports: set the door's Panel to ACP-1-02, or use a bigger controller\.$/);
  });

  it("keeps an Excel Mount Height Plot can't read out, and says so (Left 4)", () => {
    const doc = docOf(JOB);
    const row = (tag: string, mountHeight: string): ScheduleExcelRow => ({ tag, type: "", sheet: "", description: "", mountHeight });
    const out = applyScheduleExcelOn({ document: doc as never, kind: "camera", rows: [row("C-1-01", "-3"), row("C-1-09", "200 ft")] });
    const cam = out.devices.find((d) => d.name === "C-1-01")!;
    expect(deviceField(cam, "mountHeight")).toBe("");
    const bad = out.report.skipped.filter((s) => s.reason === "bad-cell");
    expect(bad.map((s) => s.tag)).toEqual(["C-1-01", "C-1-09"]);
    expect(bad[0]!.why).toBe(`Mount Height kept as it was. Type a Mount Height above the floor, like 10 ft or 10'-0", a place like "Above ceiling", or "Field verify" when the drawings give none. Plot can't read "-3".`);
    // A good height still comes in.
    const good = applyScheduleExcelOn({ document: doc as never, kind: "camera", rows: [row("C-1-01", "12 ft")] });
    expect(deviceField(good.devices.find((d) => d.name === "C-1-01")!, "mountHeight")).toBe("12 ft");
  });

  it("says each Device goes to its nearest closet where a floor has two (bughunt 21 Left 1)", () => {
    const doc = docOf(JOB);
    const html = floorsHtml(doc, buildRiserModel(doc as unknown as RiserHost), true);
    expect(html).toContain("Each Device to its nearest closet");
    expect(html).not.toContain("Nearest (");
  });
});
