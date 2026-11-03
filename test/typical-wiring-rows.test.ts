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

describe("Door Operation from a wiring file", () => {
  it("puts Ingress, Egress and Fire Alarm paragraphs in the operation fields, not Notes", async () => {
    const file = path.join(root, "a1.json");
    await ok("spec", "preset", "Door A1", "--out", file);
    const made = await ok("typical", "new", JOB, "--kind", "door", "--wiring", file, "--ingress", "Card opens it.");
    const doc = parsePlot(readFileSync(path.join(root, made.job), "utf8"));
    const typical = doc.typicals.find((t) => typicalCode(t) === "A1")!;
    expect(typical.notes.some((note) => /^(ingress|egress|fire alarm)/i.test(note))).toBe(false);
    expect(typical.operation.ingress).toBe("Card opens it.");
    expect(typical.operation.egress).toMatch(/^Free egress at all times/);
    expect(typical.operation.fireAlarm).toMatch(/^In the event of fire alarm/);
  });
});

describe("a parts patch that moves a drawn part to another key", () => {
  it("is refused, since the drawing's key circles follow the wiring's part order", async () => {
    const file = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", file);
    const made = await ok("typical", "new", JOB, "--kind", "door", "--wiring", file);
    const rows = rowsOf(made.job, "B4").map(([key, maker, description, partNumber]) => ({ key, maker, description, partNumber, byOthers: false }));
    const swapped = rows.map((row, i) => ({ ...row, key: i === 0 ? rows[1]!.key : i === 1 ? rows[0]!.key : row.key }));
    const reply = await runCommand(root, ["typical", "edit", JOB, "B4", "--patch", JSON.stringify({ parts: swapped })]);
    expect(reply.ok).toBe(false);
    expect(String((reply as { error?: string }).error)).toMatch(/Key numbers follow the wiring's part order/);
  });
});

describe("typical wiring brings the file's words", () => {
  it("takes the new spec's notes and operation when nobody typed over the old ones", async () => {
    const file = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", file);
    const made = await ok("typical", "new", JOB, "--kind", "door", "--wiring", file);
    const spec = JSON.parse(readFileSync(file, "utf8"));
    spec.notes = { heading: "Door Operation", paragraphs: ["Ingress: New words in.", "Egress: New words out.", "Pull a spare pair."] };
    writeFileSync(file, JSON.stringify(spec));
    await ok("typical", "wiring", JOB, "B4", "--wiring", file);
    const doc = parsePlot(readFileSync(path.join(root, made.job), "utf8"));
    const typical = doc.typicals.find((t) => typicalCode(t) === "B4")!;
    expect(typical.operation.ingress).toBe("New words in.");
    expect(typical.notes).toEqual(["Pull a spare pair."]);
  });
});
