import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot, writePatchingSidecar } from "../src/document/plot-store.ts";
import { applyPatchingExcelOn, parsePatchingXlsx, patchingTableOf, PATCHING_TITLE } from "../src/document/patching.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import { applyAction } from "../src/document/model.ts";
import { clipOf } from "../src/document/edit-arrange.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** Bughunt 8 (docs/ui/build-v4/BUGHUNT-8.md): a real-size job on the desk and through `plot`. */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
  await cli.ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 2", "--room", "210");
  await cli.ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--typical", "M4");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const cableRows = async (): Promise<Record<string, string>[]> => {
  const cable = await ok("schedule", "show", JOB, "cable");
  return cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
};

describe("a gateway Block he made with no Category", () => {
  it("is on the riser as a gateway", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "20,5", "--model", "AC41");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B02", "--at", "12,8");
    const riser = JSON.stringify(await ok("riser", "show", JOB));
    expect(riser).toContain("To Schlage PIM400-485 Gateway (Typ. of 1): GW-2-01");
  });
});

describe("PIMs on an AC41 share the AUX cassette's RS-485", () => {
  it("chains the second PIM on AUX and powers it from its own supply", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "20,5", "--model", "AC41");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "6,5", "--door", "201");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "8,5", "--door", "203", "--typical", "C2");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B02", "--at", "12,8");
    const build = panelJob(doc()).builds[0]!;
    const at = (name: string) => build.landings.find((l) => l.door.name === name)!;
    expect([at("203").port, at("203").pimBus]).toEqual([2, 1]);
    expect([at("GW-2-01").aux, at("GW-2-01").pimBus]).toEqual([true, 2]);
    expect(checkPanel(build).map((f) => f.text).join("\n")).not.toMatch(/No port|Too many/);
    const rows = await cableRows();
    const gw = rows.find((cells) => cells.From === "GW-2-01")!.Terminations;
    expect(gw).toContain("AUX A (chained)");
    expect(gw).toContain("Separate 12 VDC supply +");
    expect(rows.find((cells) => cells.From === "CR-2-02")!.Terminations).toContain("White: AUX A,");
  });
});

describe("a chained hub's 12 VDC supply is named (hub job 115 gap 4)", () => {
  it("an owner-furnished hub keeps its supply, a new Verkada hub takes the AL175ULX the BOM buys", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "20,5", "--model", "AC41");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "6,5", "--door", "201");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "8,5", "--door", "203", "--typical", "C2");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B02", "--at", "12,8");
    await ok("device", "status", JOB, "GW-2-01", "owner");
    expect((await cableRows()).find((cells) => cells.From === "GW-2-01")?.Terminations ?? "").toContain("Existing 12 VDC supply +");
  });

  it("a second new Verkada hub on an AC42's bus takes the AL175ULX the BOM buys", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "20,5", "--model", "AC42");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B02", "--at", "12,8", "--typical", "M17");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B02", "--at", "14,8", "--typical", "M17");
    const terms = (await cableRows()).filter((cells) => /^GW-/.test(cells.From ?? "")).map((cells) => cells.Terminations).join("\n");
    expect(terms).toContain("AL175ULX 12 VDC supply +");
    expect(JSON.stringify(await ok("schedule", "show", JOB, "bom"))).toContain("AL175ULX");
  });
});

describe("a pasted camera", () => {
  it("lands on its own closet's switch, at the next free port, on another floor", async () => {
    await ok("device", "add", JOB, "--block", "Switch", "--sheet", "B01", "--at", "30,4", "--closet", "MDF");
    await ok("device", "add", JOB, "--block", "Switch", "--sheet", "B02", "--at", "30,4", "--closet", "IDF 2");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,3");
    let now = doc();
    const cam = now.devices.find((d) => d.name === "C-1-01")!;
    expect(cam.patch.switch).toBe("SW-1-01");
    const clip = clipOf({ shapes: [], devices: [cam], pathways: [] });
    now = applyAction({ document: now, action: { type: "editVerb", sheetId: "B2", edit: { verb: "paste", clip, dxIn: 2, dyIn: 2 } } });
    const made = now.devices.at(-1)!;
    expect([made.name, made.patch.switch, made.patch.switchPort]).toEqual(["C-2-02", "SW-2-01", "2"]);
  });
});

describe("the job's Excel keeps his edits until he applies them", () => {
  const xlsx = () => path.join(root(), "Maple School", "Maple Street School Patching Schedule.xlsx");
  const typeIp = (ip: string) => {
    const rows = patchingTableOf(doc()).map((cells) => [...cells]);
    const at = rows[0]!.indexOf("IP");
    const row = rows.find((cells) => cells[0] === "C-1-01")!;
    row[at] = ip;
    rows.push(["C-1-09", ...rows[0]!.slice(1).map(() => "")]);
    writeFileSync(xlsx(), writeXlsxSheet({ sheetName: PATCHING_TITLE, rows }));
  };
  const ipInExcel = async () => (await parsePatchingXlsx(new Uint8Array(readFileSync(xlsx())))).find((row) => row.tag === "C-1-01")?.ip;

  it("leaves the edited Excel alone on an unrelated save, says so, and writes it again after the apply", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    typeIp("10.1.1.20");
    const moved = await ok("device", "move", JOB, "C-1-01", "--by", "1,0");
    expect(moved.excel).toContain("Your job Excel has edits Plot lacks");
    expect(await ipInExcel()).toBe("10.1.1.20");
    const rows = await parsePatchingXlsx(new Uint8Array(readFileSync(xlsx())));
    const applied = applyPatchingExcelOn({ document: doc(), rows });
    expect(applied.report.updated).toEqual(["C-1-01"]);
    expect(applied.report.added.map((a) => a.tag)).toEqual(["C-1-09"]);
    expect(writePatchingSidecar(path.join(root(), FILE), { ...doc(), devices: applied.devices })).toBe(false);
    expect(await ipInExcel()).toBe("10.1.1.20");
  });

  it("writes over an Excel nobody edited, and an apply with nothing new updates nothing", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    const moved = await ok("device", "move", JOB, "C-1-01", "--by", "1,0");
    expect(moved.excel).toBeUndefined();
    const rows = await parsePatchingXlsx(new Uint8Array(readFileSync(xlsx())));
    expect(applyPatchingExcelOn({ document: doc(), rows }).report.updated).toEqual([]);
  });
});

describe("renaming a closet after Land all", () => {
  it("renames the switch Land all named for it, in the same undo step", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,3");
    await ok("closet", "land-all", JOB, "IDF 2");
    const sw = () => doc().devices.find((d) => d.name === "C-2-01")!.patch.switch;
    expect(sw()).toBe("SW-IDF 2");
    await ok("closet", "edit", JOB, "IDF 2", "--name", "IDF 2 East");
    expect(sw()).toBe("SW-IDF 2 East");
    const to = (await cableRows()).map((cells) => cells.To);
    expect(to).toContain("SW-IDF 2 East port 1");
    await ok("undo", JOB);
    expect(sw()).toBe("SW-IDF 2");
  });
});

describe("a pasted card reader", () => {
  it("is its own door, not a second reader on the first one's door", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "6,5", "--door", "101");
    let now = doc();
    const reader = now.devices.find((d) => d.name === "CR-1-01")!;
    const clip = clipOf({ shapes: [], devices: [reader], pathways: [] });
    now = applyAction({ document: now, action: { type: "editVerb", sheetId: "B1", edit: { verb: "paste", clip, dxIn: 6, dyIn: 0 } } });
    const doors = panelJob(now).doors.map((d) => [d.name, d.members.map((m) => m.name).join(",")]);
    expect(doors).toEqual([["101", "CR-1-01"], ["D-1-02", "CR-1-02"]]);
  });
});
