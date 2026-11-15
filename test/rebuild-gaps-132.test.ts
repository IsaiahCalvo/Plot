import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { zoneFeeds } from "../src/document/systems/paging-zones.ts";

/** ClickUp rebuild job 132 (Elmwood Park: Gilbert and Gantner schools on their own-site Sheets). */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const set = (doc: PlotDocument, id: string, field: string, value: string): PlotDocument =>
  act(doc, { type: "editScheduleField", deviceId: id, field: field as never, value } as PlotAction);

function twoSchools(): { doc: PlotDocument; ids: string[] } {
  let doc = newProjectDocument({ name: "Elmwood" });
  const first = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  doc = act(doc, { type: "duplicateSheet", sheetId: first, buildingFloor: 1, bringDevices: false } as PlotAction);
  const ids = doc.sections.find((s) => s.letter === "B")!.sheets.map((s) => s.id).slice(0, 2);
  ids.forEach((sheetId, i) => {
    doc = act(doc, { type: "setSheetOwnSite", sheetId, own: true } as PlotAction);
    doc = act(doc, { type: "editTitleBlockField", sheetId, edit: { field: "site", value: i ? "Gantner School" : "Gilbert School" } } as PlotAction);
  });
  return { doc, ids };
}

describe("rebuild gaps 132", () => {
  it("gap 3: an own-site Sheet's building follows its site, and a typed building stays", () => {
    let { doc, ids } = twoSchools();
    const sheet = (id: string) => doc.sections.flatMap((s) => s.sheets).find((s) => s.id === id)!;
    expect(sheet(ids[0]!).building).toBe("Gilbert School");
    expect(sheet(ids[1]!).building).toBe("Gantner School");
    doc = act(doc, { type: "editTitleBlockField", sheetId: ids[0]!, edit: { field: "site", value: "Gilbert ES" } } as PlotAction);
    expect(sheet(ids[0]!).building).toBe("Gilbert ES");
  });

  it("gap 2: zone Classroom at two own-site schools runs from each school's own amplifier", () => {
    let { doc, ids } = twoSchools();
    for (const sheetId of ids) {
      doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-amp", xIn: 20, yIn: 2 } as PlotAction);
      for (let n = 0; n < 2; n += 1) doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-spk", xIn: 2 + n, yIn: 14 } as PlotAction);
    }
    for (const d of doc.devices) {
      if (d.name.startsWith("AMP")) doc = set(doc, d.id, "zone", "1 Classroom");
      if (d.name.startsWith("SPK")) doc = set(doc, d.id, "zone", "1 Classroom");
    }
    const feeds = zoneFeeds(doc as never);
    const sheetOf = (id: string) => { const p = doc.devices.find((d) => d.id === id)!.placement; return p.kind === "placed" ? p.sheetId : ""; };
    const speakers = doc.devices.filter((d) => d.name.startsWith("SPK"));
    expect(speakers.length).toBe(4);
    for (const spk of speakers) {
      const amp = feeds.get(spk.id);
      expect(amp, spk.name).toBeDefined();
      expect(sheetOf(amp!.id)).toBe(sheetOf(spk.id));
    }
  });

  it("re-check: own-site Sheets left blank take the building of the closet spotted on them", async () => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "g132s-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await run("job", "new", "E", "--name", "E");
    await run("sheet", "add", "E", "--section", "B");
    await run("sheet", "add", "E", "--section", "B");
    const schools = [["B01", "IDF A", "Gilbert"], ["B02", "IDF B", "Gantner"], ["B03", "IDF C", "16th Ave"]] as const;
    for (const [sheet, closet, building] of schools) {
      await run("sheet", "own-site", "E", sheet);
      await run("closet", "add", "E", "--floor", "1", "--name", closet);
      await run("closet", "spot", "E", closet, "--sheet", sheet, "--at", "2,2");
      await run("closet", "edit", "E", closet, "--building", building);
      await run("device", "add", "E", "--block", "C", "--sheet", sheet, "--at", "10,10");
    }
    const homes = ((await run("device", "list", "E")) as { sheet: string; closet: string }[]).map((d) => `${d.sheet} ${d.closet}`);
    expect(homes).toEqual(["B01 IDF A, Gilbert", "B02 IDF B, Gantner", "B03 IDF C, 16th Ave"]);
  }, 60_000);

  it("gap 6: a spec copy keeps its cable label rule and default cable", async () => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "g132x-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await run("job", "new", "E", "--name", "E");
    await run("typical", "new", "E", "--from-library", "X1");
    await run("typical", "edit", "E", "X1", "--cable-rule", "STR-xx-yy");
    const file = path.join(root, "x.json");
    await run("spec", "from", "E", "X1", "--out", file);
    await run("typical", "new", "E", "--kind", "lens", "--wiring", file);
    const copy = await run("typical", "show", "E", "X2");
    expect(copy.cableLabelRule).toBe("STR-xx-yy");
    expect(copy.defaultCable).toBe("A1");
  }, 60_000);

  it("gap 5: no 'Tie LENS into paging' when the LENS head end and the amplifier are both existing", async () => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "g132l-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok && a[0] !== "check") throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply;
    };
    await run("job", "new", "E", "--name", "E");
    await run("closet", "add", "E", "--floor", "1", "--name", "IDF");
    for (const block of ["LENS-2", "AMP", "SPK"]) await run("device", "add", "E", "--block", block);
    const tie = async () => JSON.stringify(await run("check", "E")).includes("Tie LENS into paging");
    expect(await tie()).toBe(true);
    await run("device", "status", "E", "LENS-1-01", "AMP-1-01", "existing");
    expect(await tie()).toBe(false);
  }, 60_000);

  it("gap 6: a strobe row made red (LENSRECT37R) prints red on the drawing and the LENS schedule, with no drawn-part warning", async () => {
    const { mkdtempSync, readFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "g132r-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok && a[0] !== "check") throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply;
    };
    await run("job", "new", "E", "--name", "E");
    await run("typical", "new", "E", "--from-library", "X6");
    await run("typical", "edit", "E", "X6", "--patch", JSON.stringify({ parts: [{ key: 1, description: "LED Strobe, Red, with Bezel", partNumber: "LENSRECT37R" }] }));
    await run("closet", "add", "E", "--floor", "1", "--name", "IDF");
    await run("device", "add", "E", "--block", "ST-E", "--typical", "X6");
    expect(JSON.stringify(await run("check", "E"))).not.toMatch(/LENSRECT37R/);
    expect(JSON.stringify(await run("schedule", "show", "E", "lens"))).toContain('"EDC Part":"LENSRECT37R"');
    const svg = path.join(root, "x.svg");
    await run("typical", "render", "E", "X6", "--out", svg);
    expect(readFileSync(svg, "utf8")).toContain("RECT-37, Red");
  }, 60_000);
});
