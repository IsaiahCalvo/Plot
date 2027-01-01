import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Tester report #656 (Codex round 2): `camera coverage` counted a dual head's heads as corridor coverage even when
 * `device view --heads` aimed them at the corridor's walls. Heads aimed one by one count only where they look.
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "t656-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...a: string[]): Promise<any> => {
  const r = (await runCommand(root, a)) as any;
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};

/** A 36 x 24 in page at 1/8" = 1'-0": an east-west corridor 8 ft wide and 200 ft long, named CORRIDOR C100. */
async function plan(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawText(`FIRST FLOOR PLAN   SCALE: 1/8" = 1'-0"`, { x: 216, y: 1600, size: 28, font });
  page.drawLine({ start: { x: 300, y: 872 }, end: { x: 2100, y: 872 }, thickness: 2 });
  page.drawLine({ start: { x: 300, y: 800 }, end: { x: 2100, y: 800 }, thickness: 2 });
  page.drawText("CORRIDOR", { x: 1300, y: 840, size: 12, font });
  page.drawText("C100", { x: 1316, y: 826, size: 12, font });
  ["101", "102", "103", "104", "105", "106"].forEach((one, i) => page.drawText(`ROOM ${one}`, { x: 1100 + i * 150, y: 1000, size: 10, font }));
  writeFileSync(file, await pdf.save());
  return file;
}

describe("dual heads aimed at a corridor's walls (#656)", () => {
  let k = 0;
  let x0 = 0;
  let y0 = 0;
  const at = (x: number, y: number) => `${(x0 + x * k).toFixed(3)},${(y0 + (24 * 72 - y) * k).toFixed(3)}`;
  const rooms = async () => (await run("camera", "coverage", "J", "B01")).rooms;
  const tags: string[] = [];
  beforeAll(async () => {
    await run("job", "new", "J", "--name", "J");
    await run("sheet", "plan", "J", "B01", "--file", await plan(path.join(root, "plan.pdf")));
    await run("sheet", "scale", "J", "B01", "--printed", `1/8" = 1'-0"`);
    const typical = /--typical (R\d+)/.exec(String((await run("block", "find", "J", "6.0C-H5DH-DO1-IR")).hint))![1]!;
    await run("block", "add", "J", "--name", "Avigilon 6.0C-H5DH-DO1-IR", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", typical);
    const sheet = (await run("sheet", "list", "J")).find((one: any) => one.sheet === "B01").plan;
    [k, x0, y0] = [sheet.pointIn, sheet.box.x, sheet.box.y];
    await run("device", "add", "J", "--block", "Verkada CD53", "--sheet", "B01", "--at", at(700, 1300));
    for (const x of [800, 1700]) {
      const added = await run("device", "add", "J", "--block", "Avigilon 6.0C-H5DH-DO1-IR", "--sheet", "B01", "--at", at(x, 836));
      tags.push(/C-[\d-]+/.exec(JSON.stringify(added))![0]);
    }
  }, 120_000);

  it("counts two dual heads hung in the corridor as its four heads, as before", async () => {
    const r = await rooms();
    expect(r.places).toBeUndefined();
    expect(r.corridors).toEqual([expect.objectContaining({ takes: 4, has: 4 })]);
  }, 120_000);

  it("drops heads aimed across the corridor at its walls, and lists the corridor as short", async () => {
    for (const tag of tags) await run("device", "view", "J", tag, "--heads", "0,180");
    const r = await rooms();
    expect(r.places?.[0]).toMatchObject({ place: "CORRIDOR", takes: 4 });
    expect(r.places[0].has).toBeLessThan(4);
  }, 120_000);

  it("counts them again once aimed down the corridor", async () => {
    for (const tag of tags) await run("device", "view", "J", tag, "--heads", "90,270");
    const r = await rooms();
    expect(r.places).toBeUndefined();
    expect(r.corridors).toEqual([expect.objectContaining({ takes: 4, has: 4 })]);
  }, 120_000);
});
