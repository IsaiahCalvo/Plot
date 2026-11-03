// Davion gap 23: a note reference to a drawing without its page number, and saying so on --add.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { resolveNoteText } from "../src/document/note-refs.ts";

let root = "";
const JOB = "Refs";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, "Ref Job.plt"), "utf8"));

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-refs-"));
  await ok("job", "new", JOB, "--name", "Ref Job");
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "108");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,6");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a note reference without its page number", { timeout: 120000 }, () => {
  it("means the drawing's first page", async () => {
    const pages = (await ok("page", "list", JOB)) as { pages?: { sheet: string; key: string | null }[] } & { sheet: string; key: string | null }[];
    const list = Array.isArray(pages) ? pages : pages.pages!;
    const first = list.find((item) => item.key === "schedule:cable:1")!.sheet;
    const job = doc();
    expect(resolveNoteText(job, "See {sheet:schedule:cable}.").text).toBe(`See ${first}.`);
    expect(resolveNoteText(job, "See {sheet:schedule:cable:1}.").text).toBe(`See ${first}.`);
    // A page number that is not there still finds nothing.
    expect(resolveNoteText(job, "See {sheet:schedule:cable:9}.").bad).toEqual(["{sheet:schedule:cable:9}"]);
  });

  it("--add says at once when a reference finds no page, and keeps the note", async () => {
    const reply = await ok("sheet", "notes", JOB, "B01", "--add", "Panel per {sheet:schedule:nothing}.");
    expect(reply.warnings).toEqual(["{sheet:schedule:nothing} finds no Sheet in this set. It prints plain words."]);
    const quiet = await ok("sheet", "notes", JOB, "B01", "--add", "Cables per {sheet:schedule:cable}.");
    expect(quiet.warnings).toBeUndefined();
    const notes = doc().sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!.notes!.notes.map((n) => n.text);
    expect(notes).toContain("Panel per {sheet:schedule:nothing}.");
  });
});
