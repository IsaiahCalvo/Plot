import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { Typical } from "../src/document/typicals.ts";

/**
 * Blind test set 6 (KAL-612 fixes 89): door, entry and intercom Typicals for a dry-relay panel (Mercury, Lenel, AMAG),
 * from /mnt/project-files/blind-test-6/04-550-madison-base-building-security/, 03-galaxy-office-floors-security/ and
 * 02-galaxy-cellar-studios-security/ plot-result/gaps.md. 550 Madison SEC-L02 to SEC-L08 and SEC-T01; Galaxy package 2
 * SEC-A02-P2 cable types M, N, P and SEC-K01/K02 (2N). Each preset's header cites its pages.
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f89-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...a: string[]): Promise<any> => {
  const r = (await runCommand(root, a)) as any;
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};

const library = builtinTypicalsLibrary().typicals;
const lib = (id: string): Typical => {
  const one = library.find((t) => t.id === id);
  if (!one) throw new Error(`no ${id}`);
  return one;
};
const NEW = ["lib-door-a46", "lib-door-a47", "lib-door-a48", "lib-door-a49", "lib-door-b9", "lib-door-b10", "lib-door-b11", "lib-door-g1", "lib-door-t1", "lib-intercom-k2"];

describe("the new library Typicals", () => {
  it.each(NEW)("%s has wiring that passes the circuit checker", (id) => {
    const wiring = lib(id).wiring!;
    expect(wiring).toBeTruthy();
    expect(checkCircuit(wiring).problems.filter((p) => !p.excepted)).toEqual([]);
  });

  it("A46 has no reader and drops the lock on a fire alarm; A47 has no lock", () => {
    const a46 = lib("lib-door-a46").wiring!;
    expect(a46.parts.some((p) => p.id === "CR")).toBe(false);
    expect(a46.cables.find((c) => c.id === "L4")?.fireRelease).toBeTruthy();
    const a47 = lib("lib-door-a47").wiring!;
    expect(a47.parts.map((p) => p.id).sort()).toEqual(["CR", "DC", "JB"]);
    expect(a47.cables.map((c) => c.id).sort()).toEqual(["L1", "L3"]);
  });

  it("A48 and B11 fire the operator from a panel output and read each push button on its own D1", () => {
    for (const id of ["lib-door-a48", "lib-door-b11"]) {
      // B11 keeps B6's own D1 (the push-to-exit button); the operator's three runs come on top.
      const cables = lib(id).wiring!.cables.filter((c) => c.code === "D1" && ["DO", "NA", "XA"].includes(c.id));
      expect(cables.length).toBe(3);
      expect(cables.find((c) => c.id === "DO")?.homeTerminals).toEqual({ Red: "NO", Black: "C" });
    }
  });

  it("B9 gives each leaf its own lock home run; B10 has one multipoint lock and two contacts in series", () => {
    const b9 = lib("lib-door-b9").wiring!;
    expect(b9.cables.filter((c) => c.code === "L4" || c.id.startsWith("L4")).length).toBe(2);
    expect(b9.parts.filter((p) => p.kind === b9.parts.find((x) => x.id === "LK")!.kind).length).toBe(2);
    const b10 = lib("lib-door-b10").wiring!;
    expect(b10.parts.filter((p) => p.id.startsWith("DC")).length).toBe(2);
    expect(b10.parts.filter((p) => p.id.startsWith("LK")).length).toBe(1);
    expect(b10.jumpers?.length).toBe(1);
  });

  it("G1 buys the panel family's relay board as a Typical part and runs one E1 per floor to the elevator panel", () => {
    const g1 = lib("lib-door-g1");
    expect(g1.parts.some((p) => p.partNumber === "MR16OUT")).toBe(true);
    const e1 = g1.wiring!.cables.find((c) => c.code === "E1")!;
    expect(e1.homeTerminals).toEqual({ Red: "NO", Black: "C" });
    expect(g1.wiring!.parts.find((p) => p.id === "EIP")?.byOthers).toBe(true);
  });

  it("A49 and K2 are the 2N line, with no Aiphone part", () => {
    const a49 = lib("lib-door-a49");
    expect(a49.wiring!.parts.find((p) => p.id === "IC")?.productId).toBe("2N IP Verso");
    const k2 = lib("lib-intercom-k2");
    expect(k2.kind).toBe("intercom");
    expect(k2.wiring!.parts.some((p) => p.productId === "2N Indoor Touch 2.0")).toBe(true);
    for (const t of [a49, k2]) expect(JSON.stringify(t)).not.toMatch(/Aiphone|IX-DV|MonitorCast/);
  });
});

describe("library notes name only what the job uses", () => {
  it("A41 names no access control software, and B6 and B7 name no Verkada controller", () => {
    expect(JSON.stringify(lib("lib-door-a41").wiring!.notes)).not.toMatch(/MonitorCast/);
    for (const id of ["lib-door-b6", "lib-door-b7", "lib-door-b11"]) {
      expect(JSON.stringify(lib(id).wiring!.notes)).not.toMatch(/AC42|AC12|Verkada/);
    }
  });
});

describe("the turnstile lane", () => {
  it("block find names T1 and the Block to make: a reader figure under Doors, tagged TS as its cables are", async () => {
    await run("job", "new", "Lane", "--name", "Lane Test");
    const found = await run("block", "find", "Lane", "turnstile");
    expect(found.found).toEqual([]);
    expect(found.library[0]).toMatchObject({ code: "T1", figure: "cardReader", category: "Doors", prefix: "TS" });
    await run("block", "add", "Lane", "--name", "Turnstile", "--figure", "cardReader", "--category", "Doors", "--prefix", "TS", "--typical", "T1");
    const placed = await run("device", "add", "Lane", "--block", "Turnstile", "--sheet", "B01", "--at", "10,10");
    expect(placed.changes.added).toContain("Device TS-1-01");
    const list = await run("device", "list", "Lane");
    expect((list.devices ?? list).find((d: any) => d.device === "TS-1-01")?.typical).toBe("T1");
  });

  it("gives each of a lane's six cables its own tag letters, so lanes never share a tag", () => {
    const t1 = lib("lib-door-t1");
    expect(t1.cableLabelRule).toBe("TS-xx-yy");
    const heads = t1.wiring!.cables.map((c) => c.label!.split("-")[0]);
    expect(new Set(heads).size).toBe(t1.wiring!.cables.length);
  });

  it("A46 says its voltage on the lock row, as it has no reader to say it", () => {
    expect(lib("lib-door-a46").parts.some((p) => /\b24 VDC\b/.test(p.description))).toBe(true);
  });
});
