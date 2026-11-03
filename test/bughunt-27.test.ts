// Bughunt 27: bughunt 26's left list, then a small retail store with an IDF only (docs/ui/build-v4/BUGHUNT-27.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { accessSchedule } from "../src/document/set-schedules/access.ts";
import { resolveNoteText } from "../src/document/note-refs.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { panelSheetColumn } from "../src/document/panel-sheets.ts";
import { cableSchedule } from "../src/document/set-schedules/cable.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { panelAction } from "../src/shell/selection-panel.ts";
import { H, PAGES, plan } from "../scripts/bughunt-27-plan.mjs";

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
/** The Bill of Materials' rows as "Item | Description | Maker | Part | Qty | Where". */
const bomRows = (doc: PlotDocument, heading: string): string[] =>
  bomSchedule(doc as never).groups.find((group) => group.heading === heading)!.rows.map((row) => row.cells.join(" | "));
/** Paper inches on B01 for a spot in the site plan's feet (scripts/bughunt-27-job.ts). */
function siteAt(doc: PlotDocument, xFt: number, yFt: number): string {
  const { FT, X0, Y0 } = PAGES.site;
  const u = allSheets(doc).find((one) => one.id === "B1")!.viewport.underlay!;
  const x = u.placement.xIn + ((X0 + xFt * FT) / u.source.width) * u.placement.widthIn;
  const y = u.placement.yIn + ((H - (Y0 + yFt * FT)) / u.source.height) * u.placement.heightIn;
  return `${x.toFixed(3)},${y.toFixed(3)}`;
}
const h02Words =(doc: PlotDocument): string[] => {
  const sheet = allSheets(doc).find((s) => drawingNumber(s.id) === "H02")!;
  return panelSheetColumn(doc as never, sheet, () => "L01")!.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
};

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh27-"));
  panelAction.provide(() => undefined);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 27: bughunt 26's left list", () => {
  it("buys one weatherproof box a pole, not one a camera (Left 2)", async () => {
    const JOB = "Poles";
    await ok("job", "new", JOB, "--name", "Poles");
    const pdf = path.join(root, "maple-pine.pdf");
    writeFileSync(pdf, plan());
    await ok("sheet", "plan", JOB, "B01", "--file", pdf, "--page", "2", "--printed", "1\" = 20'-0\"");
    // Two cameras 4 ft apart on the lot's light pole, one on a pole 100 ft across the lot.
    for (const [x, y] of [[198, 85], [202, 85], [100, 85]] as const) await ok("device", "add", JOB, "--block", "Verkada CD53", "--sheet", "B01", "--at", siteAt(docOf(JOB), x, y), "--typical", "N12");
    const parts = bomRows(docOf(JOB), "Parts");
    // The box is by others: no TBD maker or part number.
    expect(parts).toContain("N12 | Video | Weatherproof Junction Box, NEMA 4X (by others) |  |  | 2 | 3 Devices on 2 poles");
    // Each camera keeps its own surge protector.
    expect(parts.find((row) => row.includes("DTK-MRJPOE"))).toContain("| 3 | 3 Devices");
  });

  it("gives H02's Typical Terminations a second column when the door types run past the page's foot (Left 3)", async () => {
    const JOB = "Maglock";
    await ok("job", "new", JOB, "--name", "Maglock");
    for (const [x, door] of [[3, "100"], [5, "101"], [7, "102"], [9, "103"]] as const) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},8`, "--door", door);
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "11,8", "--door", "104", "--typical", "B5");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "13,8");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC62");
    const words = h02Words(docOf(JOB));
    // Both door types draw, each title on two lines in its column; no "no room" line.
    expect(words).toContain("Typical Terminations: Door Type A6");
    expect(words).toContain("Typical Terminations: Door Type B5");
    expect(words.some((w) => /^\(104, AC62 Door \d\)$/.test(w))).toBe(true);
    expect(words.filter((w) => w.includes("has no room here"))).toEqual([]);
    // The mag lock's terminals say "Lock" once.
    expect(words).toContain("Magnetic Lock +");
    expect(words.filter((w) => w.includes("Lock Lock"))).toEqual([]);
  });
});

describe("bughunt 27: a small retail store with an IDF only", () => {
  it("points general note 3 at the riser, which a one-closet job now has (shared gap S27)", async () => {
    const JOB = "Store";
    await ok("job", "new", JOB, "--name", "Store");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--room", "105");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,8");
    const doc = docOf(JOB);
    const note = allSheets(doc).find((s) => s.id === "B1")!.notes!.notes[2]!.text;
    expect(resolveNoteText(doc as never, note).text).toBe("See C01 for closets, backbones and head-end equipment.");
    // G01 is the IDF's wall layout: the job has no panel, so no Enclosure Schedule comes first.
    expect(allSheets(doc).find((s) => drawingNumber(s.id) === "G01")?.generated?.recipe).toBe("wallLayout");
  });

  it("keeps one Typical's words naming another right after Renumber Typicals", async () => {
    const JOB = "Renumber";
    await ok("job", "new", JOB, "--name", "Renumber");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--room", "105");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "4,8", "--zone", "Sales");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "6,8", "--zone", "Sales");
    await ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M4");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "9,8", "--door", "104", "--typical", "C1");
    await ok("typical", "renumber", JOB);
    const doc = docOf(JOB);
    const code = (lib: string) => typicalCode(doc.typicals.find((t) => t.library?.id === lib)!);
    expect([code("lib-av-v11"), code("lib-av-v18"), code("lib-misc-m4")]).toEqual(["V1", "V2", "M1"]);
    const amp = doc.typicals.find((t) => t.library?.id === "lib-av-v18")!;
    expect(amp.wiring!.cables.map((c) => c.home)).toContain("To Zone 1 Speakers (Type V1)");
    const lock = doc.typicals.find((t) => t.library?.id === "lib-door-c1")!;
    expect(lock.subtitle).toBe("Wireless Lock on its Gateway (Schlage AD-400, Type M1)");
    expect(lock.operation.ingress).toContain("(PIM400-485, Type M1)");
    // The Cable Schedule's zone line names the speakers by their new code.
    const zone = cableSchedule(doc as never).groups.flatMap((g) => g.rows).find((row) => row.cells.includes("AMP-1-01") && row.cells.some((c) => c.includes("Speakers")));
    expect(zone?.cells.join(" ")).toContain("Zone Sales Speakers (Type V1)");
  });

  it("names a wireless lock's gateway as its Access Control Board on I01, as Schneider's I02 does", async () => {
    const JOB = "Wireless";
    await ok("job", "new", JOB, "--name", "Wireless");
    await ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M4");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "9,8", "--door", "104", "--typical", "C1");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "10,8");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
    const table = accessSchedule(docOf(JOB) as never);
    const board = table.columns.findIndex((column) => column.key === "boardName");
    const row = table.groups.flatMap((group) => group.rows).find((one) => one.cells.includes("104"))!;
    expect(row.cells[board]).toBe("GW-1-01");
  });

  it("names a door by its card reader on the Bill of Materials, not its door contact", async () => {
    const JOB = "Doors";
    await ok("job", "new", JOB, "--name", "Doors");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "100");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "6,8", "--door", "104", "--typical", "C1");
    const devices = bomRows(docOf(JOB), "Devices");
    expect(devices.find((row) => row.startsWith("A6 "))).toContain("| Verkada | AD34 | 1 |");
    expect(devices.find((row) => row.startsWith("C1 "))).toContain("| Schlage | AD-400-CY-70-MT | 1 |");
  });

  it("names the main-entrance intercom door by its TD53, the door's controller (Davion check: it read TBD TBD)", async () => {
    const JOB = "Intercom door";
    await ok("job", "new", JOB, "--name", "Intercom door");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "100", "--typical", "A9");
    expect(bomRows(docOf(JOB), "Devices").find((row) => row.startsWith("A9 "))).toContain("| Verkada | TD53 | 1 |");
  });
});
