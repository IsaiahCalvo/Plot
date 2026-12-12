// KAL-698 (Black Horse Pike, hub job 169 gap 16): one Cable Type J2 covered the outdoor donor runs and the plenum
// indoor runs, where EDC buys them apart ("Wilson Outdoor Cable Run" 900 ft, "Wilson Plenum Indoor Cable Run" 3,300 ft).
// The donor run, donor to surge to amplifier, is now J3: Wilson-400 outdoor coax (WilsonPro 952301), with its own
// Legend line and Bill of Materials row; the indoor legs stay J2 plenum.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cableTypeByCode, defaultCableTypes } from "../src/document/cable-types.ts";
import { CELLULAR_M7 } from "../src/document/typical-gen/presets/cellular.ts";
import { openJob } from "../src/agent/session.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { boosterJob, cellsOf, headSpec } from "./rebuild-gaps-169-job.ts";

describe("outdoor coax for a booster's donor runs (KAL-698)", () => {
  it("seeds J3 as Wilson-400 outdoor coax beside J2 plenum for the indoor runs", () => {
    const types = defaultCableTypes();
    expect(cableTypeByCode(types, "J3")).toMatchObject({ maker: "WilsonPro", partNumber: "952301", application: "Coax, Cellular Booster (Donor Runs)" });
    expect(cableTypeByCode(types, "J3")!.installation).toMatch(/Outdoor/);
    expect(cableTypeByCode(types, "J2")!.application).toBe("Coax, Cellular Booster (Indoor Runs)");
  });

  it("runs library M7's donor in J3 and its indoor coax in J2", () => {
    const code = (id: string) => CELLULAR_M7.cables.find((cable) => cable.id === id)?.code;
    expect([code("DN1"), code("DN2"), code("IN1"), code("IN2")]).toEqual(["J3", "J3", "J2", "J2"]);
  });

  it("prints the donor runs as J3 and the antenna legs as J2, each on its own Bill of Materials row", async () => {
    await boosterJob(async (ok, root) => {
      const spec = headSpec("M1", 4);
      const outdoor = { ...spec, cables: spec.cables.map((cable) => (/^DN/.test(cable.id) ? { ...cable, code: "J3" } : cable)) };
      const file = path.join(root, "m1-j3.json");
      writeFileSync(file, JSON.stringify(outdoor));
      await ok("typical", "wiring", "B", "M1", "--wiring", file);
      await ok("sheet", "scale", "B", "B01", "--scale", '1" = 20\'-0"');
      await ok("closet", "spot", "B", "MDF", "--sheet", "B01", "--at", "3,4");
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "4,4");
      await ok("device", "add", "B", "--block", "ANT", "--sheet", "B01", "--at", "8,4");
      await ok("device", "add", "B", "--block", "END", "--sheet", "B01", "--at", "12,4");
      const rows = cellsOf(await ok("schedule", "show", "B", "cable"));
      const donors = rows.filter((row) => /^WP-/.test(row.From ?? ""));
      expect(donors.map((row) => row.Cable)).toEqual(["J3", "J3"]);
      expect(donors[0]!["Cable Type"]).toMatch(/Wilson-400, 50 Ω, Outdoor/);
      expect(rows.filter((row) => /^(ANT|END)-/.test(row.From ?? "")).map((row) => row.Cable)).toEqual(["J2", "J2"]);
      const bom = JSON.stringify(await ok("schedule", "show", "B", "bom"));
      expect(bom).toMatch(/952301/);
      const j3 = cellsOf(JSON.parse(bom)).find((row) => JSON.stringify(row).includes("952301"))!;
      expect(JSON.stringify(j3)).toMatch(/2 runs, \d+ ft/);
      const j2 = cellsOf(JSON.parse(bom)).find((row) => JSON.stringify(row).includes("Indoor Runs"))!;
      expect(JSON.stringify(j2)).toMatch(/1 run looped through 2 Blocks/);
      // The closet wall counts what comes in by cable: the legs on J2 (as before), the two donor runs on J3 apart.
      const doc = openJob(root, "B").document;
      const closets = closetsOf(doc as never);
      const gear = closetGear(doc as never, closets.find((one) => one.name === "MDF")!, closets.length, closets);
      expect(gear.runs.map((run) => run.code)).toEqual(["J2", "J3"]);
      expect(gear.runs[1]!.count).toBe(2);
    });
  });
});
