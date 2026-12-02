import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { readerMountHint } from "../src/document/door-hardware-words.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { budgetTable } from "../src/document/panel-layout/draw-tables.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Blind test set 5 job 02 round 4 (South River ES), set 4 job 01 round 5 (New Hanover) and set 1 job 01 round 13
 * (Lopatcong MS), KAL-612 fixes 79: /mnt/project-files/blind-test-5/round-4-summary.md, "Locks" and "Set 1 rough spots".
 */

type Row = Record<string, string>;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f79-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const reply = (...a: string[]): Promise<any> => runCommand(root, a) as Promise<any>;
const run = async (...a: string[]): Promise<any> => {
  const r = await reply(...a);
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};
const rowsOf = (table: { groups: { rows: { cells: Row }[] }[] }): Row[] => table.groups.flatMap((g) => g.rows).map((row) => row.cells);

const sheetOf = (doc: PlotDocument) => doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
const route = (doc: PlotDocument, points: readonly (readonly [number, number])[]): PlotDocument =>
  applyAction({ document: doc, action: { type: "drawPathway", sheetId: sheetOf(doc), kind: "homeRun", points: points.map(([xIn, yIn]) => ({ xIn, yIn })) } as never });
type Spot = readonly [number, number];

/** An LP1502 at 1,1 and Schlage PIM400-485 gateways (M4), each with its C1 locks beside it (as kal612-fixes-46's pimJob). */
function pimJob(opts: { gateways: readonly { at: Spot; locks: number }[] }): PlotDocument {
  const lib = builtinTypicalsLibrary();
  let doc = newProjectDocument({ name: "Wireless" });
  const sheet = sheetOf(doc);
  const copy = (code: string) => {
    const id = `job-${code}`;
    if (!doc.typicals.some((t) => t.id === id)) doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: lib.typicals.find((t) => typicalCode(t) === code)!, cableTypes: lib.cableTypes, id } });
    return id;
  };
  const drop = (block: string, [x, y]: Spot, code?: string) => {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId: block, xIn: x, yIn: y } });
    if (!code) return;
    const id = doc.devices.at(-1)!.id;
    const typicalId = copy(code);
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [id], value: { kind: "ref", typicalId } } });
  };
  drop("block-acp", [1, 1]);
  for (const gateway of opts.gateways) {
    drop("block-gw", gateway.at, "M4");
    for (let i = 0; i < gateway.locks; i += 1) drop("block-cr", [gateway.at[0] + 0.6 * i - 0.6, gateway.at[1] + 1], "C1");
  }
  return applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === "ACP-1-01")!.id, field: "model" as never, value: "LP1502" } });
}
const busOf = (doc: PlotDocument) =>
  panelJob(doc as never).builds[0]!.landings.filter((l) => l.pimBus !== undefined).sort((a, b) => a.port - b.port || a.pimBus! - b.pimBus!).map((l) => `${l.door.lead.name}@${l.port}.${l.pimBus}`);

describe("a gateway just off the drawn route takes its place on the bus (item 1)", () => {
  it("chains it where it meets the route, nearest the panel first, not last", () => {
    // GW-1-04 hangs 2 in off the trunk by 6 in: South River's GW-2-01, just off the corridor route at a corner.
    const doc = route(pimJob({ gateways: [{ at: [4, 1.2], locks: 1 }, { at: [8, 1.2], locks: 1 }, { at: [12, 1.2], locks: 1 }, { at: [6, 3], locks: 1 }] }), [[1, 1], [13, 1]]);
    expect(busOf(doc)).toEqual(["GW-1-01@1.1", "GW-1-04@1.2", "GW-1-02@1.3", "GW-1-03@1.4"]);
  });

  it("still keeps the door order with no route drawn", () => {
    const doc = pimJob({ gateways: [{ at: [12, 1.2], locks: 1 }, { at: [4, 1.2], locks: 1 }, { at: [6, 3], locks: 1 }] });
    expect(busOf(doc)).toEqual(["GW-1-01@1.1", "GW-1-02@1.2", "GW-1-03@1.3"]);
  });
});

/** An AC12 in the IDF at 2,5 and M18 hubs out along y = 5 at 1" = 40'-0" (18.33 ft an inch). */
async function hubJob(job: string, xs: readonly number[]): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", '1" = 40\'-0"');
  await run("block", "typical", job, "GW", "--typical", "M18");
  await run("closet", "add", job, "--floor", "1", "--name", "IDF");
  await run("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "2,5");
  await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
  for (const x of xs) await run("device", "add", job, "--block", "GW", "--sheet", "B01", "--at", `${x},5`, "--location", `Corridor by Rm ${x}`);
}

describe("the gatewayCloset hint gives the reorder before a new closet (item 1)", () => {
  it("names the hubs a drawn route misses and the pathway add step, then the closet", async () => {
    await hubJob("Far", [12, 22, 32, 40]);
    // The route reaches GW-1-01 only; the other three hang past its end.
    await run("pathway", "add", "Far", "--sheet", "B01", "--kind", "jHooks", "--points", "20,5.2 2.2,5.2");
    const hint: string = (await run("job", "check", "Far")).checks.gatewayCloset.hint;
    expect(hint).toMatch(/^GW-1-04 is about \d+ ft of cable down the gateway chain from ACP-1-01\. No drawn route reaches /);
    expect(hint).toContain('Draw the route from ACP-1-01 past them (plot pathway add "Far" --sheet B01 ...), and Plot chains the hubs along it, nearest the panel first.');
    expect(hint.indexOf("pathway add")).toBeLessThan(hint.indexOf("closet add"));
  }, 120_000);

  it("keeps the closet line alone when the route reaches every hub", async () => {
    await hubJob("Routed", [12, 22, 32, 40]);
    await run("pathway", "add", "Routed", "--sheet", "B01", "--kind", "jHooks", "--points", "41,5.2 2.2,5.2");
    const hint: string = (await run("job", "check", "Routed")).checks.gatewayCloset.hint;
    expect(hint).not.toMatch(/No drawn route reaches/);
    expect(hint).toMatch(/If a closet is nearer it, add that closet \(plot closet add\)/);
  }, 120_000);
});

describe("H01 and the gateway place reply (item 3)", () => {
  it("prints each shared panel's AC12 on its own row, named by its tag", async () => {
    await hubJob("P", [8, 13, 18]);
    await run("device", "add", "P", "--block", "ACP", "--sheet", "B01", "--at", "2.2,5.5", "--model", "AC12", "--location", "IDF");
    for (const x of [8, 13]) await run("device", "add", "P", "--block", "GW", "--sheet", "B01", "--at", `${x},9`, "--location", `Corridor by Rm ${x + 100}`);
    await run("panel", "assign", "P", "GW-1-04", "GW-1-05", "--panel", "ACP-1-02");
    const builds = panelJob(openJob(root, "P").document as never).builds;
    const names = budgetTable(builds[0]!, builds).rows.map((row) => row[0]!);
    expect(names.filter((name) => /AC12 \(Position A\)$/.test(name)).sort()).toEqual(["ACP-1-01 AC12 (Position A)", "ACP-1-02 AC12 (Position A)"]);
    // A page for one panel keeps its plain row.
    expect(budgetTable(builds[0]!).rows.map((row) => row[0])).toContain("AC12 (Position A)");
  }, 120_000);

  it("lists the placed hubs in tag number order, the closet's hub too", async () => {
    await run("job", "new", "T", "--name", "T");
    await run("sheet", "scale", "T", "B01", "--scale", '1" = 40\'-0"');
    await run("block", "typical", "T", "GW", "--typical", "M18");
    await run("block", "typical", "T", "CR", "--typical", "C1");
    await run("closet", "add", "T", "--floor", "1", "--name", "IDF");
    await run("closet", "spot", "T", "IDF", "--sheet", "B01", "--at", "14,10");
    for (const at of ["2,10", "2.5,10.5", "14.5,10", "15,10.5", "27,10", "27.5,10.5"]) await run("device", "add", "T", "--block", "CR", "--sheet", "B01", "--at", at);
    const placed = await run("gateway", "place", "T");
    const tags: string[] = placed.gateways.map((g: { tag: string }) => g.tag);
    expect(tags).toEqual(placed.placed);
    expect([...tags].sort((a, b) => a.localeCompare(b, "en", { numeric: true }))).toEqual(tags);
  }, 120_000);
});

describe("the hub supply labor says what is bought (item 4)", () => {
  it("leaves the battery out of the words for AL175ULX hub supplies, at the same 1.75 h", async () => {
    await hubJob("L", [8, 13, 18]);
    const est = await run("labor", "show", "L");
    const line = (est.lines as { rate: string; task: string; qty: number; hoursEach: number }[]).find((one) => one.rate === "ac.gateway.supply");
    // No line: no EDC job prices a supply by a hub (New Hanover's calculators buy Murrayville's 3 and price none; owner OK 2026-12-02).
    expect(line?.task).toBeUndefined();
    expect([line?.qty, line?.hoursEach]).toEqual([undefined, undefined]);
  }, 120_000);
});

describe("gateway place --sheet leaves out a site with no gateways (item 5)", () => {
  it("counts only the school the run plans", async () => {
    await run("job", "new", "S", "--name", "S");
    await run("sheet", "add", "S", "--section", "B", "--name", "Second School", "--floor", "1");
    await run("block", "typical", "S", "GW", "--typical", "M18");
    await run("block", "typical", "S", "CR", "--typical", "C1");
    for (const [sheet, building] of [["B01", "North ES"], ["B02", "South ES"]] as const) {
      await run("sheet", "building", "S", sheet, "--building", building);
      await run("sheet", "own-site", "S", sheet);
      await run("sheet", "title", "S", sheet, "--field", "site", "--value", building);
      await run("sheet", "scale", "S", sheet, "--scale", '1" = 40\'-0"');
      await run("closet", "add", "S", "--floor", "1", "--name", "IDF", "--building", building);
      await run("device", "add", "S", "--block", "ACP", "--sheet", sheet, "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
      await run("device", "add", "S", "--block", "CR", "--sheet", sheet, "--at", "10,7");
    }
    await run("riser", "sites", "S", "separate");
    const { panels } = await run("gateway", "place", "S", "--sheet", "B01", "--dry-run");
    expect(panels).toEqual(["Verkada at North ES: each AC12 or AC42 takes 4 gateways and 16 wireless locks (Verkada AD Series setup), so 1 gateway needs at least 1 controller."]);
  }, 120_000);
});

describe("classroom doors and mortise words point at the LE mortise lock (item 2)", () => {
  it("asks on a school's classroom doors on C1, and changes nothing", async () => {
    await run("job", "new", "Pine", "--name", "Pine Elementary School");
    await run("sheet", "scale", "Pine", "B01", "--scale", '1" = 40\'-0"');
    await run("block", "typical", "Pine", "CR", "--typical", "C1");
    const added = await run("device", "add", "Pine", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--at", "8,5", "--location", "Classroom 101");
    expect(added.lockFamily).toBe(
      'CR-1-01 and CR-1-02 are school classroom doors, but their Typical (C1) draws the AD-400 cylindrical lock. Schools often lock classroom doors with a Schlage LE mortise lock instead. For the Schlage LE mortise lock on Schlage ENGAGE gateways (M10): plot device set "Pine" CR-1-01 CR-1-02 --typical library:C3, then plot gateway place. Each hub takes up to 5 locks within about 30 ft. Plot changes nothing until you do.',
    );
    const doc = openJob(root, "Pine").document;
    expect(doc.devices.filter((d) => d.name.startsWith("CR-")).every((d) => d.typical?.kind === "ref")).toBe(true);
    expect((await run("job", "check", "Pine")).checks.lockFamily.hint).toMatch(/^CR-1-01 and CR-1-02 are school classroom doors/);
    // An office on the same job, an exit trim and a kept lock do not ask.
    const office = await run("device", "add", "Pine", "--block", "CR", "--sheet", "B01", "--at", "11,5", "--location", "Office 102");
    expect(office.lockFamily).toBeUndefined();
    const kept = await run("device", "add", "Pine", "--block", "CR", "--sheet", "B01", "--at", "14,5", "--location", "Classroom 103");
    await run("device", "status", "Pine", kept.added?.[0] ?? "CR-1-04", "replace", "--keep", "lock");
    const check = (await run("job", "check", "Pine")).checks.lockFamily.hint as string;
    expect(check).not.toMatch(/CR-1-04/);
  }, 120_000);

  it("asks when the door words say mortise or LE on any job, with Verkada's hub on a Verkada job", async () => {
    await run("job", "new", "Shop", "--name", "Shop");
    await run("sheet", "scale", "Shop", "B01", "--scale", '1" = 40\'-0"');
    await run("block", "typical", "Shop", "CR", "--typical", "C1");
    await run("block", "typical", "Shop", "GW", "--typical", "M18");
    await run("device", "add", "Shop", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--model", "AC12");
    const added = await run("device", "add", "Shop", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--hardware", "LEBMB mortise, storeroom");
    expect(added.lockFamily).toMatch(/^The words on CR-1-01 say mortise, LE or ENGAGE, but its Typical \(C1\) draws the AD-400 cylindrical lock\. For the Schlage LE mortise lock on Verkada ENGAGE hubs \(M17\): plot device set "Shop" CR-1-01 --typical library:C3/);
    const plain = await run("device", "add", "Shop", "--block", "CR", "--sheet", "B01", "--at", "9,5", "--location", "Classroom 4");
    expect(plain.lockFamily).toBeUndefined();
  }, 120_000);
});

describe("set 1 rough spots (item 7)", () => {
  it("counts only the Blocks rows in the BOM Total when Head End buys the AC12", async () => {
    await hubJob("B", [8, 13]);
    const table = await run("schedule", "show", "B", "bom");
    const blocks = table.groups.find((g: { heading?: string }) => g.heading === "Blocks");
    const sum = (blocks?.rows ?? []).reduce((total: number, row: { cells: Row }) => total + Number(row.cells.Qty ?? 0), 0);
    expect(table.total[5]).toBe(String(sum));
    expect(table.total[6]).toMatch(/Head End buys the AC12 controller\./);
  }, 120_000);

  it("says to take wall readers out of the several-reader line, and keeps the one-reader words", () => {
    const many = readerMountHint(["CR-1-01", "CR-1-02"], "Lopatcong MS")!;
    expect(many).toContain('To set them all: plot device set "Lopatcong MS" CR-1-01 CR-1-02 --wallType Mullion. Before you paste it, take out any reader on a wall: a wall reader keeps its backplate.');
    expect(readerMountHint(["CR-1-01"])).toBe("CR-1-01: Plot buys a backplate (ACC-AD-BP) for the reader, since nothing says how it mounts. A reader on the door's mullion needs none: plot device set <job> CR-1-01 --wallType Mullion. A reader on a wall keeps it: --wallType Brick or --wallType Drywall.");
  });
});
