import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { wiringUnderRule } from "../src/document/cable-rule-labels.ts";
import { labelChanges, nameLinesOf, relabelWords } from "../src/document/part-label-words.ts";

/**
 * Blind test set 9 round 1 (KAL-612 fixes 146), Typical edit bugs from
 * /mnt/project-files/blind-test-9/{01-fox-lane-ms-paging-intercom,02-baxter-es-intercom-access-intrusion,03-begich-ms-intrusion-replacement}/plot-result/gaps.md.
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f146-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => {
  const reply = (await runCommand(root, argv)) as any;
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
const tags = async (job: string): Promise<Record<string, string>> => {
  const shown = await ok("schedule", "show", job, "cable");
  const out: Record<string, string> = {};
  for (const group of shown.groups) for (const row of group.rows) out[row.cells.From] = row.cells["Cable Tag"];
  return out;
};

describe("item 1: swap-part carries the new part (jobs 01, 02, 03)", () => {
  it("a glass break from M6 over I29's motion sensor lands its lines on its own terminals, so check passes (job 03 bug 2)", async () => {
    await ok("job", "new", "GB", "--name", "GB", "--systems", "Intrusion Detection");
    await ok("typical", "new", "GB", "--kind", "alarm", "--from-library", "I29");
    // The copy takes the next code past every library I code, so read it from the reply (fix 159, owner OK 2026-12-02).
    const c1 = String((await ok("typical", "new", "GB", "--kind", "alarm", "--from-library", "I29", "--again")).changes.added[0]).replace("Typical ", "");
    const reply = await ok("typical", "swap-part", "GB", c1, "MS", "--from", "M6:GB");
    expect((await ok("check", "GB", c1)).pass).toBe(true);
    const spec = await ok("spec", "from", "GB", c1);
    expect(spec.avLines[0].drops[0].lands).toEqual(["V+", "V-", "C", "NC"]);
    // The heading and the operation words name the glass break and its maker; the B208 point stays Bosch.
    expect(spec.subtitle).toBe("Wired Glass Break Detector on a Bosch Point (Honeywell FG-1625)");
    expect(spec.operation.heading).toBe("Glass Break Detector");
    // The notes were written for the motion sensor: the reply says so, and names where to change them.
    expect(reply.leftover).toMatch(/^The operation words and notes 1, 2, 3, 4 may still describe the old Bosch ISC-PDL1-W18G\./);
    expect(reply.leftover).toContain(`plot typical edit GB ${c1}`);
    expect(reply.unlanded).toBeUndefined();
  }, 60_000);

  it("--as keeps the drawn label and says so; --part-name names the new kind of part (job 02 bug 6)", async () => {
    // The copy takes the next code past every library I code, so read it from the reply (fix 159, owner OK 2026-12-02).
    const c2 = String((await ok("typical", "new", "GB", "--kind", "alarm", "--from-library", "I29", "--again")).changes.added[0]).replace("Typical ", "");
    const kept = await ok("typical", "swap-part", "GB", c2, "1", "--as", "Bosch DS1101i");
    expect(kept.kept).toBe('The drawing still calls it Motion Sensor. If the Bosch DS1101i is another kind of part, add --part-name "<what it is>".');
    const c3 = String((await ok("typical", "new", "GB", "--kind", "alarm", "--from-library", "I29", "--again")).changes.added[0]).replace("Typical ", "");
    const named = await ok("typical", "swap-part", "GB", c3, "1", "--as", "Bosch DS1101i", "--part-name", "Glass Break Detector");
    expect(named.kept).toBeUndefined();
    expect(named.label).toBe("Use Glass Break Detector for Motion Sensor, then 1 more edit");
    const shown = await ok("typical", "show", "GB", c3);
    expect(shown.parts[0]).toBe("1. Bosch, Glass Break Detector, DS1101i");
    expect(shown.heading).toBe(`Intrusion Type ${c3} Detail: Wired Glass Break Detector on a Bosch Point (Bosch DS1101i)`);
    const spec = await ok("spec", "from", "GB", c3);
    const part = spec.parts.find((one: any) => one.id === "MS");
    expect(part.label).toBe("Glass Break Detector");
    expect(part.nameLines).toEqual(["Glass Break Detector", "(Bosch DS1101i)"]);
    expect(named.leftover).toMatch(/notes 1, 2, 3, 4/);
  }, 60_000);

  it("D2 swapped to A49's 2N station and a DoorKing operator drops Verkada and keeps the operator by others (job 01 bug 5)", async () => {
    await ok("job", "new", "GT", "--name", "GT");
    await ok("block", "add", "GT", "--name", "Gate", "--figure", "cardReader", "--category", "Doors", "--prefix", "GT", "--typical", "D2");
    await ok("typical", "swap-part", "GT", "D2", "IC", "--from", "A49:IC");
    await ok("typical", "swap-part", "GT", "D2", "OP", "--as", "DoorKing 1601", "--part-name", "Barrier Gate Operator");
    const shown = await ok("typical", "show", "GT", "D2");
    expect(shown.heading).toBe("Door Type D2 Layout and Wiring: 2N Vehicle Gate, Video Door Station with Card Reader on a Pedestal, Barrier Gate Operator");
    expect(shown.parts).toEqual(["1. 2N, IP Video Intercom Door Station, 1 Module, Surface Frame, IP Verso", "2. DoorKing, Barrier Gate Operator, 1601 (by others)"]);
    expect(shown.notes.join(" ")).not.toMatch(/TD53|Verkada/);
    expect(shown.notes.join(" ")).toContain("Door Station: 2N IP Verso on PoE");
    expect((await ok("check", "GT", "D2")).pass).toBe(true);
  }, 60_000);

  it("--as \"2N IP Verso\" reads 2N as the maker, so the row and heading leave Verkada (job 01 steps 146 to 150)", async () => {
    await ok("job", "new", "TN", "--name", "TN");
    await ok("block", "add", "TN", "--name", "Gate", "--figure", "cardReader", "--category", "Doors", "--prefix", "GT", "--typical", "D2");
    await ok("typical", "edit", "TN", "D2", "--subtitle", "Vehicle Barrier Gate, Verkada TD53 Video Intercom on a Pedestal");
    const reply = await ok("typical", "swap-part", "TN", "D2", "IC", "--as", "2N IP Verso");
    expect(reply.kept).toBeUndefined();
    const shown = await ok("typical", "show", "TN", "D2");
    expect(shown.parts[0]).toBe("1. 2N, Video Intercom with Built-in Card Reader, on a gooseneck pedestal (by others), IP Verso");
    expect(shown.heading).toContain("Vehicle Barrier Gate, 2N IP Verso Video Intercom on a Pedestal");
  }, 60_000);

  it("a renamed terminal moves on the paging line too", async () => {
    await ok("job", "new", "RN", "--name", "RN", "--systems", "Intrusion Detection");
    await ok("typical", "new", "RN", "--kind", "alarm", "--from-library", "I29");
    await ok("typical", "terminal", "RN", "I29", "--edit", JSON.stringify({ op: "renameTerminal", part: "MS", terminal: "+", label: "PWR+" }));
    expect((await ok("spec", "from", "RN", "I29")).avLines[0].drops[0].lands[0]).toBe("PWR+");
    expect((await ok("check", "RN", "I29")).pass).toBe(true);
  }, 60_000);
});

describe("items 2 and 3: cable tags (jobs 01, 02, 03)", () => {
  it("--cable-rule renames the wiring's label, so the tags follow the rule (job 02 bug 2, job 03 bug 3)", async () => {
    await ok("job", "new", "CR", "--name", "CR", "--systems", "Intrusion Detection");
    await ok("job", "alarm", "CR", "bosch");
    await ok("sheet", "add", "CR", "--section", "B", "--floor", "1");
    await ok("closet", "add", "CR", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "CR", "--block", "BP", "--sheet", "B01", "--at", "2,2");
    await ok("device", "add", "CR", "--block", "MS", "--sheet", "B01", "--at", "5,5");
    // The copy takes the next code past every library I code, so read it from the reply (fix 159, owner OK 2026-12-02).
    const c4 = String((await ok("typical", "new", "CR", "--kind", "alarm", "--from-library", "I29", "--again", "--cable-rule", "GB-xx-yy")).changes.added[0]).replace("Typical ", "");
    await ok("block", "add", "CR", "--name", "GB", "--figure", "alarmMotion", "--prefix", "GB", "--category", "Intrusion", "--typical", c4);
    await ok("device", "add", "CR", "--block", "GB", "--sheet", "B01", "--at", "5,6");
    expect((await ok("spec", "from", "CR", c4)).cables[0].label).toBe("GB-xx-yy");
    expect(await tags("CR")).toMatchObject({ "MS-1-01": "MS-01-01", "GB-1-01": "GB-01-01" });
    await ok("typical", "edit", "CR", c4, "--cable-rule", "DT-xx-yy");
    expect((await tags("CR"))["GB-1-01"]).toBe("DT-01-01");
  }, 90_000);

  it("one Typical on two Blocks: each Block's cables take its own letters (job 03 bug 4)", async () => {
    await ok("block", "add", "CR", "--name", "PIR", "--figure", "alarmMotion", "--prefix", "PIR", "--category", "Intrusion", "--typical", "I29");
    await ok("device", "add", "CR", "--block", "PIR", "--sheet", "B01", "--at", "6,6");
    expect(await tags("CR")).toMatchObject({ "MS-1-01": "MS-01-01", "PIR-1-01": "PIR-01-01" });
    const check = JSON.stringify(await ok("job", "check", "CR"));
    expect(check).not.toMatch(/share tag/);
  }, 90_000);
});

describe("helpers", () => {
  it("renames a label only when it names another thing", () => {
    expect(labelChanges("Camera", "Dome Camera")).toBe(false);
    expect(relabelWords("Wired Motion Sensor on a Bosch Point", "Motion Sensor", "Glass Break Detector")).toBe("Wired Glass Break Detector on a Bosch Point");
    expect(relabelWords("Motion Sensors", "Motion Sensor", "Glass Break Detector")).toBe("Motion Sensors");
    expect(nameLinesOf("Barrier Gate Operator")).toEqual(["Barrier Gate", "Operator"]);
  });

  it("moves only the labels under the old rule's head", () => {
    const wiring = { cables: [{ id: "a", code: "L1", label: "CR-D-xx-yy", home: "Panel", conductors: [] }, { id: "b", code: "D1", label: "DC-D-xx-yy", home: "Panel", conductors: [] }] } as any;
    expect(wiringUnderRule(wiring, "CR-D-xx-yy", "RDR-D-xx-yy").cables.map((cable: any) => cable.label)).toEqual(["RDR-D-xx-yy", "DC-D-xx-yy"]);
    expect(wiringUnderRule(wiring, "CR-D-xx-yy", "CR-D-yy-zz")).toBe(wiring);
  });
});
