import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { openJob } from "../src/agent/session.ts";
import { applyPatchingExcelOn } from "../src/document/patching.ts";
import { readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** KAL-973: the Excel files Plot writes, and the same file read back. */

const cli = useJob(async ({ ok }) => {
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,6", "--at", "6,6");
});
const part = (bytes: Uint8Array, name: string) => new TextDecoder().decode(unzipSync(bytes)[name]!);

describe("long words in a cell", () => {
  it("wrap in their 60-wide column; short ones and numbers keep their style", () => {
    const long = "Reader 1 D0, ".repeat(10).trim();
    const bytes = writeXlsxSheet({ sheetName: "Cable", rows: [["Tag", "Terminations", "Part", "Length"], ["C-1", long, "0123", "85 ft"], ["C-2", "short", long, "9"]], textColumns: [2] });
    const sheet = part(bytes, "xl/worksheets/sheet1.xml");
    const styles = part(bytes, "xl/styles.xml");
    const xfs = [.../<cellXfs[^>]*>(.*)<\/cellXfs>/s.exec(styles)![1]!.matchAll(/<xf .*?<\/xf>/gs)].map((match) => match[0]);
    expect(Number(/<cellXfs count="(\d+)"/.exec(styles)![1])).toBe(xfs.length);
    const xf = (ref: string) => xfs[Number(new RegExp(`<c r="${ref}"(?: s="(\\d+)")?`).exec(sheet)![1] ?? 0)]!;
    expect(xf("B2")).toContain('wrapText="1"');
    expect(xf("C3")).toMatch(/numFmtId="49".*wrapText="1"/);
    for (const ref of ["A2", "B3", "C2", "D2", "B1"]) expect(xf(ref)).not.toContain("wrapText");
    expect(xf("D2")).toContain('numFmtId="164"');
  });
});

describe("an export read back with nothing changed", () => {
  it("reports no Block as updated on the Patching Schedule when a typed Location is the plan's own room", async () => {
    await cli.ok("device", "set", JOB, "C-1-01", "--location", "Lobby");
    await cli.ok("schedule", "export", JOB, "patching", "--out", path.join(cli.root(), "patching.xlsx"));
    const document = openJob(cli.root(), JOB).document;
    const [one, two] = document.devices;
    const row = (device: { name: string }, over = {}) => ({ tag: device.name, description: "", switch: "", switchPort: "", patchPanelPort: "", vlan: "", ip: "", subnetMask: "", gateway: "", mac: "", ...over });
    const updated = (over = {}) => applyPatchingExcelOn({ document: document as never, rows: [row(one!, { location: "Lobby" }), row(two!, over)], rooms: { [one!.id]: "Lobby" } }).report.updated;
    expect(updated()).toEqual([]);
    expect(updated({ ip: "10.0.0.8" })).toEqual([two!.name]);
  });

  it("does not list the Bill of Materials' Total as a row it could not match", async () => {
    const file = path.join(cli.root(), "bom.xlsx");
    await cli.ok("schedule", "export", JOB, "bom", "--out", file);
    const rows = await readXlsxSheet(readFileSync(file));
    expect(rows.at(-1)![0]).toBe("Total");
    const back = (await cli.ok("schedule", "import", JOB, "bom", "--file", file)) as { notImported?: unknown; message: string };
    expect(back).not.toHaveProperty("notImported");
    expect(back.message).toBe("Imported from Excel. Nothing changed.");
    // A row Plot does not have is still named.
    writeFileSync(file, writeXlsxSheet({ sheetName: "BOM", rows: [...rows, ["ZZ", "", "Not in Plot"]] }));
    expect(((await cli.ok("schedule", "import", JOB, "bom", "--file", file)) as { notImported: { tag: string }[] }).notImported.map((one) => one.tag)).toEqual(["ZZ"]);
  });
});
