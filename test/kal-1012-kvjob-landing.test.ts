import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { BUILTIN_A47 } from "../src/document/typicals-builtin-plain.ts";
import { BUILTIN_A7 } from "../src/document/typicals-builtin-verkada.ts";
import { partWords, typicalChecklist, typicalName } from "../src/document/typical-checklist.ts";
import type { Typical, TypicalPart } from "../src/document/typicals.ts";

const part = (description: string, more: Partial<TypicalPart> = {}): TypicalPart => ({ key: 1, description, maker: "", partNumber: "", byOthers: false, ...more });
const typical = (more: Partial<Typical>): Typical => ({ ...BUILTIN_A7, ...more }) as Typical;

describe("the checklist a Typical gives Survey (KAL-1012)", () => {
  it("asks a door type about its own parts, in working order, once each", () => {
    expect(typicalName(BUILTIN_A7)).toBe("Verkada Door, Electrified Mortise Lock with REX Switch");
    expect(typicalChecklist(BUILTIN_A7)).toEqual([
      "Is the cable pulled and labeled?",
      "Is the door contact installed?",
      "Is the card reader installed?",
      "Did others install the electrified mortise lock with REX switch?",
      "Did others install the electrified power transfer hinge?",
      "Did others install the junction box?",
      "Is the cable landed on its port?",
      "Does a good card unlock the door?",
      "Does the system show the door open and closed?",
      "Can you walk out with no alarm?",
    ]);
  });

  it("never asks about a lock or a REX the door type lacks", () => {
    const steps = typicalChecklist(BUILTIN_A47);
    expect(steps).toContain("Does the reader read a card?");
    expect(steps.join("\n")).not.toMatch(/unlock|walk out/);
  });

  it("leaves out rows not used or built into the lock, and says when there are several or they stay", () => {
    const steps = typicalChecklist(typical({ parts: [part("Door Contact", { qty: 0 }), part("Position Sensor", { partOfLock: true }), part("Card Reader", { qty: 2 }), part("Maglock", { existing: true })] }));
    expect(steps).toEqual(expect.arrayContaining(["Is the card reader installed? (2 of them)", "Does the existing maglock still work?"]));
    expect(steps.join("\n")).not.toMatch(/contact|sensor|open and closed/i);
  });

  it("asks about no cable when the Typical has none", () => {
    expect(typicalChecklist(typical({ kind: "camera", defaultCable: { kind: "none" }, parts: [part("PTZ Camera")] }))).toEqual(["Is the PTZ camera installed?", "Is the camera online?", "Is the camera aimed and in focus?"]);
  });

  it("keeps names and letters as they are", () => {
    expect(partWords("REX Motion Sensor")).toBe("REX motion sensor");
    expect(partWords("2N IP Verso Door Station")).toBe("2N IP verso door station");
    expect(partWords("Nyquist Matrix Mixer")).toBe("Nyquist matrix mixer");
  });

  it("asks about the way out when the exit sensor's name has hyphens", () => {
    expect(typicalChecklist(typical({ parts: [part("Request-to-Exit Motion Sensor")] }))).toContain("Can you walk out with no alarm?");
  });
});

const root = mkdtempSync(path.join(tmpdir(), "plot-landing-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };

describe("the job file says where each device lands (KAL-1012)", () => {
  it("names the closet, the panel or switch and the port, and lists each Typical once with its checklist", async () => {
    await ok("job", "new", "L", "--name", "Landing School");
    await ok("closet", "add", "L", "--floor", "1", "--name", "MDF", "--room", "101");
    await ok("device", "add", "L", "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "8,5", "--at", "9,5", "--typical", "A7");
    await ok("closet", "land-all", "L");
    await ok("panel", "place", "L");
    const { kvjob } = await ok("job", "export-kvjob", "L");
    const pkg = JSON.parse(strFromU8(unzipSync(readFileSync(path.join(root, kvjob)))["package.json"]!));
    const camera = pkg.items.find((item: any) => item.tag === "C-1-01");
    expect(camera).toMatchObject({ landing: { closet: "MDF (101)", panel: "SW-MDF", port: "Port 1" }, typicalCode: "N2" });
    const doors = pkg.items.filter((item: any) => item.typicalCode === "A7");
    expect(doors).toHaveLength(2);
    for (const door of doors) expect(door.landing).toMatchObject({ closet: "MDF (101)", panel: "ACP-1-01", port: expect.stringMatching(/Door \d/) });
    expect(new Set(doors.map((door: any) => door.landing.port)).size).toBe(2);
    expect(pkg.typicals.map((one: any) => one.code).sort()).toEqual(["A7", "N2"]);
    expect(pkg.typicals.find((one: any) => one.code === "A7")).toMatchObject({ door: true, name: "Verkada Door, Electrified Mortise Lock with REX Switch", checklist: expect.arrayContaining(["Does a good card unlock the door?"]) });
  }, 120_000);
});
