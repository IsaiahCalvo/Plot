import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { oldUnitIsAnalog } from "../src/document/device.ts";

/**
 * KAL-677 item 5, blind test 02 (Bellmawr): EDC ran NEW CAT6 to every camera the plan marked "Analog"
 * (design V3, p1 to p4). A Replace camera whose old unit is analog ran on coax, so --reuse-cable must not
 * turn its cable into existing CAT 6.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-677-analog-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

describe("an analog camera swap gets new cable", () => {
  it("reads analog or coax off Old model or the Description", () => {
    expect(oldUnitIsAnalog({ fields: { oldModel: "Analog dome" } })).toBe(true);
    expect(oldUnitIsAnalog({ fields: {}, description: "Old coax camera" })).toBe(true);
    expect(oldUnitIsAnalog({ fields: { oldModel: "Hanwha PNM-12082RVD" } })).toBe(false);
    expect(oldUnitIsAnalog({})).toBe(false);
  });

  it("--reuse-cable keeps an IP swap on its old cable and an analog swap on new CAT 6", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("closet", "add", "B", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "B", "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "7,5");
    await ok("device", "set", "B", "C-1-02", "--oldModel", "Analog dome");
    const reply = await ok("device", "status", "B", "C-1-01", "C-1-02", "replace", "--reuse-cable");
    expect(reply.newCable).toEqual(["C-1-02"]);
    expect(reply.note).toMatch(/^C-1-02 keeps its new cable: its old camera is analog/);
    const list = await ok("device", "list", "B");
    expect(list.find((d: any) => d.device === "C-1-01").cable).toBe("A1X");
    expect(list.find((d: any) => d.device === "C-1-02").cable).not.toMatch(/A1X/);
    expect(list.find((d: any) => d.device === "C-1-02").fields.oldModel).toBe("Analog dome");
  }, 90_000);
});
