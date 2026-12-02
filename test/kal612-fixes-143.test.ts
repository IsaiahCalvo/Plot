import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { packZones } from "../src/document/systems/paging-amp-sizing.ts";
import { AV_TYPICALS, withLandings } from "../src/document/typical-gen/presets/av-index.ts";
import { CALL_SWITCH_V39, IP_RETROFIT_V38, VANDAL_CALL_SWITCH_V40 } from "../src/document/typical-gen/presets/av-nyquist-retro.ts";
import { DROP_IN_V37 } from "../src/document/typical-gen/presets/av-speakers-2.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { CLOCK_TYPICALS } from "../src/document/typical-gen/presets/clock.ts";

/**
 * KAL-612 fixes 143 (blind test set 9: job 01 Fox Lane MS paging and intercom, job 02 Baxter ES intercom):
 * - item 1: Primex Bluetooth and Wi-Fi clocks (Z11, Z13) and the Bluetooth bridge (Z12, the CBH Block);
 * - item 2: Nyquist IP module on an existing speaker back box (V38), the call switch alone (V39), a vandal one (V40),
 *   built and checked but held out of the library: test/systems-paging.test.ts pins the V roster at V36;
 * - item 3: a speaker typed CSD2X2VR takes V20, the 2x2; the plain CSD2X2's V37 is held out the same way;
 * - item 4: an amplifier on existing wiring holds only the zones its four outputs carry;
 * - item 5: a zone named "... Speakers" prints once on the home run, not "Speakers Speakers";
 * - item 6: a call switch's CAN leg runs from the room's speaker, not a home run with a blank To;
 * - item 7: an existing head end with a Zone list gives no tag clash and each line its own number;
 * - item 8: a volume control on another floor takes the line first;
 * - item 9: round and 2x2 speakers print one tag style;
 * - item 10: an existing head end moved and reconnected is `device status existing --from`.
 */

const tmp = mkdtempSync(path.join(tmpdir(), "plot-f143-"));
const rows = (name: string, list: object[]): string => {
  const file = path.join(tmp, `${name}.json`);
  writeFileSync(file, JSON.stringify(list));
  return file;
};

type Row = { cells: Record<string, string> };
type Schedule = { groups: { heading?: string; rows: Row[] }[] };
type Check = { checks: { issue?: unknown; failing?: string[]; warnings?: string[] } & Record<string, unknown> };
const cableRows = (s: Schedule): Row[] => s.groups.flatMap((g) => g.rows);
const words = (check: unknown): string => JSON.stringify(check);

describe("item 1: Bluetooth and Wi-Fi clocks", () => {
  const cli = useJob(async (c) => {
    await c.ok("device", "add", JOB, "--block", "CW", "--sheet", "B01", "--at", "8,8", "--at", "10,8", "--model", "Primex Bluetooth Analog Clock", "--location", "Classroom 101");
  });

  it("puts the library's Primex clocks and bridge on Z11 to Z13", () => {
    const codes = CLOCK_TYPICALS.map((t) => t.code);
    expect(codes).toEqual(expect.arrayContaining(["Z11", "Z12", "Z13"]));
    const z12 = CLOCK_TYPICALS.find((t) => t.code === "Z12")!;
    expect(z12.parts.map((p) => p.productId)).toContain("Primex 141-000001");
    expect(CLOCK_TYPICALS.find((t) => t.code === "Z11")!.parts.map((p) => p.productId)).toContain("Primex 142-DC110W01");
  });

  it("gives a Bluetooth clock Z11 and asks for a bridge, not a master clock", async () => {
    const list = (await cli.ok("device", "list", JOB)) as unknown as { device: string; typical: string }[];
    expect(list.filter((d) => /^CW-/.test(d.device)).map((d) => d.typical)).toEqual(["Z11", "Z11"]);
    const check = words(await cli.ok("job", "check", JOB));
    expect(check).toMatch(/Add a Bluetooth bridge \(CBH, Type Z12\) on each floor/);
    expect(check).not.toMatch(/Add a master clock/);
  });

  it("makes the CBH Block on Z12 when a bridge is placed, and the bridge check passes", async () => {
    const reply = (await cli.ok("device", "add", JOB, "--block", "bluetooth hub", "--sheet", "B01", "--at", "4,4")) as unknown as { clockBridge?: string };
    expect(reply.clockBridge).toMatch(/CBH Block .* Typical Z12/);
    const list = (await cli.ok("device", "list", JOB)) as unknown as { device: string; typical: string }[];
    expect(list.find((d) => /^CBH-/.test(d.device))?.typical).toBe("Z12");
    const check = words(await cli.ok("job", "check", JOB));
    expect(check).not.toMatch(/Add a Bluetooth bridge/);
    expect(check).not.toMatch(/Add a master clock/);
    expect(check).not.toMatch(/one clock maker/);
  });

  it("gives a Wi-Fi clock Z13, with no bridge and no master clock", async () => {
    await cli.ok("device", "add", JOB, "--block", "CW", "--sheet", "B02", "--at", "8,8", "--model", "Primex Wi-Fi Analog Clock", "--location", "Library 201");
    const list = (await cli.ok("device", "list", JOB)) as unknown as { device: string; typical: string; floor: number }[];
    expect(list.find((d) => /^CW-2/.test(d.device))?.typical).toBe("Z13");
    const check = words(await cli.ok("job", "check", JOB));
    expect(check).not.toMatch(/Add a master clock/);
    expect(check).not.toMatch(/Bluetooth bridge \(CBH\) on the floor of CW-2/);
  });
});

describe("items 2 and 3: the Typicals held out of the library", () => {
  it("draws the NQ-GA10P and an 8 ohm speaker on the existing box (V38), the NQ-E7020 alone (V39), the VPB-1A (V40), and the plain CSD2X2 (V37)", () => {
    expect(IP_RETROFIT_V38.parts.map((p) => p.productId)).toEqual(expect.arrayContaining(["Bogen NQ-GA10P", "Bogen S86", "Bogen NQ-E7020"]));
    expect(IP_RETROFIT_V38.parts.find((p) => p.id === "SBOX")?.existing).toBe(true);
    expect(CALL_SWITCH_V39.parts.map((p) => p.productId)).toContain("Bogen NQ-E7020");
    expect(CALL_SWITCH_V39.parts.some((p) => p.kind === "speaker")).toBe(false);
    expect(VANDAL_CALL_SWITCH_V40.parts.map((p) => p.productId)).toContain("AtlasIED VPB-1A");
    expect(VANDAL_CALL_SWITCH_V40.cables.map((c) => c.code)).toEqual(["U3"]);
    expect(DROP_IN_V37.parts.map((p) => p.productId)).toContain("Bogen CSD2X2");
    for (const spec of [DROP_IN_V37, IP_RETROFIT_V38, CALL_SWITCH_V39, VANDAL_CALL_SWITCH_V40]) {
      expect(checkCircuit(withLandings(spec)).problems.filter((p) => !p.excepted).map((p) => p.text), spec.code).toEqual([]);
      // In the library now: Fox Lane MS E5.01 (CSD2X2) and Baxter ES E402 notes 3 and 9 (blind test set 9, owner OK 2026-12-02).
      expect(AV_TYPICALS.some((t) => t.code === spec.code), spec.code).toBe(true);
    }
  });
});

describe("item 4: an amplifier on existing wiring holds what its outputs carry", () => {
  it("splits four existing 70 V zones over two amplifiers of the kept model", () => {
    const zone = (name: string) => ({ zone: name, watts: 0, lineV: 70 as const, existing: true as const });
    const amps = packZones([], [{ zones: ["1", "2", "3", "4"].map(zone), model: "NQ-A4060-G2" }]);
    expect(amps.map((a) => a.zones)).toEqual([["1", "2"], ["3", "4"]]);
    expect(amps.every((a) => a.model === "NQ-A4060-G2")).toBe(true);
  });

  it("keeps two existing 70 V zones on one amplifier, as before", () => {
    const zone = (name: string) => ({ zone: name, watts: 0, lineV: 70 as const, existing: true as const });
    expect(packZones([], [{ zones: ["1", "2"].map(zone), model: "NQ-A4060-G2" }]).map((a) => a.zones)).toEqual([["1", "2"]]);
  });
});

describe("items 3, 5 and 6 on one job: the CLI", () => {
  const cli = useJob(async (c) => {
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await c.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "1,2");
    await c.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--zone", "Corridor Speakers", "--closet", "MDF");
    await c.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--at", "10,8", "--zone", "Corridor Speakers", "--location", "Corridor", "--closet", "MDF");
    await c.ok("device", "add", JOB, "--block", "SPK", "--model", "Bogen CSD2X2VR", "--sheet", "B01", "--at", "14,8", "--zone", "Corridor Speakers", "--location", "Office 107", "--closet", "MDF");
    await c.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,14", "--typical", "V34", "--location", "Classroom 105", "--closet", "MDF");
    await c.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "14,14", "--typical", "V8", "--location", "Classroom 106", "--closet", "MDF");
  });

  it("item 3: a speaker typed CSD2X2VR takes the 2x2 (V20) and buys the CSD2X2VR", async () => {
    const list = (await cli.ok("device", "list", JOB)) as unknown as { device: string; typical: string }[];
    expect(list.find((d) => d.device === "SPK-1-03")?.typical).toBe("V20");
    expect(words(await cli.ok("schedule", "show", JOB, "bom"))).toMatch(/"Part Number":"(Bogen )?CSD2X2VR"/);
  });

  it("item 5: a zone named for its speakers prints the word once on the home run", async () => {
    const all = cableRows((await cli.ok("schedule", "show", JOB, "cable")) as unknown as Schedule);
    const home = all.find((r) => r.cells.From === "AMP-1-01" && r.cells.Cable === "U1")!;
    expect(home.cells.To).toMatch(/^Zone Corridor Speakers \(/);
    expect(all.some((r) => /Speakers Speakers/.test(r.cells.To ?? ""))).toBe(false);
  });

  it("item 6: each call switch leg runs in the room from its speaker, with a To and an estimate", async () => {
    const all = cableRows((await cli.ok("schedule", "show", JOB, "cable")) as unknown as Schedule);
    const legs = all.filter((r) => r.cells.Cable === "U2" || r.cells.Cable === "U3");
    expect(legs.length).toBe(2);
    for (const leg of legs) {
      expect(leg.cells.To, JSON.stringify(leg.cells)).toMatch(/^SPK-1-0[45] Speaker, CAN Block$/);
      expect(leg.cells.Length, JSON.stringify(leg.cells)).toMatch(/^\d+ ft$/);
      expect(leg.cells.Pathway).toMatch(/in the room/);
    }
  });
});

describe("items 7 to 10: an existing head end kept, with a Zone list", () => {
  const cli = useJob(async (c) => {
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
    await c.ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "1,2");
    await c.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1", "--model", "Existing Bogen Multicom 2000", "--closet", "IDF 1");
    await c.ok("device", "status", JOB, "PA-1-01", "existing");
    await c.ok("device", "add", JOB, "--from", rows("spk", [
      { block: "SPK", sheet: "B01", at: "8,8", location: "Office 101", zone: "101 Office", closet: "IDF 1", cable: "U5" },
      { block: "SPK", sheet: "B01", at: "8,12", location: "Office 102", zone: "102 Office", closet: "IDF 1", cable: "U5", ceilingType: "2x2 grid" },
      { block: "SPK", sheet: "B02", at: "8,8", location: "Music 201", zone: "201 Music", closet: "IDF 1", cable: "U5" },
      { block: "SPK", sheet: "B02", at: "12,8", location: "Music 201", zone: "201 Music", closet: "IDF 1", cable: "U5" },
    ]));
    await c.ok("device", "add", JOB, "--from", rows("vc", [
      { block: "VC", sheet: "B01", at: "6,8", location: "Office 101", zone: "101 Office", closet: "IDF 1", cable: "2xU5" },
      { block: "VC", sheet: "B02", at: "6,8", location: "Music 201", zone: "201 Music", closet: "IDF 1", cable: "2xU5" },
    ]));
    await c.ok("device", "set", JOB, "PA-1-01", "--zone", "101 Office, 102 Office, 201 Music, 103 Office, 104 Office");
  });

  it("item 7: gives no tag clash, and each room line its own number", async () => {
    const check = words(await cli.ok("job", "check", JOB));
    expect(check).not.toMatch(/cables share tag ZN-/);
    const all = cableRows((await cli.ok("schedule", "show", JOB, "cable")) as unknown as Schedule);
    expect(all.find((r) => r.cells.From === "SPK-1-01")?.cells["Cable Tag"]).toBe("ZN-01-01");
    expect(all.find((r) => r.cells.From === "SPK-1-02")?.cells["Cable Tag"]).toBe("ZN-01-02");
  });

  it("item 8: the volume control on floor 2 takes the line first, under its own tag", async () => {
    const all = cableRows((await cli.ok("schedule", "show", JOB, "cable")) as unknown as Schedule);
    expect(all.find((r) => r.cells.From === "SPK-2-01")?.cells.To).toBe("VC-2-01");
    expect(all.find((r) => r.cells.From === "SPK-2-02")?.cells.To).toBe("SPK-2-01");
    expect(all.filter((r) => r.cells.From === "VC-2-01").every((r) => r.cells["Cable Tag"] === "VC-02-01")).toBe(true);
  });

  it("item 9: the round (V11) and 2x2 (V20) speakers print one tag style", async () => {
    const all = cableRows((await cli.ok("schedule", "show", JOB, "cable")) as unknown as Schedule);
    const spk = all.filter((r) => /^SPK-/.test(r.cells.From ?? ""));
    expect(new Set(spk.map((r) => r.cells.Typical))).toEqual(new Set(["V11", "V20"]));
    expect(spk.every((r) => /^ZN-\d\d-\d\d$/.test(r.cells["Cable Tag"] ?? ""))).toBe(true);
  });

  it("item 10: an existing head end that moves keeps its status, and the Relocate list says to move and reconnect it", async () => {
    await cli.ok("device", "status", JOB, "PA-1-01", "existing", "--from", "Storage 101");
    const list = (await cli.ok("device", "list", JOB)) as unknown as { device: string; status: string; relocatedFrom?: string }[];
    const pa = list.find((d) => d.device === "PA-1-01")!;
    expect(pa.status).toBe("existing");
    expect(pa.relocatedFrom).toBe("Storage 101");
    const bom = (await cli.ok("schedule", "show", JOB, "bom")) as unknown as Schedule;
    const moved = bom.groups.find((g) => g.heading === "Relocate")!.rows[0]!.cells;
    expect(moved.Description).toMatch(/^Existing .*: move and reconnect its existing lines$/);
    expect(moved.Where).toMatch(/PA-1-01 from Storage 101/);
    expect(words(bom)).not.toMatch(/NQ-SYSCTRL|NQ-E7010/);
    await cli.fails("device", "status", JOB, "PA-1-01", "owner", "--from", "Storage 101");
  });
});
