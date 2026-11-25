/**
 * KAL-798 batch 7a: schedules, data and counts, from the real-user testers' reports.
 * C#7 the Block Count card says the Total the table prints; A#16 Issue names an empty Legend;
 * C#18 "Block rows: 7 facts" with a space, and Show me on the stranded part and no-Typical lines;
 * C#13 a lone door contact keeps one name on G01 and H01; C#23 dragged column widths are kept;
 * C#21 the sort arrow's hand and Excel's up arrow for A to Z, the open card loses the hand.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { TABLE_SPECS } from "../src/document/tables/index.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";
import { storeColumnWidths, storedColumnWidths } from "../src/sheet/schedule-columns.ts";

let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function job(): Promise<{ ok: (...argv: string[]) => Promise<unknown>; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-798-7a-"));
  const ok = async (...argv: string[]) => {
    const r = (await runCommand(root, argv)) as { ok: boolean; result?: unknown };
    expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true);
    return r.result;
  };
  await ok("job", "new", "J", "--name", "J");
  return { ok, doc: () => parsePlot(readFileSync(path.join(root, "J", "J.plt"), "utf8")) };
}

const spec = (id: string) => TABLE_SPECS.find((item) => item.id === id)!;

describe("C#7: the Block Count card says the table's Total", () => {
  it("leaves out the door hardware the Total leaves out", async () => {
    const { ok, doc } = await job();
    await ok("device", "add", "J", "--block", "ACP", "--sheet", "B01", "--at", "2,2");
    await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "5,8", "--typical", "A1");
    await ok("device", "add", "J", "--block", "DC", "--sheet", "B01", "--at", "5.3,8");
    const d = doc();
    const total = setScheduleOf(d, "bom").total;
    expect(total).toBeDefined();
    const blocks = Number(total![5]);
    expect(blocks).toBeLessThan(d.devices.length);
    expect(spec("bom").count(d)).toBe(`${blocks} Block${blocks === 1 ? "" : "s"}`);
  }, 120_000);
});

describe("A#16: Issue names an empty Legend", () => {
  it("warns on a new job and goes quiet once a Block is on a plan", async () => {
    const { ok, doc } = await job();
    const empty = setWarnings(doc() as never).find((item) => item.kind === "emptyLegend");
    expect(empty).toBeDefined();
    expect(setWarningText(empty!)).toBe("The Legend on A02 is empty: no Block is on a plan yet, so it prints only its headings. Place Blocks on a plan, or take A02 out of the set.");
    // The line takes you to the Page.
    const html = renderPrintDialogHtml({ ...printPromptFrom(doc()), revNumber: "0" } as never);
    expect(html).toMatch(/The Legend on A02 is empty[^<]*<\/span> <button type="button" class="p-link" data-print-sheet="A2"/);
    await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "5,8");
    expect(setWarnings(doc() as never).some((item) => item.kind === "emptyLegend")).toBe(false);
  }, 120_000);
});

describe("C#18 and C#13: the Issue box's lines read right and take you there", () => {
  it("puts a space after Block rows:, and Show me on a stranded contact and a Block with no Typical", async () => {
    const { ok, doc } = await job();
    await ok("device", "add", "J", "--block", "ACP", "--sheet", "B01", "--at", "2,2");
    await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "5,8", "--typical", "A1");
    await ok("device", "add", "J", "--block", "DC", "--sheet", "B01", "--at", "5.3,8");
    await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "10,8", "--typical", "A1");
    // A contact well off any reader, on a plan with no scale.
    await ok("device", "add", "J", "--block", "DC", "--sheet", "B01", "--at", "12,8");
    const d = doc();
    const lone = d.devices.find((device) => device.name === "DC-1-02")!;
    const warnings = setWarnings(d as never);
    const alone = warnings.find((item) => item.kind === "doorPartAlone");
    const bare = warnings.find((item) => item.kind === "noTypical");
    expect(alone && "deviceId" in alone ? alone.deviceId : undefined).toBe(lone.id);
    expect(bare && "deviceId" in bare ? bare.deviceId : undefined).toBe(lone.id);
    const html = renderPrintDialogHtml({ ...printPromptFrom(d), revNumber: "0" } as never);
    expect(html).toMatch(/DC-1-02 has no cable[^<]*<\/span> <button type="button" class="p-link" data-print-device=/);
    expect(html).toMatch(/Block rows: \d+ facts? missing on \d+ Blocks?/);
    expect(html).not.toMatch(/Block rows:\d/);
  }, 120_000);

  it("gives a lone contact one name of its own, the same on G01 and H01", async () => {
    const { ok, doc } = await job();
    await ok("device", "add", "J", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--model", "AC43");
    await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "5,8", "--typical", "A6");
    await ok("device", "add", "J", "--block", "DC", "--sheet", "B01", "--at", "5.3,8");
    await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "10,8", "--typical", "A6");
    await ok("device", "add", "J", "--block", "DC", "--sheet", "B01", "--at", "12,8");
    const d = doc();
    const points = setScheduleOf(d, "access").groups.flatMap((group) => group.rows).map((row) => row.cells[2]!);
    expect(new Set(points).size).toBe(points.length);
    const terminations = (spec("termination").data(d as never) as unknown as { rows: { cells: string[] }[] }).rows.map((row) => row.cells[2]!);
    expect([...terminations].sort()).toEqual([...points].sort());
  }, 120_000);
});

describe("C#23: dragged column widths are kept", () => {
  const memory = (): Pick<Storage, "getItem" | "setItem"> => {
    const kept = new Map<string, string>();
    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
  };

  it("keeps each width by column key, per Schedule", () => {
    const store = memory();
    expect(storedColumnWidths("camera", store).size).toBe(0);
    storeColumnWidths("camera", new Map([["location", 185.4]]), store);
    storeColumnWidths("camera", new Map([["tag", 90]]), store);
    expect(Object.fromEntries(storedColumnWidths("camera", store))).toEqual({ location: 185, tag: 90 });
    expect(storedColumnWidths("cable", store).size).toBe(0);
  });

  it("drops a broken or silly saved width", () => {
    const store = memory();
    store.setItem("plot.schedule.widths.camera", "{not json");
    expect(storedColumnWidths("camera", store).size).toBe(0);
    store.setItem("plot.schedule.widths.camera", JSON.stringify({ location: 3, tag: "wide", floor: 70 }));
    expect(Object.fromEntries(storedColumnWidths("camera", store))).toEqual({ floor: 70 });
  });
});

describe("C#21: Schedule cursors and the sort arrow", () => {
  const css = (file: string) => readFileSync(path.join(import.meta.dirname, "..", "src", "styles", file), "utf8");

  it("shows Excel's up arrow for A to Z and the hand over the arrow", () => {
    const workflow = css("workflow.css");
    // The engine marks A to Z "arrow-down".
    expect(workflow).toMatch(/td\.arrow-down \{\s*background-image: var\(--glyph-sort-up\);/);
    expect(workflow).toMatch(/td\.arrow-up \{\s*background-image: var\(--glyph-sort-down\);/);
    expect(workflow).toMatch(/td\.is-sort-zone \{\s*cursor: pointer;/);
    expect(workflow).toMatch(/td\.is-edge-zone \{\s*cursor: col-resize;/);
    expect(workflow).toMatch(/tbody > tr > td \{\s*cursor: cell;/);
  });

  it("takes the hand off the open Schedule's card", () => {
    expect(css("panels.css")).toMatch(/\.sc-card\[aria-pressed="true"\] \{[^}]*cursor: default;/);
  });
});
