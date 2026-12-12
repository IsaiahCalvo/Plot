import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * ClickUp rebuilds (Noor-Ul-Iman S12-2, Specialty Steel S13-4, Somerset S16-6,
 * Fort Lee S18-2b/3): a Typical made from a wiring file had parts rows with no
 * maker or part number though the key text named them, and `typical wiring`
 * put the file's words back over a hand-typed row.
 */

let root = "";
const JOB = "Rows";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const rowsOf = (job: string, code: string) => {
  const doc = parsePlot(readFileSync(path.join(root, job), "utf8"));
  return doc.typicals.find((t) => typicalCode(t) === code)!.parts.map((p) => [p.key, p.maker, p.description, p.partNumber]);
};

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-wiring-rows-"));
  await ok("job", "new", JOB, "--name", JOB);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("parts rows from a wiring file", () => {
  it("fills Maker and Part Number from the key text, and keeps a typed row when the wiring comes again", async () => {
    const file = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", file);
    const spec = JSON.parse(readFileSync(file, "utf8"));
    for (const part of spec.parts) if (part.id === "REX") part.keyText = "Bosch, Request-to-exit Motion Sensor, DS160";
    writeFileSync(file, JSON.stringify(spec));
    const made = await ok("typical", "new", JOB, "--kind", "door", "--wiring", file);
    const rex = rowsOf(made.job, "B4").find((row) => row[2] === "Request-to-exit Motion Sensor")!;
    expect(rex.slice(1)).toEqual(["Bosch", "Request-to-exit Motion Sensor", "DS160"]);
    const typed = rowsOf(made.job, "B4").map(([key, maker, description, partNumber]) => ({ key, maker, description, partNumber: key === rex[0] ? "DS161" : partNumber, byOthers: false }));
    await ok("typical", "edit", JOB, "B4", "--patch", JSON.stringify({ parts: typed }));
    await ok("typical", "wiring", JOB, "B4", "--wiring", file);
    expect(rowsOf(made.job, "B4").find((row) => row[0] === rex[0])![3]).toBe("DS161");
  });
});

describe("notes on a wiring write", () => {
  const notesOf = (job: string, code: string): readonly string[] => parsePlot(readFileSync(path.join(root, job), "utf8")).typicals.find((t) => typicalCode(t) === code)!.notes;

  it("takes the file's new notes, but keeps notes edited on the Typical unless --file-notes (Englewood N1 to N3)", async () => {
    const file = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", file);
    const spec = JSON.parse(readFileSync(file, "utf8"));
    spec.notes = { ...(spec.notes ?? {}), paragraphs: ["File note one."] };
    writeFileSync(file, JSON.stringify(spec));
    const made = await ok("typical", "new", JOB, "--kind", "door", "--wiring", file);
    expect(notesOf(made.job, "B4")).toEqual(["File note one."]);
    // Never edited: the file's next notes come in (River Edge gap 15).
    spec.notes.paragraphs = ["File note two."];
    writeFileSync(file, JSON.stringify(spec));
    await ok("typical", "wiring", JOB, "B4", "--wiring", file);
    expect(notesOf(made.job, "B4")).toEqual(["File note two."]);
    // Edited on the Typical: his words stay, and the reply says so.
    await ok("typical", "edit", JOB, "B4", "--patch", JSON.stringify({ notes: ["Coordinate the strike with the door supplier."] }));
    spec.notes.paragraphs = ["File note three."];
    writeFileSync(file, JSON.stringify(spec));
    const kept = await ok("typical", "wiring", JOB, "B4", "--wiring", file);
    expect(notesOf(made.job, "B4")).toEqual(["Coordinate the strike with the door supplier."]);
    expect(kept.note).toMatch(/keeps its own notes/);
    await ok("typical", "wiring", JOB, "B4", "--wiring", file, "--file-notes");
    expect(notesOf(made.job, "B4")).toEqual(["File note three."]);
  });
});

