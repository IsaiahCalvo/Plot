// Bughunt 21: an industrial plant built through the new right rail (docs/ui/build-v4/BUGHUNT-21.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction } from "../src/document/index.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { closetsOf, equipmentOf, runsOf } from "../src/document/links/index.ts";
import { landAllPlan, strayIn } from "../src/document/land-all.ts";
import { estimatesOver } from "../src/document/max-run.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { largestFittingScale } from "../src/document/printed-scale.ts";
import { kindWord } from "../src/shell/kind-word.ts";
import { searchCommands } from "../src/shell/command-registry.ts";

let root = "";
const JOB = "Plant";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => {
  const file = readdirSync(path.join(root, JOB)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, JOB, file), "utf8"));
};
type Rows = { rows: { cells: Record<string, string> }[]; heading?: string };
const groups = async (table: string): Promise<Rows[]> => {
  const shown = (await ok("schedule", "show", JOB, table)) as Rows & { groups?: Rows[] };
  return shown.groups ?? [shown];
};
const cells = async (table: string) => (await groups(table)).flatMap((g) => g.rows.map((r) => r.cells));
const farEnd = (tag: string) => {
  const doc = docOf();
  const id = doc.devices.find((d) => d.name === tag)!.id;
  return runsOf(doc).filter((run) => run.a.kind === "device" && run.a.deviceId === id).map((run) => run.b);
};

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh21-"));
  await ok("job", "new", JOB, "--name", "North Plant", "--job-number", "26-210");
  await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"));
  await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
  await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "190");
  await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "6,6");
  await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "26,6");
  await ok("device", "add", JOB, "--block", "SW", "--sheet", "B01", "--at", "6.5,6.5", "--closet", "MDF");
  await ok("device", "add", JOB, "--block", "SW", "--sheet", "B01", "--at", "26.5,6.5", "--closet", "IDF 1");
  await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "24,12", "--location", "Warehouse Aisle 1", "--closet", "IDF 1");
  await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "8,12", "--location", "Lobby");
  await ok("device", "add", JOB, "--block", "CD63", "--sheet", "B01", "--at", "4,14", "--location", "Fence SW Corner", "--closet", "MDF");
  // Each camera lands on its closet's switch by itself: the switch was there first.
}, 240000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 21: an industrial plant", { timeout: 240000 }, () => {
  it("places a big site plan at a large engineering scale, not at no scale (1)", () => {
    // A 42 x 30 in site plan drawn at 1" = 40'-0" on an 11x17 Viewport (32 x 22.9 canvas in).
    const fit = largestFittingScale({ pageWidthIn: 42, pageHeightIn: 30, native: 1 / 480, view: { w: 32, h: 22.9 } });
    expect(fit?.label).toBe(`1" = 200'-0"`);
  });

  it("names one Device of a group in the singular: Switch, not Switche (2)", () => {
    expect(kindWord("Switches")).toBe("Switch");
    expect(kindWord("Cameras")).toBe("Camera");
    expect(kindWord("Data outlets")).toBe("Data outlet");
    expect(kindWord("Clocks IP")).toBe("Clock IP");
    expect(kindWord("LENS")).toBe("LENS");
    expect(kindWord("Paging")).toBe("Paging");
  });

  it("gives each closet's rack on a floor its own tag (3)", async () => {
    const mdf = JSON.stringify(await ok("gear", "list", JOB, "MDF"));
    const idf = JSON.stringify(await ok("gear", "list", JOB, "IDF 1"));
    expect(mdf).toContain("RACK-1-01");
    expect(idf).toContain("RACK-1-02");
    expect(idf).not.toContain("RACK-1-01");
  });

  it("lets go of a copper port when a camera's Typical turns to fiber, and lands it on an SFP port (4)", async () => {
    expect(farEnd("C-1-03")).toEqual([expect.objectContaining({ kind: "port" })]);
    const copper = farEnd("C-1-03")[0] as { port: string };
    expect(copper.port).not.toMatch(/SFP/);
    await ok("device", "set", JOB, "C-1-03", "--typical", "N13");
    expect(farEnd("C-1-03")).toEqual([expect.objectContaining({ kind: "open" })]);
    await ok("closet", "land-all", JOB);
    expect((farEnd("C-1-03")[0] as { port: string }).port).toBe("SFP 1");
    const row = (await cells("cable")).find((r) => r.From === "C-1-03")!;
    expect(row.To).toBe("SW-1-01 port SFP 1");
  });

  it("warns at Issue when an estimated length is past the cable's limit (5)", () => {
    const doc = docOf();
    expect(estimatesOver(doc as never)).toEqual([]);
    const a1 = doc.cableTypes.find((type) => type.code === "A1")!;
    const tight = applyAction({ document: doc, action: { type: "editCableType", cableTypeId: a1.id, patch: { maxRunFt: 6 } } });
    const over = estimatesOver(tight as never);
    expect(over.length).toBeGreaterThan(0);
    const warning = setWarnings(tight).find((w) => w.kind === "estimateTooLong")!;
    expect(setWarningText(warning)).toMatch(/^[A-Z]+-\d{2}-\d{2} \([A-Z]+-1-\d{2}\) on B01 is about \d+ ft by Plot's estimate\. CAT 6 stops at 6 ft\. Draw its route to measure it, (or )?send /);
  });

  it("reads a warehouse dome as open to structure, on the surface, with no tile mount (6)", async () => {
    const cams = await cells("camera");
    const aisle = cams.find((r) => r.Location === "Warehouse Aisle 1")!;
    const lobby = cams.find((r) => r.Location === "Lobby")!;
    expect(Object.values(aisle)).toContain("Open to Structure");
    expect(Object.values(aisle)).toContain("Surface");
    expect(Object.values(aisle)).not.toContain("ACC-MNT-REC-2");
    expect(Object.values(lobby)).toContain("Acoustical");
    expect(Object.values(lobby)).toContain("ACC-MNT-REC-2");
  });

  it("takes a cable off the MDF's switch when a closet tag placed later is nearer (8)", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 2", "--room", "170");
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "13,3.5", "--location", "Production Line 3");
    const mdf = docOf().equipment!.find((e) => e.closetId === docOf().closets!.find((c) => c.name === "MDF")!.id)!;
    expect(farEnd("C-1-04")).toEqual([expect.objectContaining({ kind: "port", equipmentId: mdf.id })]);
    await ok("closet", "spot", JOB, "IDF 2", "--sheet", "B01", "--at", "14,3");
    expect(farEnd("C-1-04")).toEqual([{ kind: "open" }]);
  });

  it("lets Land all move a cable that lands in the wrong closet (8)", () => {
    const doc = docOf();
    const idf = closetsOf(doc).find((c) => c.name === "IDF 1")!;
    const mdfSwitch = equipmentOf(doc).find((e) => e.kind === "switch" && e.closetId === closetsOf(doc).find((c) => c.name === "MDF")!.id)!;
    const aisle = doc.devices.find((d) => d.name === "C-1-01")!;
    const stray = { ...doc, cableRuns: runsOf(doc).map((run) => (run.a.kind === "device" && run.a.deviceId === aisle.id ? { ...run, b: { kind: "port" as const, equipmentId: mdfSwitch.id, port: "40" } } : run)) };
    expect(strayIn(stray as never, idf).map((run) => run.a.kind === "device" && run.a.deviceId)).toEqual([aisle.id]);
    const plan = landAllPlan(stray as never, idf)!;
    expect(plan.count).toBe(1);
    expect(plan.switchName).toBe("SW-1-02");
  });

  it("finds the Closets panel by backbone, land all and rack in Search (7)", () => {
    for (const word of ["backbone", "land all", "rack", "send to closet"]) {
      expect(searchCommands(word).map((c) => c.id), word).toContain("panel:closets");
    }
    expect(searchCommands("library").map((c) => c.id)).toContain("panel:typicals");
  });
});
