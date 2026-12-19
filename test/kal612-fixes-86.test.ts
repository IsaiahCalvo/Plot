import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { withDeviceRun } from "../src/document/camera-run-detail.ts";
import { wallTwinCode } from "../src/document/camera-wall-twin.ts";
import { withEdcSwitchHome } from "../src/document/switch-home-detail.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { mountHeightWords } from "../src/document/set-schedules/camera.ts";
import { cameraMountIn } from "../src/document/systems/clock-heights.ts";
import type { Typical } from "../src/document/typicals.ts";

/**
 * KAL-612 fixes 86: blind test 5 round 8, job 01, Red Bank Marine Park cameras, and set 1's Bellmawr cameras. Camera
 * details draw the cable code and outdoor run their cameras really take (item 1); a bare Mount Height is feet, and an
 * outside wall camera starts at 10 ft (item 2); a surge protector in the enclosure says so (item 3); a multisensor at
 * "Exterior" on a building's own plan takes the outdoor wall mount (item 5).
 */

describe("a typed Mount Height (item 2)", () => {
  it("reads a bare number of 60 or less as feet, and prints it so", () => {
    expect(cameraMountIn("12")).toBe(144);
    expect(cameraMountIn("10 ft")).toBe(120);
    expect(cameraMountIn("96")).toBe(96);
    expect(mountHeightWords("12")).toBe("12 ft");
    expect(mountHeightWords("12'-0\"")).toBe("12'-0\"");
    expect(mountHeightWords("Field verify")).toBe("Field verify");
  });
});

describe("a multisensor at a bare outside word (item 5)", () => {
  const ch53 = { id: "block-vk-ch53", defaultTypicalId: "lib-camera-vk-r1" };
  it("takes the wall mount on a building's own plan, unless it says pole or pendant", () => {
    expect(wallTwinCode([], ch53, "Exterior", false, true)).toBe("R9");
    expect(wallTwinCode([], ch53, "Exterior corner", false, true)).toBe("R13");
    expect(wallTwinCode([], ch53, "Exterior pendant", false, true)).toBeNull();
    expect(wallTwinCode([], ch53, "Exterior pole", false, true)).toBeNull();
    // Off a building's plan (a site plan) a bare outside word still says nothing of a wall.
    expect(wallTwinCode([], ch53, "Exterior", false, false)).toBeNull();
  });
});

const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-86-"));
beforeAll(() => void setNightlyForRun(true));
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const byLibrary = (job: string, id: string): Typical => openJob(root, job).document.typicals.find((one) => one.library?.id === id)!;

describe("cameras homed to an outdoor enclosure (items 1 to 3)", () => {
  beforeAll(async () => {
    await ok("job", "new", "RB", "--name", "RB", "--systems", "Video Surveillance");
    await ok("closet", "add", "RB", "--floor", "1", "--name", "Camera Enclosure", "--kind", "outdoor");
    await ok("device", "add", "RB", "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "10,10", "--location", "Exterior wall, east side", "--closet", "Camera Enclosure");
    await ok("device", "add", "RB", "--block", "Verkada CD63-E", "--sheet", "B01", "--at", "14,10", "--location", "Lot", "--typical", "library:N12", "--closet", "Camera Enclosure");
    await ok("device", "set", "RB", "C-1-01", "C-1-02", "--cable", "A8");
  }, 120_000);

  it("starts the outside wall camera at 10 ft, and prints a typed 12 as 12 ft", async () => {
    const mount = async () => rowsOf(await ok("schedule", "show", "RB", "camera")).find((one) => one["Block Name"] === "C-1-01")!["Mount Height"];
    expect(await mount()).toBe("10 ft");
    await ok("device", "set", "RB", "C-1-01", "--mountHeight", "12");
    expect(await mount()).toBe("12 ft");
  }, 60_000);

  it("draws the corner detail's run as the camera takes it: its cable code, no soffit, its surge protector", () => {
    const doc = openJob(root, "RB").document;
    const r14 = byLibrary("RB", "lib-camera-vk-r14");
    const printed = withDeviceRun(doc as never, r14);
    expect(printed.wiring!.sceneWords).toMatchObject({ A1: "A8", "Outdoor Panel": "", "above finished ceiling": "the junction box" });
    expect(printed.wiring!.sceneDrop).toEqual(expect.arrayContaining([0, 49, 50, 51, 96, 97]));
    expect(printed.wiring!.cables.find((cable) => cable.label)).toMatchObject({ code: "A8", home: "To Surge Protector in Camera Enclosure" });
    expect(printed.notes.at(-1)).toBe("4. The cable comes from Camera Enclosure in underground conduit, then up the outside wall in conduit to the junction box.");
    // Asked again, the same answer.
    expect(withDeviceRun(doc as never, r14)).toBe(printed);
  });

  it("labels the pole dome's home callout with the cable it runs", () => {
    const doc = openJob(root, "RB").document;
    const printed = withDeviceRun(doc as never, byLibrary("RB", "lib-camera-vk-n12"));
    expect((printed.wiring!.context as { homeCallout?: string[] }).homeCallout).toEqual(["Extended-Reach Outdoor CAT6 (A8)", "In Conduit, 656 ft Max."]);
    expect(printed.wiring!.cables.find((cable) => cable.label)!.code).toBe("A8");
  });

  it("says where the enclosure's own surge protector goes", async () => {
    const gear = await ok("gear", "list", "RB", "Camera Enclosure");
    const boxes = gear.closets[0].boxes as { tag: string; kind: string; why: string }[];
    const surge = boxes.filter((box) => box.kind === "surge");
    expect(surge.length).toBeGreaterThan(0);
    const mine = surge.find((box) => box.why.includes("C-1-01"))!;
    expect(mine.why).toBe("C-1-01 lands on it. It goes in this enclosure, between the camera's cable and its switch port");
  }, 60_000);

  it("leaves a camera detail alone when its cameras run what it draws", () => {
    const doc = openJob(root, "RB").document;
    const n12 = byLibrary("RB", "lib-camera-vk-n12");
    const indoors = { ...doc, devices: doc.devices.filter((device) => device.name !== "C-1-02") };
    expect(withDeviceRun(indoors as never, n12)).toBe(n12);
  });
});

describe("a multisensor at \"Exterior\" on a school's floor plan (item 5)", () => {
  beforeAll(async () => {
    await ok("job", "new", "BM", "--name", "BM", "--systems", "Video Surveillance");
    await ok("sheet", "building", "BM", "B01", "--building", "Burke School");
    await ok("device", "add", "BM", "--block", "Verkada CH53-E", "--sheet", "B01", "--at", "10,10", "--location", "Exterior");
  }, 120_000);

  it("takes the outdoor wall mount, not the indoor pendant", () => {
    const doc = openJob(root, "BM").document;
    const device = doc.devices.find((one) => one.name.startsWith("C-"))!;
    const typical = doc.typicals.find((one) => device.typical?.kind === "ref" && one.id === device.typical.typicalId);
    expect(typical?.library?.id).toBe("lib-camera-vk-r9");
  });

  it("keeps the pendant on a site plan", async () => {
    await ok("sheet", "title", "BM", "B01", "--field", "drawingTitle", "--value", "Site Plan");
    await ok("device", "add", "BM", "--block", "Verkada CH53-E", "--sheet", "B01", "--at", "14,10", "--location", "Exterior");
    const doc = openJob(root, "BM").document;
    const device = doc.devices.filter((one) => one.name.startsWith("C-")).at(-1)!;
    const typical = doc.typicals.find((one) => device.typical?.kind === "ref" && one.id === device.typical.typicalId);
    expect(typical?.library?.id ?? "lib-camera-vk-r1").toBe("lib-camera-vk-r1");
  }, 60_000);
});

describe("an EDC mount detail at an owner's switch (item 5, Bellmawr)", () => {
  it("says (By Others) on its switch home, and in the Cable Schedule, while the closet's switch is the owner's", async () => {
    await ok("job", "new", "SW", "--name", "SW", "--systems", "Video Surveillance");
    await ok("sheet", "building", "SW", "B01", "--building", "Burke School");
    await ok("closet", "add", "SW", "--floor", "1", "--name", "IDF 1");
    await ok("device", "add", "SW", "--block", "Verkada CH53-E", "--sheet", "B01", "--at", "10,10", "--location", "Exterior");
    const homes = () => {
      const doc = openJob(root, "SW").document;
      const r9 = doc.typicals.find((one) => one.library?.id === "lib-camera-vk-r9")!;
      return withEdcSwitchHome(doc, r9).wiring!.cables.map((cable) => cable.home ?? "").filter((home) => /switch/i.test(home));
    };
    const scheduleTo = async () => rowsOf(await ok("schedule", "show", "SW", "cable")).find((row) => row.From?.startsWith("C-"))?.To;
    // Schneider's own words, in the detail and the Cable Schedule alike, as the camera printed on R1 before.
    expect(homes()).toEqual(["To PoE Switch (By Others)"]);
    expect(await scheduleTo()).toBe("PoE Switch (By Others)");
    await ok("closet", "wall", "SW", "IDF 1", "--network", "edc");
    expect(homes()).toEqual(["To PoE Network Switch"]);
    expect(await scheduleTo()).toBe("PoE Network Switch");
  }, 120_000);
});
