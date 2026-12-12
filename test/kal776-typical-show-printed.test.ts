import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { TIE_IN_NOTES } from "../src/document/paging-speaker-detail.ts";

/**
 * NWR7 (blind test 05 round 4 gap 3, KAL-776 item 7): a speaker-only add-on's V01 prints the WVR speaker EDC sells as
 * LENSSPKR2, the tie-in notes and no zone. `typical show` listed the library's WBR part, the ZN-yy-zz rule and the zone
 * notes, so an agent that read the job got another answer than the page. It now says what the page prints too.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-776-show-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};

describe("typical show says what a tie-in V01 prints (KAL-776 item 7)", () => {
  it("names the bought speaker, the tie-in notes and the speaker's own cable tag", async () => {
    await ok("job", "new", "N", "--name", "N", "--systems", "Paging");
    await ok("device", "add", "N", "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--model", "LENSSPKR2");
    await ok("device", "add", "N", "--block", "SPK", "--sheet", "B01", "--at", "8,5", "--model", "LENSSPKR2");
    const code = ((await ok("typical", "list", "N")) as { typical: string; heading: string }[]).find((one) => /Speaker/.test(one.heading))!.typical;
    const show = await ok("typical", "show", "N", code);
    expect(show.parts[0]).toContain("S86T725PG8WBR");
    expect(show.partsAsPrinted[0]).toBe("1. Bogen, 8 in Ceiling Speaker, 25/70 V, S86T725PG8WVR");
    expect(show.notesAsPrinted).toEqual(TIE_IN_NOTES);
    expect(show.cableLabelRuleAsPrinted).toBe("The speaker's tag");
    const printed = JSON.stringify(show.wiringAsPrinted);
    expect(printed).not.toContain("S86T725PG8WBR");
    expect(printed).toContain("From Existing Paging Line (Field Verify)");
  }, 60_000);

  it("adds nothing when the page prints what the Typical holds", async () => {
    await ok("job", "new", "P", "--name", "P", "--systems", "Paging");
    await ok("device", "add", "P", "--block", "AMP", "--sheet", "B01", "--at", "20,10", "--zone", "1 Hall");
    await ok("device", "add", "P", "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--zone", "1 Hall", "--model", "S86T725PG8WBR");
    const code = ((await ok("typical", "list", "P")) as { typical: string; heading: string }[]).find((one) => /Speaker/.test(one.heading))!.typical;
    const show = await ok("typical", "show", "P", code);
    expect(show.partsAsPrinted).toBeUndefined();
    expect(show.cableLabelRuleAsPrinted).toBeUndefined();
  }, 60_000);
});
