import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { areaLayout } from "../src/document/systems/paging-amp-sizing.ts";

/**
 * Blind test set 2 round 2, job 05 (Eastern Regional HS, fixes 34 under KAL-612): blank ports on the owner's switch pass
 * Issue, an amplifier closet's own UPS is drawn and `gear add UPSE` adds one more, the owner's switch with no model has
 * no made-up PoE budget, no 10U cabinet in the owner's rack, LENSSPKR8 on a MB8TSLVR Typical reads Bogen, the armadillo
 * buys A6TWHT, and `closet amps --per-area` gives EDC's area layout.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-34-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
const ok = async (...argv: string[]) => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const bom = async (job: string) => {
  const table = await ok("schedule", "show", job, "bom");
  return (table.groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
};
const qtyOf = async (job: string, part: string) => (await bom(job)).filter((cells) => cells["Part Number"] === part).reduce((n, cells) => n + Number(cells["Qty"]), 0);
const portFindings = async (job: string): Promise<string[]> => JSON.stringify(await ok("job", "check", job)).match(/(No such port|Not landed)[^"]*/g) ?? [];
const checkTexts = async (job: string): Promise<string[]> => JSON.stringify(await ok("check", job)).match(/"text":"[^"]*"/g) ?? [];

async function ownersCloset(job: string) {
  await ok("job", "new", job, "--name", job, "--systems", "Paging");
  await ok("closet", "add", job, "--floor", "1", "--room", "101");
  await ok("closet", "wall", job, "MDF", "--wall", "existing", "--network", "others", "--rack", "existing");
  await ok("device", "add", job, "--block", "IPS", "--sheet", "B01", "--at", "5,5", "--at", "7,5", "--zone", "1 Halls");
  await ok("device", "add", job, "--block", "PA", "--sheet", "B01", "--at", "3,3", "--location", "MDF");
  await ok("closet", "land-all", job);
}

describe("blank ports on the owner's switch (round 2 bug B1)", () => {
  it("passes Issue once the owner's switch has a model", async () => {
    await ownersCloset("T");
    await ok("gear", "set", "T", "MDF", "SW-MDF", "--model", "SW48BT");
    expect(await portFindings("T")).toEqual([]);
  }, 90_000);

  it("leaves a switch set by others to the owner's IT, and numbers one set EDC's", async () => {
    await ok("gear", "add", "T", "MDF", "SW48BT");
    await ok("gear", "set", "T", "MDF", "SW-1", "--by", "others");
    await ok("device", "set", "T", "IPS-1-02", "--switch", "SW-1", "--switchPort", "");
    expect(await portFindings("T")).toEqual([]);
    expect((await run("closet", "land-all", "T")).error).toBe("No closet has data cables waiting for a switch port.");
    await ok("gear", "set", "T", "MDF", "SW-1", "--by", "edc");
    expect(await portFindings("T")).toEqual([expect.stringContaining("reaches SW-1, but no port is chosen")]);
    await ok("closet", "land-all", "T");
    expect(await portFindings("T")).toEqual([]);
  }, 90_000);
});

describe("the owner's switch with no model (round 2 bug B4)", () => {
  it("asks for its PoE budget instead of using a TL-SG1016PE's", async () => {
    await ownersCloset("P");
    const texts = await checkTexts("P");
    expect(texts.join(" ")).not.toContain("TL-SG1016PE");
    expect(texts.find((text) => text.includes("SW-MDF"))).toContain("is the owner's, and Plot does not know its PoE budget");
  }, 90_000);
});

describe("an amplifier closet's UPS (round 2 bug B2)", () => {
  it("draws the closet's own UPS, adds one more with UPSE, and warns against the closet's own", async () => {
    await ok("job", "new", "U", "--name", "U", "--systems", "Paging");
    await ok("closet", "add", "U", "--floor", "1", "--room", "403");
    await ok("closet", "add", "U", "--floor", "1", "--room", "405");
    await ok("closet", "wall", "U", "IDF 1", "--wall", "existing", "--network", "others", "--rack", "existing");
    await ok("device", "add", "U", "--block", "PA", "--sheet", "B01", "--at", "20,10", "--closet", "MDF");
    for (const zone of ["2 Gym", "3 Halls", "4 Cafe"]) await ok("device", "add", "U", "--block", "AMP", "--sheet", "B01", "--at", "22,10", "--zone", zone, "--closet", "IDF 1", "--model", "NQ-A4120-G2");
    const boxes = (await ok("gear", "list", "U", "IDF 1")).closets[0].boxes;
    expect(boxes.filter((box: any) => box.model === "LENSUPS1500").length).toBe(1);
    expect(await qtyOf("U", "LENSUPS1500")).toBe(2);
    expect((await checkTexts("U")).find((text) => text.includes("draw 18 A"))).toContain("IDF 1's own 1500 VA UPS carries about 10 A");
    await ok("gear", "add", "U", "IDF 1", "UPSE");
    expect(await qtyOf("U", "LENSUPS1500")).toBe(3);
    expect((await checkTexts("U")).some((text) => text.includes("draw 18 A"))).toBe(false);
  }, 120_000);

  it("lists the amplifiers in the owner's rack, not in a 10U cabinet", async () => {
    const boxes = (await ok("gear", "list", "U", "IDF 1")).closets[0].boxes;
    const amps = boxes.filter((box: any) => /^AMP-/.test(box.tag));
    expect(amps.length).toBe(3);
    for (const amp of amps) expect(amp.description).toMatch(/in the owner's existing rack$/);
  }, 60_000);
});

describe("speaker parts EDC buys (round 2 gaps 11 and 12)", () => {
  it("reads LENSSPKR8 on the wall baffle Typical as Bogen MB8TSLVR, and buys the armadillo in white", async () => {
    await ok("job", "new", "S", "--name", "S", "--systems", "Paging");
    await ok("typical", "new", "S", "--from-library", "V25");
    await ok("device", "add", "S", "--block", "SPK", "--sheet", "B01", "--at", "7,5", "--typical", "V25", "--zone", "1 Out");
    const shown = await ok("typical", "show", "S", "V25");
    expect(JSON.stringify(shown.parts)).toContain("A6TWHT");
    expect(await qtyOf("S", "A6TWHT")).toBe(1);
    await ok("typical", "new", "S", "--from-library", "V22");
    await ok("device", "add", "S", "--block", "SPK", "--sheet", "B01", "--at", "9,5", "--typical", "V22", "--zone", "1 Out", "--model", "LENSSPKR8");
    const row = (await bom("S")).find((cells) => (cells["Description"] ?? "").includes("EDC LENSSPKR8"))!;
    expect([row["Manufacturer"], row["Part Number"]]).toEqual(["Bogen", "MB8TSLVR"]);
  }, 90_000);
});

describe("closet amps --per-area (EDC's area layout)", () => {
  it("raises each closet's first amplifier to an NQ-A4120-G2 and leaves a closet that has one", () => {
    const small = [{ model: "NQ-A4060-G2", zones: ["1 Hall"], load: "60 of 192 W (80% of 240 W)" }];
    expect(areaLayout(small)).toEqual([{ model: "NQ-A4120-G2", zones: ["1 Hall"], load: "60 of 384 W (80% of 480 W)" }]);
    const mixed = [{ model: "NQ-A4120-G2", zones: ["1"], load: "300 of 384 W (80% of 480 W)" }, small[0]!];
    expect(areaLayout(mixed)).toEqual(mixed);
  });

  it("gives the area layout's commands, and keeps Bogen's rule without the flag", async () => {
    await ok("job", "new", "A", "--name", "A", "--systems", "Paging");
    await ok("closet", "add", "A", "--floor", "1", "--room", "403");
    await ok("device", "add", "A", "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall");
    await ok("device", "add", "A", "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall");
    expect((await ok("closet", "amps", "A")).closets[0].suggested.map((amp: any) => amp.model)).toEqual(["NQ-A4060-G2"]);
    const area = await ok("closet", "amps", "A", "--per-area");
    expect(area.rule).toContain("EDC's area layout");
    expect(area.closets[0].commands[0]).toMatch(/--model NQ-A4120-G2 --zone "1 Hall"$/);
  }, 90_000);
});
