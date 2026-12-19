import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { HOME_RUN_NOTE, NO_HOME_RUN_NOTE, noteText } from "../src/document/note-refs.ts";

/**
 * KAL-677 item 1, blind test 05 (NWR7): a speaker add-on tied into the owner's system names no closet, yet general
 * note 1 told the installer to home run each cable to "the closet the Cable Schedule names". EDC's plans print no
 * such note there, so a plan whose cables reach no known closet keeps only the labelling half.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-677-homerun-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const note1 = (job: string): string => {
  const doc = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
  const plan = allSheets(doc).find((sheet) => sheet.id === "B1")!;
  return noteText(doc, HOME_RUN_NOTE, plan);
};

describe("general note 1 names a closet only when the plan's cables reach one", () => {
  it("drops the home run half when the only closet is verify in field", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF", "--verify", "on");
    await ok("device", "add", "V", "--block", "C", "--sheet", "B01", "--at", "5,5");
    expect(note1("V")).toBe(NO_HOME_RUN_NOTE);
  }, 90_000);

  it("keeps the whole note when the plan's cables run to a known closet", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("closet", "add", "K", "--floor", "1", "--name", "MDF", "--room", "Office 1");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "5,5");
    expect(note1("K")).toBe(HOME_RUN_NOTE);
  }, 90_000);
});
