import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { drawnPartClashes } from "../src/document/drawn-part-checks.ts";
import { headingMaker, notesAfterTypedSwap, typedDescription } from "../src/agent/typed-swap-words.ts";

/**
 * Blind test set 8 round 1 (KAL-612 fixes 132), bugs from
 * /mnt/project-files/blind-test-8/{02-washington-irving-security,03-harrison-rec-center-security,04-dep-waterfowl-building-security}/plot-result/gaps.md.
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f132-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => {
  const reply = (await runCommand(root, argv)) as any;
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};

describe("swap-part --as names only the typed product (jobs 02, 03, 04)", () => {
  it("drops the old model from the words: Q23 to a Pelco (job 04 bug 2)", async () => {
    await ok("job", "new", "SW", "--name", "SW");
    await ok("typical", "new", "SW", "--from-library", "Q23");
    await ok("typical", "swap-part", "SW", "Q23", "1", "--as", "Pelco IMM12027-1EP");
    const shown = await ok("typical", "show", "SW", "Q23");
    expect(shown.parts[0]).toBe("1. Pelco, Multi-Sensor Fixed Dome Network Camera, IMM12027-1EP");
  }, 60_000);

  it("drops the old station's model and mount from the row, heading and notes: A41 to an IX-DVF (job 03 bug 2)", async () => {
    await ok("typical", "new", "SW", "--from-library", "A41");
    await ok("typical", "swap-part", "SW", "A41", "5", "--as", "Aiphone IX-DVF");
    const shown = await ok("typical", "show", "SW", "A41");
    expect(shown.parts[4]).toBe("5. Aiphone, IX Series Video Door Station, IX-DVF");
    expect(shown.heading).toContain("Aiphone IX-DVF Door Station");
    expect(JSON.stringify(shown.notes)).not.toMatch(/IX-DV\b(?!F)/);
    expect(shown.notes).toContain("Keep the call button within ADA reach.");
    // The maker is the same, so its own tool stays.
    expect(shown.notes.some((note: string) => note.includes("Aiphone IX Support Tool"))).toBe(true);
  }, 60_000);

  it("names the new maker in the heading and drops the old maker's notes: K2 to a Grandstream (job 02 bug B3)", async () => {
    await ok("typical", "new", "SW", "--from-library", "K2");
    await ok("typical", "swap-part", "SW", "K2", "1", "--as", "Grandstream GSC3570");
    const shown = await ok("typical", "show", "SW", "K2");
    expect(shown.heading).toContain("Grandstream GSC3570 Master Station");
    expect(shown.heading).not.toContain("2N");
    expect(shown.parts[0]).toBe("1. Grandstream, Video Master Station, 7 in Touchscreen, Desk Stand, GSC3570");
    expect(JSON.stringify(shown.notes)).not.toContain("2N");
    expect(shown.notes).toContain("The station runs on PoE (802.3af).");
  }, 60_000);

  it("keeps the reader's voltage words, so Issue does not ask for a voltage (job 04 bug 2)", async () => {
    await ok("job", "new", "SV", "--name", "SV");
    await ok("typical", "new", "SV", "--from-library", "A1");
    await ok("device", "add", "SV", "--block", "CR", "--sheet", "B01", "--at", "8,8", "--typical", "A1");
    await ok("typical", "swap-part", "SV", "A1", "2", "--as", "HID RPK40");
    const shown = await ok("typical", "show", "SV", "A1");
    expect(shown.parts[1]).toBe("2. HID, Card Reader, +24 VDC, RPK40");
    expect(JSON.stringify(await ok("job", "check", "SV"))).not.toContain("No voltage");
    expect(drawnPartClashes(openJob(root, "SV").document as never)).toEqual([]);
  }, 60_000);

  it("keeps words that name no old product", () => {
    const old = { maker: "Hanwha", model: "PNM-9080VQ" };
    expect(typedDescription("PNM-9080VQ, Multi-Sensor Camera, flush mount", old, "Hanwha PNM-9080VQ", "Pelco", "Pelco X1")).toBe("Multi-Sensor Camera");
    expect(typedDescription("Door Contact, 1 in", { maker: "GRI", model: "4460A" }, "GRI 4460A", "GRI", "GRI 4532-A")).toBe("Door Contact, 1 in");
    expect(headingMaker("2N Indoor Touch Master", { maker: "2N", model: "Indoor Touch" }, "Grandstream", "Indoor Touch")).toBe("Grandstream Indoor Touch Master");
    expect(notesAfterTypedSwap(["1. Mount it at 48 in."], old, "Pelco", [])).toBeNull();
    expect(notesAfterTypedSwap(["Hanwha PNM-9080VQ guide, page 14. Aim it down."], old, "Pelco", [])).toEqual(["Aim it down."]);
    // Another row is still Hanwha: its maker's words stay.
    expect(notesAfterTypedSwap(["Use Hanwha Wisenet WAVE."], old, "Pelco", ["Hanwha"])).toBeNull();
  });
});

describe("a Ground Floor cable tag prints G (job 02 bug B1)", () => {
  it("prints each floor as its Device tag does", async () => {
    const { cableTag } = await import("../src/document/set-schedules/table.ts");
    expect(cableTag("CR-D-xx-yy", { buildingFloor: -0.25, sequence: 5 })).toBe("CR-D-G-05");
    expect(cableTag("CR-D-xx-yy", { buildingFloor: -0.5, sequence: 5 })).toBe("CR-D-LL-05");
    expect(cableTag("CR-D-xx-yy", { buildingFloor: 1.5, sequence: 5 })).toBe("CR-D-M1-05");
    expect(cableTag("CR-D-xx-yy", { buildingFloor: -1, sequence: 5 })).toBe("CR-D-P1-05");
    expect(cableTag("CR-D-xx-yy", { buildingFloor: 2, sequence: 5 })).toBe("CR-D-02-05");
    expect(cableTag("C-yy", { buildingFloor: -0.25, sequence: 7 })).toBe("C-07");
  });

  it("prints CR-D-G-01 in the Cable Schedule for a reader door on floor G", async () => {
    await ok("job", "new", "GF", "--name", "GF");
    await ok("sheet", "add", "GF", "--section", "B", "--floor", "G");
    await ok("device", "add", "GF", "--block", "CR", "--sheet", "B02", "--at", "8,8");
    const schedule = JSON.stringify(await ok("schedule", "show", "GF", "cable"));
    expect(schedule).toContain("CR-D-G-01");
    expect(schedule).not.toContain("P0.25");
  }, 60_000);
});

describe("the riser names P2 and P1 apart (job 02 bug B2)", () => {
  it("reads Sub-Basement, and never gives two floors of one building one name", async () => {
    const { planFloorNames } = await import("../src/document/riser/riser-words.ts");
    const named = planFloorNames([
      { name: "Sub-Basement Plan - Area B", buildingFloor: -2 },
      { name: "Basement Plan - Area A", buildingFloor: -1 },
    ]);
    expect(named["|-2"]).toBe("Sub-Basement");
    expect(named["|-1"]).toBe("Basement");
    const same = planFloorNames([
      { name: "Basement Plan", buildingFloor: -2 },
      { name: "Basement Plan", buildingFloor: -1 },
      { name: "Basement Plan", buildingFloor: -1, building: "Annex" },
    ]);
    expect(same["|-2"]).toBeUndefined();
    expect(same["|-1"]).toBeUndefined();
    expect(same["annex|-1"]).toBe("Basement");
  });
});

describe("a Lenel job's Cable Schedule names the LNL-1100 (job 04 bug 3)", () => {
  it("prints the board the contact lands on, as H01 and the E1 detail do", async () => {
    await ok("job", "new", "LN", "--name", "LN");
    await ok("closet", "add", "LN", "--floor", "1", "--room", "111");
    await ok("device", "add", "LN", "--block", "ACP", "--sheet", "B01", "--at", "20,10");
    await ok("panel", "set", "LN", "ACP-1-01", "--model", "LNL-X3300");
    await ok("device", "add", "LN", "--block", "DC", "--sheet", "B01", "--at", "8,8", "--typical", "E1");
    const schedule = JSON.stringify(await ok("schedule", "show", "LN", "cable"));
    expect(schedule).toContain("Input Monitor Module (LNL-1100-S3)");
    expect(schedule).not.toContain("MR16IN");
  }, 60_000);
});

describe("the riser labels the panel's run with its own cable (job 04 bug 4)", () => {
  it("gives ACP-1-01 its A1, not the cameras' A7", async () => {
    const { buildRiserModel } = await import("../src/document/riser/riser-model.ts");
    await ok("job", "new", "RA", "--name", "RA");
    await ok("closet", "add", "RA", "--floor", "1", "--room", "111");
    await ok("device", "add", "RA", "--block", "ACP", "--sheet", "B01", "--at", "20,10");
    for (const at of ["4,4", "6,4", "8,4", "10,4"]) await ok("device", "add", "RA", "--block", "C", "--sheet", "B01", "--at", at, "--cable", "A7");
    const cable = JSON.stringify(await ok("schedule", "show", "RA", "cable"));
    expect(cable).toMatch(/"Cable Tag":"ACP-1-01","Cable":"A1"/);
    const model = buildRiserModel(openJob(root, "RA").document as never);
    const head = model.closets.flatMap((closet) => closet.headEnd).find((one) => one.name === "ACP-1-01")!;
    expect(head.codes || head.patchCode).toBe("A1");
  }, 60_000);
});

describe("the guide and a new job agree on the paper (job 03 bug 4)", () => {
  it("a new job prints on 11x17, and the agent docs say so", async () => {
    const { readFileSync } = await import("node:fs");
    const { createProject } = await import("../src/document/index.ts");
    expect(createProject({ name: "P" }).printPaper).toBe("ansiB");
    const guide = readFileSync(path.join(import.meta.dirname, "../docs/agents/plot-for-agents.md"), "utf8");
    const skill = readFileSync(path.join(import.meta.dirname, "../.claude/skills/plot/SKILL.md"), "utf8");
    for (const text of [guide, skill]) {
      expect(text).not.toMatch(/Arch D unless/i);
      expect(text).toMatch(/11x17, the layout size, for a new Project/);
    }
  });
});

describe("the parts list prints a cable's use once (job 03 bug 5)", () => {
  it("drops the use when the words already open with it", async () => {
    const { cableWords } = await import("../src/document/cable-words.ts");
    expect(cableWords({ application: "Fiber Optic Backbone", description: "Fiber Optic Backbone, 12 Strand, OM3 Multimode" })).toBe("Fiber Optic Backbone, 12 Strand, OM3 Multimode");
    expect(cableWords({ application: "Fiber Optic Backbone", description: "6 Strand, OM3 Multimode, Armored" })).toBe("Fiber Optic Backbone, 6 Strand, OM3 Multimode, Armored");
    expect(cableWords({ application: "Ethernet, Data (CAT 6)", description: "23AWG – 4P" }, " ")).toBe("Ethernet, Data (CAT 6) 23AWG – 4P");
    expect(cableWords({ application: "Low Voltage Power", description: "18AWG – 2C" })).toBe("Low Voltage Power, 18AWG – 2C");
  });

  it("prints the edited N1 once on the parts list", async () => {
    await ok("job", "new", "FB", "--name", "FB");
    await ok("cable", "edit", "FB", "N1", "--description", "Fiber Optic Backbone, 12 Strand, OM3 Multimode, Plenum");
    await ok("closet", "add", "FB", "--floor", "1", "--room", "101", "--name", "IDF-1");
    await ok("closet", "add", "FB", "--floor", "1", "--room", "201", "--name", "IDF-2");
    await ok("riser", "backbone", "edit", "FB", "--from", "IDF-2", "--to", "IDF-1", "--cables", "N1");
    const bom = JSON.stringify(await ok("schedule", "show", "FB", "bom"));
    expect(bom).toContain("Fiber Optic Backbone, 12 Strand, OM3 Multimode, Plenum");
    expect(bom).not.toContain("Fiber Optic Backbone, Fiber Optic Backbone");
  }, 60_000);
});
