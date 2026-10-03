import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { LONG_TAG_LETTERS, setWarningText, type SetWarning } from "../src/document/issue-checks.ts";
import { bubbleWordWidthIn } from "../src/document/print-tag-font.ts";
import { BUBBLE_STROKE_IN, BUBBLE_WORD_STROKE_PT, bubbleDiameterIn, bubbleLayout, bubbleWordsIn, type BubbleText } from "../src/document/tag-bubble.ts";

/**
 * Bughunt 5, the two items it left (docs/ui/build-v4/BUGHUNT-5.md, 9 and 10).
 * The panel's W,H rows are looked at in `scripts/bughunt-5-left-look.mjs`.
 */

const LONG = "CAMERA-NORTH-STAIRWELL-LEVEL-ONE-ENTRY-VESTIBULE-EAST-WALL-0001";
const SHORT = ["C-1-01", "C-1-02", "C-1-03", "LENS-1-01", "DC-1-04"];
const tag = (name: string): BubbleText => ({ name, cable: "A1", typical: "N1" });

/** How far the name's farthest corner reaches from the bubble's center, its own stroke included. */
function nameReachIn(text: BubbleText, diameterIn: number, sheetPt: number): number {
  const words = bubbleWordsIn(text, diameterIn, sheetPt);
  const pt = words.sizePt ?? sheetPt;
  const layout = bubbleLayout(diameterIn, pt);
  const half = bubbleWordWidthIn(words.name, pt) / 2 + BUBBLE_WORD_STROKE_PT / 144;
  const top = -layout.name.dy + ((pt / 72) * 0.72) / 2;
  return Math.hypot(half, top);
}

describe("bughunt 5, item 9: a long tag's words stay inside its ring", () => {
  for (const sheetPt of [9, 12]) {
    it(`at ${sheetPt} pt tags, on the desk and in the PDF (one layout)`, () => {
      const names = [LONG, "CAMERA-NORTH-STAIR", ...SHORT];
      const d = bubbleDiameterIn(names.map(tag), sheetPt);
      for (const name of names) {
        expect(nameReachIn(tag(name), d, sheetPt), name).toBeLessThanOrEqual(d / 2 - BUBBLE_STROKE_IN / 2);
      }
    });
  }

  it("keeps round 3: short tags print at the Sheet's type, the long one smaller, never under 6.75 pt", () => {
    const short = bubbleDiameterIn(SHORT.map(tag), 9);
    const all = bubbleDiameterIn([...SHORT, LONG].map(tag), 9);
    expect(all).toBeGreaterThan(short);
    for (const name of SHORT) expect(bubbleWordsIn(tag(name), all, 9).sizePt).toBeUndefined();
    expect(bubbleWordsIn(tag(LONG), all, 9).sizePt).toBe(6.75);
  });

  it("leaves a Sheet of short tags its old size", () => {
    expect(bubbleDiameterIn(SHORT.map(tag), 9)).toBe(bubbleDiameterIn(SHORT.slice(0, 3).map(tag), 9));
  });
});

let root = "";
const JOB = "Long Tags";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("bughunt 5, item 9: Issue warns on a tag over 16 letters", () => {
  beforeEach(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-bughunt-5-left-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("device", "add", JOB, "--block", "block-c", "--sheet", "B01", "--at", "5,5", "--typical", "N1");
    await ok("device", "add", JOB, "--block", "block-c", "--sheet", "B01", "--at", "6,5");
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("says nothing for C-1-01 style tags", async () => {
    const check = await ok("check", JOB);
    expect((check.notes ?? []).join(" ")).not.toContain("too long");
  });

  it("names the long tag and its Sheet, as a note that never fails the check", async () => {
    await ok("device", "set", JOB, "C-1-01", "--tag", LONG);
    await ok("device", "set", JOB, "C-1-02", "--tag", "C-1-0000000000002");
    const check = await ok("check", JOB);
    const note = (check.notes as string[]).find((line) => line.includes("too long"));
    expect(note).toBe(`${LONG} and C-1-0000000000002 are too long to print well: over 16 letters. They print in small type, and every bubble on B01 grows to hold them. Use a short tag like C-1-01.`);
  });

  it("counts letters at 16 and over, one or many, bubbles or plain tags", () => {
    expect(LONG_TAG_LETTERS).toBe(16);
    const one: SetWarning = { kind: "longTag", sheetId: "B1", number: "B01", tags: [LONG], bubbles: true };
    expect(setWarningText(one)).toBe(`${LONG} is too long to print well: over 16 letters. It prints in small type, and every bubble on B01 grows to hold it. Use a short tag like C-1-01.`);
    expect(setWarningText({ ...one, bubbles: false })).toBe(`${LONG} is too long to print well: over 16 letters. It crowds the plan on B01. Use a short tag like C-1-01.`);
  });

  it("leaves a 16-letter tag alone", async () => {
    await ok("device", "set", JOB, "C-1-01", "--tag", "C-1-000000000001");
    const check = await ok("check", JOB);
    expect((check.notes ?? []).join(" ")).not.toContain("too long");
  });
});
