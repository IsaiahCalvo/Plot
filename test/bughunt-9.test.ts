import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { acknowledgePatchingExcel, patchingExcelHoldsEdits, readPlot, revisionOf } from "../src/document/plot-store.ts";
import { parsePatchingXlsx, patchingTableOf, patchingXlsxPathFor, PATCHING_TITLE } from "../src/document/patching.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import { pagingChecks } from "../src/document/systems/paging-check.ts";
import type { SystemHost } from "../src/document/systems/host.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** Bughunt 9 (docs/ui/build-v4/BUGHUNT-9.md): what the hunt fixed, one test each. */

const { ok, fails, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});
const doc = () => readPlot(path.join(root(), FILE)).document;

describe("plot device add --from checks each row the way the command line checks flags", () => {
  it("refuses a key it does not take, and names the row", async () => {
    const json = path.join(root(), "typo.json");
    writeFileSync(json, JSON.stringify([{ block: "C", sheet: "B01", at: "6,3" }, { block: "C", sheet: "B01", at: "8,3", ipAdress: "10.1.1.5" }]));
    const reply = await fails("device", "add", JOB, "--from", json);
    expect(reply.error).toContain(`Row 2 of ${json} has "ipAdress", which plot device add does not take.`);
    expect(doc().devices).toHaveLength(0);
  });

  it("takes capitalized spreadsheet headers and a file that starts with a byte order mark", async () => {
    const csv = path.join(root(), "excel.csv");
    writeFileSync(csv, '﻿Block,Sheet,At,Location,IP\nC,B01,"6,3",Lobby,10.1.1.7\n');
    await ok("device", "add", JOB, "--from", csv);
    const json = path.join(root(), "bom.json");
    writeFileSync(json, `﻿${JSON.stringify([{ Block: "C", Sheet: "B01", X: 9, Y: 3 }])}`);
    await ok("device", "add", JOB, "--from", json);
    const [first, second] = doc().devices;
    expect(first!.patch.ip).toBe("10.1.1.7");
    expect(first!.fields?.location ?? JSON.stringify(first)).toContain("Lobby");
    expect(second!.placement).toMatchObject({ kind: "placed", xIn: 9, yIn: 3 });
  });

  it("names the row a refusal comes from", async () => {
    const json = path.join(root(), "bad.json");
    writeFileSync(json, JSON.stringify([{ block: "C", sheet: "B01", at: "6,3" }, { block: "Nope", sheet: "B01", at: "7,3" }]));
    expect((await fails("device", "add", JOB, "--from", json)).error).toMatch(/^Row 2 of .*bad\.json: There is no Block "Nope"/);
  });
});

describe("plot device move --sheet", () => {
  it("refuses a Sheet that is not a floor plan", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    expect((await fails("device", "move", JOB, "C-1-01", "--sheet", "G01")).error).toMatch(/^G01 is not a floor plan\. Move Devices to B01/);
    expect(doc().devices[0]!.placement).toMatchObject({ sheetId: "B1" });
  });

  it("says how to place a Device that is on no Sheet yet", async () => {
    await ok("device", "add", JOB, "--block", "C", "--floor", "2");
    expect((await fails("device", "move", JOB, "C-2-01", "--sheet", "B02")).error).toBe("C-2-01 is not on a Sheet yet. Place one with --sheet B02 --to x,y.");
  });

  it("leaves a tag Renumber can bring to the new floor", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--at", "8,3");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,3");
    await ok("device", "move", JOB, "C-1-02", "--sheet", "B02");
    const list = (await ok("schedule", "list", JOB)) as { schedule: string; sync: string }[];
    expect(list.find((row) => row.schedule === "camera-grid")!.sync).toContain("C-1-02 sits on a floor 2 Sheet, but its tag says floor 1. Renumber it to give it a floor 2 tag.");
    const renamed = await ok("device", "renumber", JOB, "C-1-02");
    expect(JSON.stringify(renamed.changes)).toContain("now Device C-2-02");
    expect(doc().devices.map((d) => [d.name, d.buildingFloor])).toEqual([["C-1-01", 1], ["C-2-02", 2], ["C-2-01", 2]]);
    const after = (await ok("schedule", "list", JOB)) as { schedule: string; sync: string }[];
    expect(after.find((row) => row.schedule === "camera-grid")!.sync).toBe("Matches the plan.");
    // A new camera on floor 1 never takes the number the moved one gave up and still shows.
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,3");
    expect(doc().devices.at(-1)!.name).toBe("C-1-03");
  });
});

describe("plot's TypeScript cache", () => {
  it("runs the new code when a file changes but keeps its size and modified time", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "plot-ts-cache-test-"));
    try {
      const mod = path.join(dir, "words.ts");
      const runner = path.join(dir, "run.mjs");
      writeFileSync(runner, `await import(${JSON.stringify(path.join(import.meta.dirname, "..", "bin", "ts-cache.mjs"))});\nconst m = await import("./words.ts");\nconsole.log(m.words);\n`);
      writeFileSync(mod, 'export const words: string = "first";\n');
      const run = () => spawnSync(process.execPath, [runner], { encoding: "utf8", env: { ...process.env, PLOT_TS_CACHE: "1" } }).stdout.trim();
      expect(run()).toBe("first");
      const was = statSync(mod);
      writeFileSync(mod, 'export const words: string = "other";\n');
      utimesSync(mod, was.atime, was.mtime);
      expect(statSync(mod).size).toBe(was.size);
      expect(run()).toBe("other");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30000);
});

describe("an applied job Excel no longer holds the file forever", () => {
  it("counts the workbook he applied as seen: the next save writes it from the job, and a copy goes to the backups", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    const plt = path.join(root(), FILE);
    const xlsx = patchingXlsxPathFor(plt);
    // He adds a card reader row Plot can't place (no IP Block tags CR) and does not add it in the review.
    writeFileSync(xlsx, writeXlsxSheet({ sheetName: PATCHING_TITLE, rows: [...patchingTableOf(doc()), ["CR-1-09"]] }));
    expect(patchingExcelHoldsEdits(plt, doc())).toBe(true);
    // A workbook changed since he applied it is left alone.
    expect(acknowledgePatchingExcel(plt, "0000000000000000")).toBe(false);
    expect(patchingExcelHoldsEdits(plt, doc())).toBe(true);
    expect(acknowledgePatchingExcel(plt, revisionOf(readFileSync(xlsx)))).toBe(true);
    expect(patchingExcelHoldsEdits(plt, doc())).toBe(false);
    await ok("device", "set", JOB, "C-1-01", "--ip", "10.1.1.9");
    const rows = await parsePatchingXlsx(new Uint8Array(readFileSync(xlsx)));
    expect(rows.map((row) => [row.tag, row.ip])).toEqual([["C-1-01", "10.1.1.9"]]);
    const backups = readdirSync(path.join(path.dirname(plt), ".plot-backups"), { recursive: true }).map(String);
    expect(backups.some((name) => /applied-.* Maple Street School Patching Schedule\.xlsx$/.test(name))).toBe(true);
  });
});

describe("an amplifier with more zones than channels", () => {
  it("says which zone gets no 70 V line", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "8,14", "--zone", "1, 2, 3");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,14", "--zone", "3");
    const texts = pagingChecks(doc() as unknown as SystemHost).map((f) => f.text);
    expect(texts).toContain("AMP-1-01 lists 3 zones, but its V18 has 2 channels, so Zone 3 gets no 70 V line. Feed it from another amplifier.");
    await ok("device", "set", JOB, "AMP-1-01", "--zone", "1, 2");
    expect(pagingChecks(doc() as unknown as SystemHost).some((f) => f.text.includes("channels"))).toBe(false);
  });
});

describe("small words and guards", () => {
  it("names a list on stdin as that, not as -", async () => {
    const reply = spawnSync(process.execPath, [path.join(import.meta.dirname, "..", "bin", "plot.mjs"), "--root", root(), "device", "add", JOB, "--from", "-"], { input: '[{"block":"Nope","sheet":"B01","at":"6,3"}]', encoding: "utf8" });
    expect(JSON.parse(reply.stdout).error).toMatch(/^Row 1 of the list on stdin: There is no Block "Nope"/);
  }, 30000);

  it("the selection bar names the closet it sent to, and the minimap leaves a frozen Sheet alone", () => {
    expect(readFileSync("src/sheet/selection-bar.ts", "utf8")).toContain("`Sent ${picked.length === 1 ? picked[0]!.name : `${picked.length} Devices`} to ${closetLabelIn(closet, plan.closets)}`");
    const minimap = readFileSync("src/sheet/minimap.ts", "utf8");
    expect(minimap).toMatch(/is-plan-camera/);
    expect(minimap).toMatch(/if \(sheetFrozen\(\)\) return;/);
    expect(minimap).toMatch(/addEventListener\("pointercancel", up\)/);
  });
});
