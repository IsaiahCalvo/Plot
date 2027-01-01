import { describe, expect, it } from "vitest";
import { barWords } from "../src/document/typical-gen/net-rack.ts";
import { TEXT, pt, textWidth } from "../src/document/typical-gen/geometry.ts";
import { columnWidths } from "../src/document/set-schedules/layout.ts";
import type { SetTable } from "../src/document/set-schedules/table.ts";
import path from "node:path";
import { readPlot } from "../src/document/plot-store.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** Schneider fidelity, round 4 (docs/ui/build-v4/SCHNEIDER-FIDELITY.md, round 4). */

describe("rack bar words stay inside their bar", () => {
  it("centers words that fit at the body size", () => {
    const fit = barWords("PP-1, Patch Panel, 24P, CAT6", 0, pt(200), true);
    expect(fit).not.toBe("beside");
    expect((fit as { size: number }).size).toBe(TEXT.body);
  });

  it("prints a long name smaller, clear of the key bubble and the bar's edge", () => {
    const label = "SW-1-01, PoE Switch, 48P (by others)";
    const open = textWidth(label, TEXT.body) + pt(10);
    const fit = barWords(label, 0, open, true) as { x: number; size: number };
    expect(fit.size).toBeLessThan(TEXT.body);
    expect(fit.size).toBeGreaterThanOrEqual(TEXT.body * 0.75);
    const half = (textWidth(label, TEXT.body) * fit.size) / TEXT.body / 2;
    expect(fit.x - half).toBeGreaterThan(pt(5));
    expect(fit.x + half).toBeLessThanOrEqual(open - pt(2) + 1e-9);
  });

  it("sends words too long even then beside the rack", () => {
    expect(barWords("A very long rack item name that never fits in this bar at all", 0, pt(60), true)).toBe("beside");
  });
});

describe("schedule columns are as wide as their words", () => {
  const table = (cells: string[][]): SetTable => ({
    title: "Cable Schedule",
    columns: [
      { key: "tag", header: "Cable Tag", weight: 1 },
      { key: "type", header: "Cable Type", weight: 3 },
      { key: "to", header: "Terminations", weight: 3 },
    ],
    groups: [{ heading: "", rows: cells.map((row) => ({ deviceIds: [], cells: row })) }],
  });

  it("gives short columns what they need and the rest by weight", () => {
    const widths = columnWidths(table([["C-1-01", "Ethernet, Data (CAT 6), 23AWG – 4P", "SW-1-01 port 1"]]), 20, 6);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(20, 6);
    expect(widths[1]!).toBeGreaterThan(widths[0]!);
  });

  it("keeps a short column's need when long words overflow the page, and wraps the long ones", () => {
    const long = "White: Reader 1 D0/DAT/TR–; Green: Reader 1 D1/CLK/TR+; Red: Reader 1 VO; Black: Reader 1 GND ".repeat(3);
    const widths = columnWidths(table([["C-1-01", long, long]]), 10, 6);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(10, 6);
    expect(widths[0]!).toBeLessThan(2);
    expect(widths[1]!).toBeCloseTo(widths[2]!, 6);
  });

  it("keeps the weighted widths on an empty table", () => {
    expect(columnWidths(table([]), 7, 6)).toEqual([1, 3, 3]);
  });
});

const { ok, root } = useJob(async (cli) => {
  await cli.ok("front", "add", JOB);
});

type Row = { cells: Record<string, string> };
const cableRows = (shown: { groups: { rows: Row[] }[] }) => shown.groups.flatMap((group) => group.rows.map((row) => row.cells));

describe("the cable schedule, round 4", () => {
  it("names a closet typed by its kind and room, or by its bare name, the one way Termination Location does", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 2", "--room", "210");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "3,3", "--location", "IDF 210");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,3", "--location", "IDF 2");
    const rows = cableRows(await ok("schedule", "show", JOB, "cable")).filter((row) => /^C-/.test(row.From ?? ""));
    expect(rows.map((row) => row.Location)).toEqual(["IDF 2 (210)", "IDF 2 (210)"]);
  });
});

describe("a 70 V speaker's cable goes to its amplifier channel", () => {
  it("prints the zone's amplifier and channel in To, as the Zone Schedule's Fed By reads", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "2,2", "--zone", "1, 2");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "6,6", "--zone", "2 Halls");
    const rows = cableRows(await ok("schedule", "show", JOB, "cable"));
    const speaker = rows.find((row) => row.From === "SPK-1-01")!;
    expect(speaker.To).toMatch(/^AMP-1-01, Ch \d$/);
  });
});

describe("the riser draws the closet's switch once", () => {
  it("names the switch Device in the closet's SW box and leaves it out of the head end", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("device", "add", JOB, "--block", "SW", "--sheet", "B01", "--at", "4,4", "--location", "MDF 120");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "5,4");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,8");
    const mdf = buildRiserModel(readPlot(path.join(root(), FILE)).document as never).closets.find((info) => info.closet.name === "MDF")!;
    expect(mdf.closet.contents.some((item) => /^SW-1-01 \(by others\)$/i.test(item))).toBe(true);
    expect(mdf.headEnd.map((head) => head.name)).not.toContain("SW-1-01");
    expect(mdf.headEnd.map((head) => head.name)).toContain("ACP-1-01");
  });

  it("keeps both when the closet holds two switch Devices", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    for (const at of ["4,4", "4,5"]) await ok("device", "add", JOB, "--block", "SW", "--sheet", "B01", "--at", at, "--location", "MDF 120");
    const mdf = buildRiserModel(readPlot(path.join(root(), FILE)).document as never).closets.find((info) => info.closet.name === "MDF")!;
    expect(mdf.closet.contents.some((item) => /^SW \(by others\)$/i.test(item))).toBe(true);
    expect(mdf.headEnd.filter((head) => /^SW-/.test(head.name))).toHaveLength(2);
  });
});
