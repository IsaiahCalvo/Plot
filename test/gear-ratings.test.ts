import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { boxPoeW, boxStorageTb } from "../src/document/gear-ratings.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { recorderShortfall, recorderShortfallText } from "../src/document/recorder-storage.ts";
import { poeChecks } from "../src/document/systems/poe-check.ts";

/** The PoE and storage a user enters for his own switch or NVR feed the closet checks (KAL-1014). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-gear-ratings-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv);
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const doc = (job: string): any => readPlot(path.join(root, job, `${job}.plt`)).document;
const poe = (document: any): string => poeChecks(document).map((f) => f.text).join("\n");
const boxOf = async (job: string, kind: string): Promise<any> => {
  const listed = await ok("gear", "list", job, "MDF");
  return (listed.closets ?? [listed])[0].boxes.find((box: any) => box.kind === kind);
};

describe("a box's own number, then what Plot knows", () => {
  it("reads the typed number first, and a bare catalog part number", () => {
    expect(boxPoeW({ partNumber: "JL675A" })).toBe(370);
    expect(boxPoeW({ maker: "HPE Aruba", partNumber: "JL675A", typed: { partNumber: "JL675A", poeW: 740 } })).toBe(740);
    expect(boxPoeW({ maker: "Acme", partNumber: "JL675A" })).toBeUndefined();
    expect(boxStorageTb({ partNumber: "NVR-RL-1-48TB-V8" })).toBe(32);
    expect(boxStorageTb({ partNumber: "Acme 12" })).toBeUndefined();
  });
});

describe("a switch in the closet", () => {
  it("counts the PoE against the budget he gave", async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("closet", "add", "S", "--floor", "1", "--name", "MDF");
    for (let k = 0; k < 12; k += 1) await ok("device", "add", "S", "--block", "SPK", "--sheet", "B01", "--at", `${6 + (k % 8)},${6 + Math.floor(k / 8)}`, "--typical", "V7");
    await ok("closet", "land-all", "S");
    const sw = await boxOf("S", "networkSwitch");
    // Twelve speakers at 13 W: 156 W.
    await ok("gear", "set", "S", "MDF", sw.slot, "--model", "PS-24", "--maker", "Acme", "--poe", "150");
    expect(poe(doc("S"))).toMatch(/feeds 156 W of PoE.*its budget is 150 W \(PS-24\)/);
    await ok("gear", "set", "S", "MDF", sw.slot, "--poe", "400");
    expect(poe(doc("S"))).toBe("");
    // With no number and no words, it is Plot's estimate, and says so.
    await ok("gear", "set", "S", "MDF", sw.slot, "--model", "PS-24", "--maker", "Acme");
    expect(poe(doc("S"))).toMatch(/budget is 110 W \(Plot's default/);
  }, 60_000);

  it("keeps a catalog switch's words and draw when only its PoE changes", async () => {
    const sw = await boxOf("S", "networkSwitch");
    await ok("gear", "set", "S", "MDF", sw.slot, "--model", "plot");
    const was = await boxOf("S", "networkSwitch");
    await ok("gear", "set", "S", "MDF", sw.slot, "--poe", "200");
    const now = await boxOf("S", "networkSwitch");
    expect([now.maker, now.model, now.description, now.amps]).toEqual([was.maker, was.model, was.description, was.amps]);
  }, 60_000);

  it("refuses a number that can't be right, or on the wrong box", async () => {
    const sw = await boxOf("S", "networkSwitch");
    const said = async (...flags: string[]) => JSON.stringify(await run("gear", "set", "S", "MDF", sw.slot, "--model", "PS-24", ...flags));
    expect(await said("--poe", "0")).toMatch(/more than 0 W/);
    expect(await said("--storage", "20")).toMatch(/is not a recorder, so it has no storage/);
  }, 60_000);

  it("reads a switch Block's own Specs, over the words of its Model", async () => {
    await ok("device", "add", "S", "--block", "SPK", "--sheet", "B01", "--at", "3,3", "--typical", "V7");
    const document = structuredClone(doc("S"));
    const block = document.devices.at(-1);
    for (const device of document.devices.slice(0, 12)) device.patch = { ...device.patch, switch: "MY-SW" };
    const typical = structuredClone(document.typicals.find((t: any) => t.id === block.typical.typicalId));
    typical.id = "own-switch";
    typical.wiring.parts = [{ ...typical.wiring.parts[0], id: "SW", kind: "networkSwitch", label: "Switch", productId: "Acme PS-24", poe: undefined, role: undefined, byOthers: undefined, ratings: { class: "networkSwitch", poeBudgetW: 120 } }];
    document.typicals = [...document.typicals, typical];
    Object.assign(block, { name: "MY-SW", typical: { kind: "ref", typicalId: "own-switch", override: true }, patch: { ...block.patch, switch: "" } });
    expect(poe(document)).toMatch(/Switch MY-SW feeds 156 W of PoE.*its budget is 120 W\./);
    typical.wiring.parts[0].ratings.poeBudgetW = 600;
    expect(poe(document)).toBe("");
  }, 60_000);
});

describe("a recorder in the closet", () => {
  it("counts the storage he gave, and stays quiet when nobody said", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
    for (let k = 0; k < 4; k += 1) {
      await ok("device", "add", "R", "--block", "C", "--sheet", "B01", "--at", `${6 + k},6`, "--model", "Axis P3265-LV");
      await ok("device", "set", "R", `C-1-0${k + 1}`, "--recordKbps", "7068");
    }
    await ok("closet", "land-all", "R");
    const nvr = await boxOf("R", "nvr");
    await ok("gear", "set", "R", "MDF", nvr.slot, "--model", "R-100", "--maker", "Acme");
    expect(recorderShortfall(doc("R"))).toBeNull();
    await ok("gear", "set", "R", "MDF", nvr.slot, "--storage", "2");
    const gap = recorderShortfall(doc("R"));
    expect(gap?.holdsTb).toBe(2);
    expect(recorderShortfallText(gap!)).toMatch(/The cameras record 9\.16 TB and NVR-1 \(R-100\) holds 2 TB\./);
    await ok("gear", "set", "R", "MDF", nvr.slot, "--storage", "20");
    expect(recorderShortfall(doc("R"))).toBeNull();
  }, 60_000);

  it("reads a recorder Block's own Specs, and gives the way out that fits it", async () => {
    const document = structuredClone(doc("R"));
    document.closets = [];
    const block = document.devices.at(-1);
    const typical = structuredClone(document.typicals.find((t: any) => t.wiring?.parts?.length));
    typical.id = "own-nvr";
    typical.wiring.parts = [{ ...typical.wiring.parts[0], id: "NVR", kind: "nvr", label: "Recorder", productId: "Acme R-100", poe: undefined, role: undefined, byOthers: undefined, ratings: { class: "nvr", storageTb: 1 } }];
    document.typicals = [...document.typicals, typical];
    document.devices = [...document.devices, { ...block, id: "own", name: "MY-NVR", typical: { kind: "ref", typicalId: "own-nvr", override: true } }];
    const gap = recorderShortfall(document);
    expect(gap?.holdsTb).toBe(1);
    expect(recorderShortfallText(gap!)).toMatch(/MY-NVR \(Acme R-100\) holds 1 TB\. Pick a larger recorder, or record fewer days/);
    typical.wiring.parts[0].ratings.storageTb = 40;
    expect(recorderShortfall(document)).toBeNull();
  }, 60_000);
});
