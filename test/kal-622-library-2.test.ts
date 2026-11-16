import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { tmpdir } from "node:os";
import { runCommand } from "../src/agent/commands.ts";

/** KAL-622, second round: the closet catalog, paging, booster coax and the --fit trap. */

const { ok, root } = useJob();

async function planPdf(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawRectangle({ x: 216, y: 216, width: 240 * 9, height: 120 * 9, borderWidth: 4 });
  writeFileSync(file, await pdf.save());
  return file;
}

/** Center Square, hub job 157 gap 4: --fit on a scaled Sheet kept the scaled box and said nothing. */
describe("sheet plan --fit on a scaled Sheet", () => {
  it("warns that it kept the Drawing Scale and box, and gives the box", async () => {
    const file = await planPdf(path.join(root(), "plan.pdf"));
    const fit = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    expect(fit.warning ?? "").not.toContain("--fit kept");
    const x0 = fit.plan.box.x + 216 * fit.plan.pointIn;
    const x1 = x0 + 240 * 9 * fit.plan.pointIn;
    await ok("sheet", "scale", JOB, "B01", "--from", `${x0},5`, "--to", `${x1},5`, "--length", "240'", "--snap", `3/32" = 1'-0"`);
    const again = await ok("sheet", "plan", JOB, "B01", "--fit");
    expect(again.plan.drawingScale).toBe(`3/32" = 1'-0"`);
    expect(again.warning).toContain(`--fit kept B01's Drawing Scale (3/32" = 1'-0")`);
    expect(again.warning).toContain(`${again.plan.box.w} x ${again.plan.box.h} in`);
  });
});

/** Gamers Choice, hub job 76 gap 5: the typed 48-port panel still landed 24 drops, and the UDM-SE had no box. */
describe("closet catalog: Leviton 48-port panel and UniFi UDM-SE", () => {
  it("lands 30 drops on one typed 69586-U48 and adds the UDM-SE in the rack", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "plot-76-"));
    try {
      const run = async (...argv: string[]) => { const r: any = await runCommand(dir, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      const boxes = async () => (await run("gear", "list", "T", "MDF")).closets[0].boxes as { tag: string; model: string; why: string; where: string }[];
      await run("job", "new", "T", "--name", "T");
      await run("closet", "add", "T", "--floor", "1", "--name", "MDF");
      await run("closet", "wall", "T", "MDF", "--network", "edc");
      for (let i = 0; i < 30; i += 1) await run("device", "add", "T", "--block", "C", "--sheet", "B01", "--at", `${2 + (i % 10)},${2 + Math.floor(i / 10)}`);
      expect((await boxes()).filter((b) => b.tag.startsWith("PP-")).length).toBe(2);
      await run("gear", "set", "T", "MDF", "PP-1", "--model", "69586-U48");
      const panels = (await boxes()).filter((b) => b.tag.startsWith("PP-"));
      expect(panels.map((b) => b.model)).toEqual(["69586-U48"]);
      expect(panels[0]!.why).toMatch(/^Lands 3\d drops$/);
      await run("gear", "add", "T", "MDF", "UDM-SE");
      expect((await boxes()).find((b) => b.model === "UDM-SE")?.where).toBe("rack");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 300_000);
});

/** Woodbury West End, hub job 103 gap 6: a booster with no antenna Devices printed one J2 row with no far end. */
describe("a booster's inside coax runs", () => {
  it("lists each run of its Typical, both ends named, on the Cable Schedule", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "plot-103-"));
    try {
      const run = async (...argv: string[]) => { const r: any = await runCommand(dir, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      await run("job", "new", "T", "--name", "T");
      await run("closet", "add", "T", "--floor", "1", "--name", "MDF");
      await run("block", "add", "T", "--name", "BDA", "--figure", "equipment");
      await run("device", "add", "T", "--block", "BDA", "--sheet", "B01", "--at", "5,5", "--typical", "M7");
      const shown = await run("schedule", "show", "T", "cable");
      const rows = shown.groups.flatMap((g: any) => g.rows).map((r: any) => r.cells);
      expect(rows.map((r: any) => `${r["Cable Tag"]} ${r.Terminations}`)).toEqual([
        "DN-01-01 Donor Antenna to Surge Protector",
        "DN-01-01 Surge Protector to Cell Signal Amplifier",
        "IN-01-01 Cell Signal Amplifier to Tap, -10 dB",
        "IN-01-01 Tap, -10 dB to Dome Antenna 1",
        "IN-01-01 Tap, -10 dB to Splitter, 2-Way",
        "IN-01-01 Splitter, 2-Way to Dome Antenna 2",
        "IN-01-01 Splitter, 2-Way to Dome Antenna 3",
      ]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 300_000);
});

/** Specialty Steel, hub job 09 gaps 8 and 9: no one-amplifier telephone head end beyond V10, no voice-activated strobe relay. */
describe("paging: V35 telephone head end and V36 VAR1 strobe", () => {
  it("ships both, passing the circuit checker, with Bogen's parts on the rows", async () => {
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const { checkCircuit } = await import("../src/document/circuit/check.ts");
    const lib = (builtinTypicalsLibrary() as unknown as { typicals: { family: string; number: number; parts: { partNumber: string }[]; wiring: any }[] }).typicals;
    const parts = (n: number) => lib.find((t) => t.family === "V" && t.number === n)!.parts.map((p) => p.partNumber);
    expect(parts(35)).toEqual(expect.arrayContaining(["8301", "TPU600-G2"]));
    expect(parts(36)).toEqual(expect.arrayContaining(["VAR1", "PRS40C"]));
    for (const n of [35, 36]) expect(checkCircuit(lib.find((t) => t.family === "V" && t.number === n)!.wiring).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
  }, 120_000);
});
