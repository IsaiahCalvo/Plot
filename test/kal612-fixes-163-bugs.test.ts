import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { standbyTable } from "../src/document/panel-layout/standby.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { panelJobDoc } from "./panel-job.ts";

/**
 * KAL-612 fixes 163 item 6 (blind test set 10 round 1): the bugs found on the fire station (job 01) and the three-school
 * retrofit (job 02).
 */

let root = "";
const run = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f163-bugs-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("a reader swapped twice by --as keeps its voltage (job 01 bug 1)", () => {
  it("keeps +24 VDC from the first swap's row when the second names a Signo with no volts", async () => {
    await run("job", "new", "S1", "--name", "S1");
    await run("device", "add", "S1", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A1");
    await run("typical", "swap-part", "S1", "A1", "CR", "--as", "HID 20KNKS-00-000000");
    await run("typical", "swap-part", "S1", "A1", "CR", "--as", "HID 20NKS-00-000000");
    const parts = (await run("typical", "show", "S1", "A1")).parts as string[];
    // A Signo brings its own 12 VDC, HID Signo reader family datasheet PLT-04831: "Operating Voltage 12V DC" (set 10 job 01 round 4: no voltage failed Issue); owner OK 2026-12-02.
    expect(parts[1]).toBe("2. HID, Signo 20 Mullion Card Reader, OSDP, 12 VDC, 20NKS-00-000000");
  }, 120_000);
});

describe("the H01 page of a 16-door Mercury panel (job 01 bugs 2 to 5)", () => {
  // Worked out once for the four checks: each call laid the 16-door panel out afresh, about 1.5 s,
  // and a check made up to three of them, past the 5 s limit on GitHub (PR 912).
  let laid: ReturnType<typeof panelJob> | undefined;
  const job = () => (laid ??= panelJob(panelJobDoc(16, BUILTIN_A1)));
  let drawn: ReturnType<typeof panelPageDrawing> | undefined;
  const drawing = () => {
    if (drawn) return drawn;
    const page = panelPages(job(), () => null, 11).find((p) => p.kind === "type")!;
    return (drawn = panelPageDrawing(job(), page, 17, 11, () => null));
  };
  const words = () => drawing().prims.flatMap((p) => (p.t === "text" ? [p] : []));

  it("names the Maximal33D and both of its boards in the lock supply's box", () => {
    expect(job().builds[0]!.supplies.find((s) => s.role === "lock")!.product.model).toBe("Maximal33D");
    const text = words().map((p) => p.s).join(" | ");
    expect(text).toMatch(/Maximal33D/);
    expect(text).toMatch(/PDB1, PDB2: ?\|? ?ACM8CB/);
    expect(text).not.toMatch(/AL600ULXB \| PDB1: ACM8CB/);
  });

  it("keeps each supply balloon clear of the words above it", () => {
    const prims = drawing().prims;
    const balloons = prims.flatMap((p) => (p.t === "circle" ? [p] : []));
    const board = words().find((p) => p.s === "PD8UL" || /PD8UL$/.test(p.s))!;
    expect(board).toBeDefined();
    const over = balloons.filter((c) => Math.abs(c.cx - board.x) < 0.5 && c.cy - c.r < board.y && c.cy + c.r > board.y - (board.size / 72) * 0.72);
    expect(over).toEqual([]);
  });

  it("draws every board on the door view inside the door's frame", () => {
    const prims = drawing().prims;
    const door = words().find((p) => p.s === "Door" && p.italic)!;
    const frame = prims.flatMap((p) => (p.t === "rect" && p.y > door.y && Math.abs(p.x + p.w / 2 - door.x) < 0.05 ? [p] : [])).sort((a, b) => b.w * b.h - a.w * a.h)[0]!;
    const inside = prims.flatMap((p) => (p.t === "rect" && p.x > frame.x && p.x + p.w < frame.x + frame.w && p.y > frame.y ? [p] : []));
    expect(inside.length).toBeGreaterThan(4);
    for (const box of inside) expect(box.y + box.h).toBeLessThanOrEqual(frame.y + frame.h + 1e-6);
  });

  it("works out battery standby with the Maximal33D's four batteries", () => {
    const table = standbyTable(job().builds[0]!)!;
    expect(table.rows.map((row) => row.slice(0, 2))).toEqual([["LPS1-1-01", "4 x 12 V 7 Ah"], ["DPS1-1-01", "2 x 12 V 7 Ah"]]);
    expect(table.rows.every((row) => /h\*?$/.test(row[3]!))).toBe(true);
  });
});

describe("device add keeps --alternate (job 02 bug 1)", () => {
  it("prices a --from row and a single add in the add alternate", async () => {
    await run("job", "new", "ALT", "--name", "ALT");
    const rows = path.join(root, "rows.json");
    writeFileSync(rows, JSON.stringify([{ block: "CR", sheet: "B01", at: "6,6", typical: "A59", alternate: "1", leaves: "2" }, { block: "CR", sheet: "B01", at: "8,6", typical: "A1" }]));
    await run("device", "add", "ALT", "--from", rows);
    await run("device", "add", "ALT", "--block", "CR", "--sheet", "B01", "--at", "9,9", "--typical", "A1", "--alternate", "2");
    const list = (await run("device", "list", "ALT")) as { device: string; alternate?: number; fields: Record<string, string> }[];
    expect(list.map((d) => [d.device, d.alternate ?? 0, d.fields.leaves ?? ""])).toEqual([["CR-1-01", 1, "2"], ["CR-1-02", 0, ""], ["CR-1-03", 2, ""]]);
  }, 120_000);
});

describe("closet list and the riser agree on each site's main closet (job 02 bug 4)", () => {
  it("calls each separate site's first closet main in both", async () => {
    await run("job", "new", "SITES", "--name", "SITES");
    await run("sheet", "add", "SITES", "--section", "B", "--name", "School Two", "--floor", "1");
    for (const [building, sheet] of [["School One", "B01"], ["School Two", "B02"]] as const) {
      await run("sheet", "building", "SITES", sheet, "--building", building);
      for (const name of ["A", "B"]) {
        await run("closet", "add", "SITES", "--floor", "1", "--name", `${building} ${name}`, "--building", building);
      }
    }
    await run("riser", "sites", "SITES", "separate");
    const listed = ((await run("closet", "list", "SITES")).closets as { name: string; main: boolean }[]).map((c) => [c.name, c.main]);
    const riser = ((await run("riser", "show", "SITES")).closets as { closet: string; main: boolean }[]).map((c) => [c.closet.split(",")[0], c.main]);
    expect(listed).toEqual([["School One A", true], ["School One B", false], ["School Two A", true], ["School Two B", false]]);
    for (const [name, main] of riser) expect(listed.find(([n]) => n === name)?.[1]).toBe(main);
  }, 120_000);
});

void openJob;
