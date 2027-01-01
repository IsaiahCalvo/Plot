import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkTypicalSpec } from "../src/agent/check.ts";
import { runCommand } from "../src/agent/commands.ts";
import { findCollisions, generateTypical } from "../src/document/typical-gen/index.ts";
import { ALARM_I24 } from "../src/document/typical-gen/presets/dsc-alarm.ts";

/**
 * DSC HSM2204 siren output module fixes:
 * - #655: sirens landed on an HSM2204 output module (O1/O2) point to the module's I24 detail on both
 *   Cable Schedule and Intrusion Zone Schedule, while the main-panel Bell siren keeps I22.
 * - #658: a BE block using I24 with no compatible DSC panel fails `plot check` and names the block.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;

async function scheduleRows(job: string, kind: "cable" | "intrusion"): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, kind)) as { groups?: { rows: { cells: Cells }[] }[]; rows?: { cells: Cells }[] };
  return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((group) => group.rows.map((row) => row.cells));
}

async function dscJobWithSirens(job: string, sirens: number): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8");
  await ok("job", "alarm", job, "dsc");
  await ok("device", "add", job, "--block", "BE", "--sheet", "B01", "--at", "9,8");
  await ok("device", "add", job, "--block", "KP", "--sheet", "B01", "--at", "10,8");
  for (let n = 0; n < sirens; n += 1) {
    await ok("device", "add", job, "--block", "SS", "--sheet", "B01", "--at", `${12 + n},8`);
  }
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-655-658-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("#655: sirens on an HSM2204 output module point to the I24 detail", { timeout: 120_000 }, () => {
  it("points module-landed sirens to I24 on Cable and Intrusion schedules while keeping I22 on the panel siren", async () => {
    await dscJobWithSirens("S", 3);
    await ok("device", "add", "S", "--block", "BE", "--sheet", "B01", "--typical", "library:I24", "--at", "8,9", "--location", "MDF");

    const cables = await scheduleRows("S", "cable");
    const cableRow = (from: string) => cables.find((row) => row.From === from);
    expect(cableRow("SS-1-01")).toMatchObject({ To: "BP-1-01 BELL", Typical: "I22" });
    expect(cableRow("SS-1-02")).toMatchObject({ To: "BE-1-02 O1", Typical: "I24" });
    expect(cableRow("SS-1-03")).toMatchObject({ To: "BE-1-02 O2", Typical: "I24" });
    expect(cableRow("BE-1-02")).toMatchObject({ To: "BP-1-01 Corbus", Typical: "I24" });

    const intrusion = await scheduleRows("S", "intrusion");
    const zoneRow = (tag: string) => intrusion.find((row) => row["Point Name"] === tag);
    expect(zoneRow("SS-1-01")).toMatchObject({ "Panel/Expander and Input": "BP-1-01 Bell (auto)", Typical: "I22" });
    expect(zoneRow("SS-1-02")).toMatchObject({ "Panel/Expander and Input": "BE-1-02 O1 (auto)", Typical: "I24" });
    expect(zoneRow("SS-1-03")).toMatchObject({ "Panel/Expander and Input": "BE-1-02 O2 (auto)", Typical: "I24" });

    // BOM still orders 3 sirens and 1 HSM2204 output module (sirens are not miscounted as modules).
    const bom = (await ok("schedule", "show", "S", "bom")) as { groups: { rows: { cells: Cells }[] }[] };
    const bomRows = bom.groups.flatMap((group) => group.rows.map((row) => row.cells));
    const qtyOf = (part: string) => bomRows.find((row) => row["Part Number"] === part)?.Qty;
    expect(qtyOf("SD-15W")).toBe("3");
    expect(qtyOf("HSM2204")).toBe("1");

    const check = await ok("check", "S");
    expect(check.pass).toBe(true);
  });

  it("keeps I22 on an overflow siren that falls back to the main panel Bell output", async () => {
    await dscJobWithSirens("O", 4);
    await ok("device", "add", "O", "--block", "BE", "--sheet", "B01", "--typical", "library:I24", "--at", "8,9", "--location", "MDF");

    const cables = await scheduleRows("O", "cable");
    const cableRow = (from: string) => cables.find((row) => row.From === from);
    expect(cableRow("SS-1-01")).toMatchObject({ To: "BP-1-01 BELL", Typical: "I22" });
    expect(cableRow("SS-1-02")).toMatchObject({ To: "BE-1-02 O1", Typical: "I24" });
    expect(cableRow("SS-1-03")).toMatchObject({ To: "BE-1-02 O2", Typical: "I24" });
    expect(cableRow("SS-1-04")).toMatchObject({ To: "BP-1-01 BELL", Typical: "I22" });
  });
});

describe("#658: DSC output module with no compatible DSC panel fails plot check", { timeout: 120_000 }, () => {
  it("fails plot check and names the I24 block on a stock Verkada BP52 job", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "V", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", "V", "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("device", "add", "V", "--block", "BE", "--sheet", "B01", "--typical", "library:I24", "--at", "8,9", "--location", "MDF");

    const check = await ok("check", "V");
    expect(check.pass).toBe(false);
    const fail = (check.systems ?? []).find((item: { level: string; text: string }) => item.level === "fail" && item.text.includes("BE-1-01"));
    expect(fail).toBeDefined();
    expect(fail.text).toMatch(/DSC/i);
  });

  it("fails plot check when no alarm panel is placed at all and names every unassigned I24 block", async () => {
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "N", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", "N", "--block", "BE", "--sheet", "B01", "--typical", "library:I24", "--at", "8,9", "--location", "MDF");
    await ok("device", "add", "N", "--block", "BE", "--sheet", "B01", "--typical", "library:I24", "--at", "8.5,9", "--location", "MDF");

    const check = await ok("check", "N");
    expect(check.pass).toBe(false);
    const fail = (check.systems ?? []).find((item: { level: string; text: string }) => item.level === "fail" && item.text.includes("BE-1-01") && item.text.includes("BE-1-02"));
    expect(fail).toBeDefined();
    expect(fail.text).toMatch(/DSC/i);
  });

  it("auto-lands an I24 block on a DSC panel in a mixed job, and flags it if explicitly pointed at a Verkada panel", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "M", "MDF", "--sheet", "B01", "--at", "8,8");
    // Verkada BP52 nearer to the module than the DSC HS2128.
    await ok("device", "add", "M", "--block", "BP", "--sheet", "B01", "--at", "8.2,8", "--location", "MDF");
    await ok("device", "add", "M", "--block", "BP", "--sheet", "B01", "--typical", "library:I18", "--at", "14,8", "--location", "MDF");
    await ok("device", "add", "M", "--block", "BE", "--sheet", "B01", "--typical", "library:I24", "--at", "8.3,8.5", "--location", "MDF");

    // Auto-lands on BP-1-02 (DSC HS2128), so check passes.
    const autoCheck = await ok("check", "M");
    expect(autoCheck.pass).toBe(true);
    const cables = await scheduleRows("M", "cable");
    expect(cables.find((row) => row.From === "BE-1-01")?.To).toBe("BP-1-02 Corbus");

    // Explicitly pointing BE-1-01 at the Verkada BP52 fails check and names BE-1-01.
    await ok("device", "set", "M", "BE-1-01", "--panel", "BP-1-01");
    const badCheck = await ok("check", "M");
    expect(badCheck.pass).toBe(false);
    const fail = (badCheck.systems ?? []).find((item: { level: string; text: string }) => item.level === "fail" && item.text.includes("BE-1-01"));
    expect(fail).toBeDefined();
    expect(fail.text).toMatch(/DSC/i);
  });
});

describe("#660: I24 siren-module sheet draws and wires TAM, single AUX+, O1 and O2", () => {
  it("draws the real HSM2204 terminal list (one AUX+, TAM jumpered to BLK, O1, O2) matching every terminal named in its notes", () => {
    const check = checkTypicalSpec(ALARM_I24, "I24");
    expect(check.pass).toBe(true);
    expect(check.circuit).toEqual([]);
    expect(check.wiring).toEqual([]);
    expect(check.drawing.overlaps).toEqual([]);

    const out = generateTypical(ALARM_I24);
    expect(out.report.undrawn).toEqual([]);
    expect(findCollisions(out.drawing)).toEqual([]);

    // The HSM2204 part carries one AUX+ screw and a TAM screw (DSC PowerSeries Neo manual Fig. 2-7).
    const om = ALARM_I24.parts.find((part) => part.id === "OM")!;
    expect(om.terminals.map((terminal) => terminal.text ?? terminal.name)).toEqual([
      "TAM", "RED", "BLK", "YEL", "GRN", "O1", "AUX+", "O2", "AC", "AC", "BAT+", "BAT−",
    ]);

    // Count drawn terminal labels (not just unique Set) so duplicate AUX+ screws or a missing TAM cannot slip past.
    const drawnTerminals = out.drawing.prims
      .filter((prim): prim is Extract<typeof prim, { t: "text" }> => prim.t === "text" && prim.tag === "terminalName")
      .map((prim) => prim.s);
    const countOf = (label: string) => drawnTerminals.filter((s) => s === label).length;
    expect(countOf("AUX+")).toBe(1);
    expect(countOf("TAM")).toBe(1);
    expect(countOf("O1")).toBe(1);
    expect(countOf("O2")).toBe(1);

    // Note 1's TAM-to-BLK jumper is present and drawn on the sheet.
    expect(ALARM_I24.jumpers).toEqual(
      expect.arrayContaining([{ a: { part: "OM", terminal: "TAM" }, b: { part: "OM", terminal: "BLK" } }]),
    );
    expect(out.drawing.prims.some((prim) => (prim.tag ?? "").startsWith("fan:J0"))).toBe(true);

    // Every terminal named in I24's notes (including Note 1's TAM, AC, BLK; Note 2's Corbus; Note 3/4's AUX+, O1, O2) exists on the drawing.
    const notesText = (ALARM_I24.notes?.paragraphs ?? []).join(" ");
    const notedTerminals = [...new Set(notesText.match(/\b(?:TAM|O1|O2|RED|BLK|YEL|GRN|AC)\b|AUX\+/g) ?? [])];
    expect(notedTerminals).toEqual(expect.arrayContaining(["AC", "TAM", "RED", "BLK", "YEL", "GRN", "AUX+", "O1", "O2"]));
    for (const terminal of notedTerminals) {
      expect(drawnTerminals.includes(terminal), `expected terminal "${terminal}" from I24 notes to be drawn`).toBe(true);
    }

    // Both siren output runs land their Red wire on the single AUX+ screw and their Black wire on O1 / O2.
    const s1 = ALARM_I24.cables.find((cable) => cable.id === "S1")!;
    const s2 = ALARM_I24.cables.find((cable) => cable.id === "S2")!;
    expect(s1.conductors.map((c) => c.to)).toEqual([[{ part: "OM", terminal: "AUX+" }], [{ part: "OM", terminal: "O1" }]]);
    expect(s2.conductors.map((c) => c.to)).toEqual([[{ part: "OM", terminal: "AUX+" }], [{ part: "OM", terminal: "O2" }]]);
    const homes = out.drawing.prims
      .filter((prim): prim is Extract<typeof prim, { t: "text" }> => prim.t === "text" && prim.tag === "home")
      .map((prim) => prim.s);
    expect(homes).toEqual(expect.arrayContaining(["To Siren 1 (O1)", "To Siren 2 (O2)"]));
  });
});
