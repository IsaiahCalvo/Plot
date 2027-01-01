import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Amity (blind test 04 round 5 gap 2, KAL-805 item 8): the job buys two NQ-A4120 a school ("Amps, Quantity 2 -
 * LENSNQA4120", EDC's PAGING Bethany p3) and they ride in the head end's cabinet, but V02 still drew the head end's
 * own NQ-A4060-G2 and "Space for a Second Amplifier". And the one more LENSUPS1500 (`gear add UPSE`) printed on the
 * Bill of Materials as Network gear, where EDC lists it with the paging head end.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-805-amps-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const headShow = async (job: string) => {
  const list = (await ok("typical", "list", job)) as { typical: string; heading: string }[];
  return ok("typical", "show", job, list.find((one) => /Head End/.test(one.heading))!.typical);
};

describe("the head end draws the amplifiers the job buys (KAL-805 item 8)", () => {
  it("names the AMPs' NQ-A4120-G2 in the amplifier's space and the spare", async () => {
    await ok("job", "new", "A", "--name", "A", "--systems", "Paging");
    await ok("closet", "add", "A", "--floor", "1", "--room", "403");
    await ok("device", "add", "A", "--block", "PA", "--sheet", "B01", "--at", "20,10", "--model", "NQ-SYSCTRL");
    await ok("device", "add", "A", "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--model", "NQ-A4120", "--zone", "1 Hall");
    await ok("device", "add", "A", "--block", "AMP", "--sheet", "B01", "--at", "22,10", "--model", "NQ-A4120", "--zone", "2 Gym");
    await ok("device", "add", "A", "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall");
    const show = await headShow("A");
    expect(show.parts.join("\n")).toContain("NQ-A4060-G2");
    const printed = show.partsAsPrinted.join("\n");
    expect(printed).toContain("Bogen, Nyquist Amplifier, 2 x 240 W at 70 V, NQ-A4120-G2");
    expect(printed).not.toContain("NQ-A4060-G2");
    const wiring = JSON.stringify(show.wiringAsPrinted);
    expect(wiring).toContain("Bogen NQ-A4120-G2");
    expect(wiring).not.toContain("NQ-A4060-G2");
    // The amplifier's own detail names the NQ-A4120-G2 with its own watts, not the NQ-A4060-G2's 2 x 120 W.
    const list = (await ok("typical", "list", "A")) as { typical: string; heading: string }[];
    const amp = await ok("typical", "show", "A", list.find((one) => /Amplifier/.test(one.heading) && !/Head End/.test(one.heading))!.typical);
    expect(amp.partsAsPrinted[0]).toBe("1. Bogen, Nyquist Amplifier, 2 x 240 W at 70 V, 120 VAC, NQ-A4120-G2");
    // The speaker detail's far amplifier is the AMP that feeds its zone.
    const speaker = await ok("typical", "show", "A", list.find((one) => /Speaker/.test(one.heading))!.typical);
    const far = JSON.stringify(speaker.wiringAsPrinted);
    expect(far).toContain("Bogen NQ-A4120-G2");
    expect(far).not.toContain("NQ-A4060-G2");
  }, 90_000);

  it("keeps its own amplifier when no AMP replaces it", async () => {
    await ok("job", "new", "B", "--name", "B", "--systems", "Paging");
    await ok("closet", "add", "B", "--floor", "1", "--room", "403");
    await ok("device", "add", "B", "--block", "PA", "--sheet", "B01", "--at", "20,10", "--zone", "1 Hall");
    await ok("device", "add", "B", "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall");
    const show = await headShow("B");
    expect(JSON.stringify(show.partsAsPrinted ?? show.parts)).toContain("NQ-A4060-G2");
  }, 90_000);

  it("lists the one more LENSUPS1500 as Paging", async () => {
    const closet = ((await ok("closet", "list", "A")) as { closets: { closet: string }[] }).closets[0]!.closet;
    await ok("gear", "add", "A", closet, "UPSE");
    const bom = (await ok("schedule", "show", "A", "bom")) as { groups: { heading: string; rows: { cells: Record<string, string> }[] }[] };
    const head = bom.groups.find((group) => group.heading === "Head End")!;
    const ups = head.rows.find((row) => row.cells["Part Number"] === "LENSUPS1500")!;
    expect(ups.cells.System).toBe("Paging");
  }, 90_000);
});
