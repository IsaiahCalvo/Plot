import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { switchPoe } from "../src/document/gear-ratings.ts";
import { knownSpecs, poeSaid } from "../src/document/part-ratings-known.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { poeChecks } from "../src/document/systems/poe-check.ts";
import { findGear } from "../src/document/wall-fields/catalog.ts";

/** A Catalyst 9300's PoE turns on its power supplies: their watts are never its budget (KAL-1014). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-switch-poe-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const doc = (job: string): any => readPlot(path.join(root, job, `${job}.plt`)).document;
const poe = (document: any): string => poeChecks(document).map((f) => `${f.level}: ${f.text}`).join("\n");
const catalog = (part: string) => { const g = findGear(part)!; return { maker: g.maker, partNumber: g.partNumber, description: g.description }; };

describe("a switch's PoE by the supplies fitted", () => {
  it("gives Cisco's figure for the catalog's two supplies, not the supplies' own watts", () => {
    expect(switchPoe(catalog("C9300-48P"))).toEqual({ watts: 1152, on: "two 715 W supplies" });
    expect(switchPoe(catalog("C9300-24P"))).toEqual({ watts: 720, on: "two 715 W supplies" });
    expect(switchPoe(catalog("IE-4010-4S24P")).watts).toBe(385);
    expect(switchPoe({ partNumber: "Cisco C9300-48P-E, one 715W supply" })).toEqual({ watts: 437, on: "one 715 W supply" });
  });

  it("does not know a bare part number's budget, and takes a typed one", () => {
    for (const part of ["C9300-48P", "Cisco C9300-24P-A", "IE-4010-4S24P"]) {
      expect(switchPoe({ partNumber: part }).watts).toBeUndefined();
      expect(switchPoe({ partNumber: part }).depends).toBeDefined();
    }
    expect(switchPoe({ partNumber: "C9300-48P", typed: { partNumber: "C9300-48P", poeW: 822 } })).toEqual({ watts: 822 });
    expect(switchPoe({ partNumber: "C9300L-48P-4X" })).toEqual({});
    expect(knownSpecs({ productId: "Cisco C9300-48P" })?.ratings?.poeBudgetW).toBeUndefined();
  });

  it("never reads a power supply's watts as PoE", () => {
    for (const words of ["Dual 715 W AC Supplies", "Dual 715W", "two 1100 W power supplies", "715 W supply", "2x 600W PSU"]) expect(poeSaid(words), words).toBeUndefined();
    for (const [words, watts] of [["CX 6100 48G Class4 PoE 4SFP+ 370W Switch", 370], ["Layer 3 Switch, 600W PoE, 4SFP+", 600], ["PoE+ (240 W), DIN Rail", 240], ["370 W PoE, dual 715 W AC", 370]] as const) expect(poeSaid(words), words).toBe(watts);
  });
});

describe("the PoE check", () => {
  it("holds a closet's Catalyst to 1152 W, and asks when the supplies are not named", { timeout: 60_000 }, async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("closet", "add", "S", "--floor", "1", "--name", "MDF");
    // Thirty-six speakers at 13 W: 468 W, past one supply's 437 W and well inside two's 1152 W.
    for (let k = 0; k < 36; k += 1) await ok("device", "add", "S", "--block", "SPK", "--sheet", "B01", "--at", `${3 + (k % 12)},${3 + Math.floor(k / 12)}`, "--typical", "V7");
    await ok("closet", "land-all", "S");
    const listed = await ok("gear", "list", "S", "MDF");
    const sw = (listed.closets ?? [listed])[0].boxes.find((box: any) => box.kind === "networkSwitch");
    const document = () => { const d = structuredClone(doc("S")); for (const device of d.devices) if (device.patch?.switch) device.patch = { ...device.patch, switch: sw.tag }; return d; };
    await ok("gear", "set", "S", "MDF", sw.slot, "--model", "C9300-48P");
    expect(poe(document())).toBe("");
    await ok("gear", "set", "S", "MDF", sw.slot, "--model", "C9300-48P-E", "--maker", "Cisco", "--description", "Catalyst 9300");
    expect(poe(document())).toMatch(/^warn: Switch \S+ feeds 468 W .*Plot does not know its budget: a C9300-48P gives 437 W with one 715 W supply and 1152 W with two\. Type its number in its closet card/);
    await ok("gear", "set", "S", "MDF", sw.slot, "--poe", "1152");
    expect(poe(document())).toBe("");
  });

  it("asks for a switch Block too, by its part", { timeout: 60_000 }, () => {
    const document = structuredClone(doc("S"));
    const block = document.devices.at(-1);
    for (const device of document.devices) device.patch = { ...device.patch, switch: "MY-SW" };
    const typical = structuredClone(document.typicals.find((t: any) => t.id === block.typical.typicalId));
    typical.id = "own-switch";
    typical.wiring.parts = [{ ...typical.wiring.parts[0], id: "SW", kind: "networkSwitch", label: "Switch", productId: "Cisco C9300-24P", poe: undefined, role: undefined, byOthers: undefined }];
    document.typicals = [...document.typicals, typical];
    Object.assign(block, { name: "MY-SW", typical: { kind: "ref", typicalId: "own-switch", override: true }, patch: { ...block.patch, switch: "" } });
    expect(poe(document)).toMatch(/feeds 455 W .*a C9300-24P gives 445 W with one 715 W supply and 720 W with two\. Type its number in its Specs/);
  });
});
