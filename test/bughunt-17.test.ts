// Bughunt 17: bughunt 16's left list, then a two-floor office (docs/ui/build-v4/BUGHUNT-17.md).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import type { PanelHost } from "../src/document/panel-layout/doors.ts";
import { terminationTable } from "../src/document/panel-layout/draw-tables.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { backboneCountLines } from "../src/document/riser/riser-draw-backbones.ts";
import { widthU } from "../src/document/riser/riser-bands.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { backboneLengthArg } from "../src/agent/commands-riser.ts";

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

export async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
export async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should have failed`);
  return reply.error;
}
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[]; heading?: string };
const cells = async (job: string, table: string) => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};
const gearOf = (doc: PlotDocument, name: string) => {
  const closets = closetsOf(doc as never);
  return closetGear(doc as never, closets.find((c) => c.name.startsWith(name))!, closets.length, closets);
};

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh17-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 17: left from bughunt 16", { timeout: 180000 }, () => {
  const JOB = "Retail";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Warehouse", "--floor", "1");
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "111");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B02", "--at", "21.7,10.8");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16.2,15.9", "--door", "100", "--location", "Main Entry");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.9,7.6", "--location", "MDF");
    // The store's one panel serves the warehouse's closet too.
    await ok("panel", "set", JOB, "ACP-1-01", "--doors", "any");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "16.2,9.8", "--location", "Sales Floor");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "10.7,12.8", "--at", "10.7,15.5", "--typical", "D1", "--location", "Dock Door");
    await ok("device", "add", JOB, "--block", "IC", "--sheet", "B02", "--at", "22.8,8.2", "--door", "160", "--location", "Back Door");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "16.2,9.8", "--location", "Warehouse");
    await ok("closet", "land-all", JOB);
  }, 180000);

  it("gives a Verkada store's roll-up doors a Verkada Typical: one system, a voltage, Verkada tags", async () => {
    const doc = docOf(JOB);
    const d1 = doc.typicals.find((t) => t.family === "D" && t.number === 1)!;
    expect(d1.subtitle).toBe("Verkada Roll-Up Door, Card Reader, Overhead Contact, Door Operator");
    expect((await ok("check", JOB, "D1")).pass).toBe(true);
    const findings = panelJob(doc as unknown as PanelHost).findings.map((f) => f.text).join("\n");
    expect(findings).not.toContain("Two systems");
    const warned = setWarnings(doc as never).map((w) => setWarningText(w)).join("\n");
    expect(warned).not.toContain("No voltage");
    const tags = (await cells(JOB, "cable")).filter((row) => row.From === "CR-1-02").map((row) => row["Cable Tag"]);
    expect(tags).toEqual(expect.arrayContaining(["CR-D-01-02", "DC-D-01-02", "REX-D-01-02", "OUT-D-01-02"]));
    expect(tags.join(" ")).not.toContain("310");
    // H02 says the relay is dry and drives the operator, and lists the intercom's lock output.
    const build = panelJob(doc as unknown as PanelHost).builds[0]!;
    const rows = terminationTable(build, () => "L01").rows;
    expect(rows.find((row) => row[2] === "D-1-02")![6]).toBe("Door 2 relay (dry): door operator");
    const intercom = rows.find((row) => row[2] === "160")!;
    expect(intercom[1]).toBe("Intercom IC-1-01");
    expect(intercom[5]).toBe("E1, E2, L4");
    expect(intercom[6]).toMatch(/^LPS1-1-01.* Output 1$/);
  });

  it("breaks the backbone count into lines that stop short of the field trunk", () => {
    const count = "(1) A1, (2) L1, (2) L2, (2) L3, (2) D1, (1) L4, (1) E1, (1) E2";
    const lines = backboneCountLines(count, 30);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(widthU(line)).toBeLessThanOrEqual(30);
    expect(lines.join(" ")).toBe(count);
    expect(backboneCountLines(count, Number.POSITIVE_INFINITY)).toEqual([count]);
  });

  it("leaves the intercom's door contact and REX out of IDF 1, and lists the backbone's door cables at the MDF", () => {
    const doc = docOf(JOB);
    const group = buildRiserModel(doc as unknown as RiserHost).groups.find((g) => g.deviceIds.length === 1 && g.label.includes("IC-1-01"))!;
    expect(group.codeText).toBe("A1,L4,E1,E2 (Typ.)");
    const idf = gearOf(doc, "IDF 1");
    const count = (code: string) => idf.runs.find((r) => r.code === code)?.count ?? 0;
    expect(count("L2")).toBe(2);
    expect(count("L3")).toBe(2);
    expect(count("L4")).toBe(1);
    const mdf = gearOf(doc, "MDF");
    expect(mdf.arriving?.[0]?.from).toBe("IDF 1 (111)");
    expect(mdf.arriving?.[0]?.runs.map((r) => `(${r.count}) ${r.code}`).join(", ")).toBe("(2) L1, (2) L2, (2) L3, (2) D1, (1) L4, (1) E1, (1) E2");
  });

  it("adds a typed backbone length to the warehouse doors' cables, and keeps the warning without one", async () => {
    const row = async () => (await cells(JOB, "cable")).find((r) => r["Cable Tag"] === "CR-D-01-02")!;
    expect(Object.values(await row()).join("|")).not.toMatch(/\d+ ft/);
    const before = setWarnings(docOf(JOB) as never).map((w) => setWarningText(w)).join("\n");
    expect(before).toContain("CR-D-01-02");
    await ok("riser", "backbone", "edit", JOB, "--from", "IDF 1", "--length", "180'");
    const after = Object.values(await row()).join("|");
    expect(after).toContain("backbone to MDF");
    expect(after).toMatch(/\|(29\d|3\d\d) ft\|/);
    // The blank-length warning goes. At about 300 ft the door's reader is past Verkada's 250 ft on 22 AWG,
    // so bughunt 23's long-run warning names it instead.
    const warned = setWarnings(docOf(JOB) as never).filter((w) => setWarningText(w).includes("CR-D-01-02"));
    expect(warned.map((w) => w.kind)).toEqual(["estimateTooLong"]);
    expect(await fails("riser", "backbone", "edit", JOB, "--from", "IDF 1", "--length", "abc")).toContain("length in feet");
    expect(backboneLengthArg("none")).toBeNull();
    expect(backboneLengthArg("120 ft")).toBe(120);
    await ok("undo", JOB);
    expect(Object.values(await row()).join("|")).not.toMatch(/\d+ ft/);
  });
});

describe("bughunt 17: a two-floor office with a garage and paging", { timeout: 180000 }, () => {
  const JOB = "Office";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "105");
    await ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 1", "--room", "205");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B02", "--at", "17.9,7.1");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "18.9,7.3", "--location", "Server Room 105", "--zone", "First Floor, Second Floor");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "18.9,6.8", "--location", "Server Room 105");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--at", "14,10", "--zone", "First Floor");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "10,10", "--at", "14,10", "--zone", "Second Floor");
    await ok("closet", "land-all", JOB);
  }, 180000);

  it("does not call the paging head end's own switch a switch whose closet was deleted", () => {
    const warned = setWarnings(docOf(JOB) as never).map((w) => setWarningText(w)).join("\n");
    expect(warned).not.toContain("is in no closet");
  });

  it("tags each zone named in words for its amplifier channel, and prints its whole name", async () => {
    const rows = await cells(JOB, "cable");
    const tag = (from: string) => rows.find((row) => row.From === from && row.Cable === "U1")!["Cable Tag"];
    expect(tag("SPK-1-01")).toBe("ZN-01-01");
    expect(tag("SPK-1-02")).toBe("ZN-01-01");
    expect(tag("SPK-2-01")).toBe("ZN-01-02");
    const zones = await cells(JOB, "zones");
    expect(zones.map((row) => [row.Zone ?? "", row.Name])).toEqual(expect.arrayContaining([["", "First Floor"], ["", "Second Floor"]]));
  });

  it("lands a second-floor speaker's line at its amplifier in the MDF, over the backbone", async () => {
    // The floor's loop starts at the speaker nearest where the riser comes up (SPK-2-02, Berkeley Heights gap 1).
    const row = (await cells(JOB, "cable")).find((r) => r.From === "SPK-2-02" && r.Cable === "U1")!;
    const words = Object.values(row).join("|");
    expect(words).toContain("MDF (105)");
    expect(words).toContain("AMP-1-01, Ch 2");
    expect(words).toContain("backbone to MDF");
  });

  it("feeds the zones from the head end's own amplifier when no AMP is placed", async () => {
    await ok("device", "delete", JOB, "AMP-1-01");
    await ok("device", "set", JOB, "PA-1-01", "--zone", "First Floor, Second Floor");
    const warned = setWarnings(docOf(JOB) as never).map((w) => setWarningText(w)).join("\n");
    expect(warned).not.toContain("from an amplifier");
    const rows = await cells(JOB, "cable");
    const of = (from: string) => rows.find((row) => row.From === from && row.Cable === "U1")!;
    expect(Object.values(of("SPK-2-02"))).toContain("PA-1-01, Ch 2");
    expect(of("SPK-1-02")["Cable Tag"]).toBe("ZN-01-01");
    expect(of("SPK-2-02")["Cable Tag"]).toBe("ZN-01-02");
    // A speaker's own Typical names the amplifier it hangs on; that never makes the speaker an amplifier.
    expect((await cells(JOB, "amps")).map((row) => row["Amp Tag"])).toEqual(["PA-1-01", "PA-1-01"]);
  });
});
