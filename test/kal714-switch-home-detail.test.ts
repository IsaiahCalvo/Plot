import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { withEdcSwitchHome } from "../src/document/switch-home-detail.ts";

/**
 * KAL-714 item 1, blind test 03 (Del Campo): once EDC buys the recorder, the closet's switch is EDC's (KAL-708), so the
 * BOM buys it and the riser says SW (By EDC). The camera detail still sent the cable "To PoE Switch (By Others)".
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-714-sw-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
const doc = (job: string) => parsePlot(readFileSync(path.join(root, job, readdirSync(path.join(root, job)).find((f) => f.endsWith(".plt"))!), "utf8"));
const homes = (job: string): string[] => {
  const d = doc(job);
  return d.typicals.flatMap((t) => withEdcSwitchHome(d, t).wiring?.cables ?? []).map((c) => c.home ?? "").filter((h) => /switch/i.test(h));
};

describe("a camera detail's home follows who furnishes the switch", () => {
  it("drops (By Others) once EDC buys the recorder, and keeps it before", async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("closet", "add", "A", "--floor", "1", "--name", "MDF", "--room", "Office 1");
    await ok("device", "add", "A", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
    expect(homes("A")).toEqual(["To PoE Switch (By Others)"]);
    await ok("gear", "set", "A", "MDF", "NVR-1", "--model", "NVR-RL-1-48TB-V8");
    expect(homes("A")).toEqual(["To PoE Switch"]);
    await ok("closet", "wall", "A", "MDF", "--network", "others");
    expect(homes("A")).toEqual(["To PoE Switch (By Others)"]);
  }, 120_000);

  it("names the closets whose switch is still by others when the Typical's cameras split", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("sheet", "add", "B", "--section", "B", "--floor", "2");
    await ok("closet", "add", "B", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "B", "--floor", "2", "--name", "IDF 2");
    await ok("device", "add", "B", "--block", "Verkada CD43", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "B", "--block", "Verkada CD43", "--sheet", "B02", "--at", "5,5");
    await ok("closet", "wall", "B", "MDF", "--network", "edc");
    expect(homes("B")).toEqual(["To PoE Switch (By Others in IDF 2)"]);
  }, 120_000);
});
