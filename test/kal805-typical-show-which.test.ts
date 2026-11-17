import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { asPrintedNote } from "../src/agent/describe.ts";

/**
 * NWR7 (blind test 05 round 5 gap 2, KAL-805 item 5): `typical show` gave the right AsPrinted lists, but its plain
 * `parts` and `wiring` still named the library's WBR speaker and the zone notes. An agent that read those first got
 * another answer than the page. The reply now says, near the top, which lists the page prints.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-805-which-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const speakerCode = async (job: string) =>
  ((await ok("typical", "list", job)) as { typical: string; heading: string }[]).find((one) => /Speaker/.test(one.heading))!.typical;

describe("typical show says which lists the page prints (KAL-805 item 5)", () => {
  it("names every AsPrinted list on a tie-in V01, before the plain lists", async () => {
    await ok("job", "new", "N", "--name", "N", "--systems", "Paging");
    await ok("device", "add", "N", "--block", "SPK", "--sheet", "B01", "--at", "5,5");
    const show = await ok("typical", "show", "N", await speakerCode("N"));
    expect(show.asPrinted).toBe(
      "The page prints other words than this Typical holds. Read partsAsPrinted, notesAsPrinted, cableLabelRuleAsPrinted and wiringAsPrinted for what the set shows. parts, notes, cableLabelRule and wiring are what the Typical itself holds: the words your edits change.",
    );
    const keys = Object.keys(show);
    expect(keys.indexOf("asPrinted")).toBeLessThan(keys.indexOf("parts"));
  }, 60_000);

  it("names only the lists that differ", async () => {
    await ok("job", "new", "P", "--name", "P", "--systems", "Paging");
    await ok("device", "add", "P", "--block", "AMP", "--sheet", "B01", "--at", "20,10", "--zone", "1 Hall");
    await ok("device", "add", "P", "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--zone", "1 Hall", "--model", "S86T725PG8WBR");
    // Two taps on the zone, so the detail keeps the library's mixed sample taps (KAL-805 item 6).
    await ok("device", "add", "P", "--block", "SPK", "--sheet", "B01", "--at", "8,5", "--zone", "1 Hall", "--model", "S86T725PG8WBR");
    await ok("schedule", "set", "P", "av", "--row", "SPK-1-02", "--col", "Tap", "--value", "2");
    const show = await ok("typical", "show", "P", await speakerCode("P"));
    // A new amplifier's job prints "Loop the speaker line..." over the library's head-end swap note, and nothing else.
    expect(show.partsAsPrinted).toBeUndefined();
    expect(show.wiringAsPrinted).toBeUndefined();
    expect(show.notesAsPrinted).toBeDefined();
    expect(show.asPrinted).toBe(
      "The page prints other words than this Typical holds. Read notesAsPrinted for what the set shows. notes is what the Typical itself holds: the words your edits change.",
    );
  }, 60_000);

  it("says nothing when no list differs", () => {
    expect(asPrintedNote([])).toBeNull();
  });
});
