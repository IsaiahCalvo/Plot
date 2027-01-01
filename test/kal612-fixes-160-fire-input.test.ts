import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildDiagramModel } from "../src/document/system-page/diagram-model.ts";

/**
 * Blind test set 9 round 5 (KAL-612), fix 160 item 3. Begich MS (job 03) gap 2 and bug 1: I41's note 1 calls for the
 * B208's own enclosure and an ICP-EZTS tamper switch, which the BOM never bought; its relay row read "by Others (by
 * others)" and one relay where note 2 lands four. Gap 3 and bug 2: the System Diagram folded the monitor points into
 * "Alarm Door Contacts" and counted the input module as a panel. B208 Installation Manual (9007203929316619): the
 * ICP-EZTS (F01U009269) supports one module in an enclosure; B11 data sheet (9007209941296011): small steel enclosure
 * that houses Bosch modules and takes an ICP-EZTS.
 */

type Row = { cells: Record<string, string> };
type Schedule = { groups: { rows: Row[] }[] };
const rows = (table: Schedule): Record<string, string>[] => table.groups.flatMap((group) => group.rows.map((row) => row.cells));
type Node = { name: string; lines: string[]; children: { name: string; lines: string[] }[] };

describe("fix 160 item 3: the fire alarm input module (I41)", () => {
  const cli = useJob(async (c) => {
    await c.ok("job", "alarm", JOB, "bosch");
    await c.ok("block", "add", JOB, "--name", "FAI", "--figure", "alarmPanel", "--category", "Intrusion", "--prefix", "FAI", "--typical", "I41");
    await c.ok("device", "add", JOB, "--block", "FAI", "--sheet", "B01", "--at", "10,10");
  });

  it("buys the B11 enclosure and the ICP-EZTS its note asks for, and lists four relays by others, once", async () => {
    const bom = rows(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom.find((row) => row["Part Number"] === "B11")).toMatchObject({ Manufacturer: "Bosch", Qty: "1" });
    expect(bom.find((row) => row["Part Number"] === "ICP-EZTS")).toMatchObject({ Manufacturer: "Bosch", Qty: "1" });
    const relays = bom.find((row) => /Fire Alarm Panel Relays/.test(row.Description ?? ""))!;
    expect(relays.Description).toBe("Fire Alarm Panel Relays (Alarm, Trouble, Waterflow, Supervisory), Normally Open (by others)");
    expect(relays.Qty).toBe("4");
    const shown = (await cli.ok("typical", "show", JOB, "I41")) as { parts: string[] };
    expect(shown.parts.join("\n")).not.toMatch(/by others\)? \(by others\)|by Others/);
  });

  it("names a monitor point and the input module apart on the System Diagram, and counts one panel", async () => {
    await cli.ok("device", "add", JOB, "--block", "BP", "--sheet", "B01", "--at", "4,4");
    await cli.ok("block", "add", JOB, "--name", "MP", "--figure", "alarmContact", "--category", "Intrusion", "--prefix", "MP", "--typical", "I36");
    await cli.ok("device", "add", JOB, "--block", "MP", "--sheet", "B01", "--at", "12,10");
    await cli.ok("device", "add", JOB, "--block", "DPC", "--sheet", "B01", "--at", "14,10");
    const doc = readPlot(path.join(cli.root(), FILE)).document;
    const model = buildDiagramModel(doc as never) as unknown as { below: Node[] };
    const panel = model.below.find((node) => node.name === "Intrusion Alarm Panel")!;
    expect(panel.lines[0]).toMatch(/\(1\)$/);
    const kinds = panel.children.map((child) => child.name);
    expect(kinds).toEqual(expect.arrayContaining(["Fire Alarm Input Module", "Alarm Monitor Point"]));
    expect(panel.children.find((child) => /Door Contact/.test(child.name))?.lines.join(" ") ?? "").not.toMatch(/more/);
  });
});
