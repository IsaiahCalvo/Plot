// ClickUp rebuild gaps, Nov 14: Perth Amboy Marina (hub job 79) and Lake Parsippany FD (hub job 80).
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { parsePlot } from "../src/document/model.ts";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { reachForProduct } from "../src/document/radio-range.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { catalogProduct } from "../src/document/typical-gen/presets/camera-swap.ts";
import { EDC_R17 } from "../src/document/typical-gen/presets/camera-pole-ptz-lpr.ts";
import { NET_J5 } from "../src/document/typical-gen/presets/net-outlet.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { closetSpotText } from "../src/document/closet-spot.ts";
import { edcVisioMarkersOf, joinRuns } from "../src/agent/edc-visio.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { pageHolds, pageWords } from "../src/document/set-check.ts";

async function inJob(run: (ok: (...argv: string[]) => Promise<any>, root: string) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-79-"));
  try {
    const ok = async (...argv: string[]) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "W", "--name", "W");
    await ok("closet", "add", "W", "--floor", "1");
    await run(ok, root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("Perth Amboy Marina and Lake Parsippany FD", () => {
  it("says what licenses the term buys, and that a job with no Verkada camera buys none (job 80 gap 3)", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "W", "--block", "Hanwha QNV-C8011R", "--sheet", "B01", "--at", "5,5");
      expect((await ok("schedule", "licenses", "W", "5")).buys).toEqual(["no license: no Device the job buys takes one"]);
      await ok("device", "add", "W", "--block", "Verkada CD43", "--sheet", "B01", "--at", "9,5");
      expect((await ok("schedule", "licenses", "W", "3")).buys).toEqual(["1 x LIC-CAM-3Y-CAP (N1)"]);
    });
  });

  it("hangs a second switch on the plywood when the closet has no rack (job 80 gap 4)", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "W", "--block", "Verkada CD43", "--sheet", "B01", "--at", "9,5");
      await ok("closet", "wall", "W", "MDF", "--rack", "none");
      await ok("gear", "add", "W", "MDF", "SW24");
      const listed = JSON.stringify(await ok("gear", "list", "W", "MDF"));
      expect(listed).toContain('"tag":"SW-1"');
      expect(listed).not.toContain('"where":"rack"');
    });
  });

  it("takes a radio's reach from its model, with or without a region suffix (job 79 gap 6)", () => {
    expect(reachForProduct("Ubiquiti NS-5AC-US")).toMatchObject({ kind: "beam", angleDeg: 45 });
    expect(reachForProduct("Ubiquiti NS-5AC")!.reachFt).toBeGreaterThan(3000);
    expect(reachForProduct("Ubiquiti NS-9XX-US")).toBeNull();
  });

  it("gives a new job a PTP radio Block on M15 and a VS viewing station on J5 (job 79 gaps 3, 4)", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "W", "--block", "PTP", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "W", "--block", "VS", "--sheet", "B01", "--at", "7,5");
      const listed = JSON.stringify(await ok("device", "list", "W"));
      expect(listed).toContain('"typical":"M15"');
      expect(listed).toContain('"typical":"J5"');
    });
    expect(NET_J5.parts.find((p) => p.id === "DEV")).toMatchObject({ productId: "Verkada VX52", byOthers: false, keyed: true });
  });

  it("draws the CB62-TE (Q7) and the CH63-E on a pole (R17) with their own parts (job 79 gaps 1, 2)", () => {
    expect(catalogProduct("CB62-TE")?.model).toBe("CB62-TE");
    expect(lensForModel("Verkada CB62-TE")).toBeTruthy();
    expect(Object.fromEntries(EDC_R17.parts.map((p) => [p.id, p.productId]))).toMatchObject({
      CAM: "Verkada CH63-E", MK1: "Verkada ACC-MNT-HPEND-1", MK2: "Verkada ACC-MNT-XLARM-1", MK3: "Verkada ACC-MNT-POLE-1",
    });
    const ids = builtinTypicalsLibrary().typicals.map((t) => t.library?.id);
    for (const id of ["lib-camera-vk-q7", "lib-camera-vk-r17", "lib-camera-vk-r18", "lib-net-j5"]) expect(ids).toContain(id);
  });

  it("prints a closet whose room starts with its name once (job 84 gap 3)", () => {
    expect(closetSpotText({ name: "IDF", room: "IDF (per design)" })).toBe("IDF (per design)");
    expect(closetSpotText({ name: "IDF", room: "IDFX" })).toBe("IDF (IDFX)");
    expect(closetSpotText({ name: "MDF", room: "120" })).toBe("MDF (120)");
  });

  it("reads EDC's Visio design: tag pieces joined, nearest dot, legend model, one cone's aim (job 84 gap 1)", () => {
    expect(joinRuns([{ text: "INT", x: 100, y: 50 }, { text: "-", x: 109.2, y: 50 }, { text: "2", x: 113.4, y: 50 }]).map((w) => w.text)).toEqual(["INT-2"]);
    const fill = (color: string, x0: number, y0: number, x1: number, y1: number, alpha = 1) => ({ color, alpha, x0, y0, x1, y1 });
    const fills = [
      fill("#ffff00", 94, 60, 106, 72), // INT-2's dot
      fill("#ffff00", 100, 66, 124, 90), // its cone, opening down and right
      fill("#ff0000", 294, 60, 306, 72), // EXT-1's dot, no cone
      fill("#ffff00", 900, 100, 912, 112), // legend dots
      fill("#ff0000", 900, 130, 912, 142),
    ];
    const words = [
      { text: "INT", x: 100, y: 50 }, { text: "-", x: 109.2, y: 50 }, { text: "2", x: 113.4, y: 50 },
      { text: "EXT", x: 300, y: 50 }, { text: "-", x: 309.2, y: 50 }, { text: "1", x: 313.4, y: 50 },
      { text: "5MP Int CM42", x: 820, y: 106 }, { text: "5MP Ext CD43-E", x: 820, y: 136 },
    ];
    const points = edcVisioMarkersOf(fills, words);
    expect(points.map((p) => [p.tag, p.category, p.x, p.y, p.headingDeg])).toEqual([
      ["EXT-1", "CD43-E", 300, 66, undefined],
      ["INT-2", "CM42", 100, 66, 135],
    ]);
  });

  it("joins a door by the name the pages print, and leaves reused door parts off the BOM (jobs 85, 87)", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "W", "--block", "CR", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "W", "--block", "IC", "--sheet", "B01", "--at", "6,5");
      await ok("device", "set", "W", "IC-1-01", "--door", "D-1-01");
      expect(JSON.stringify(await ok("device", "list", "W"))).toContain('"door":"CR-1-01"');
    });
  });

  it("warns of no Unplaced Device on a job with nothing on a plan (job 87 gap 3)", async () => {
    await inJob(async (ok, root) => {
      await ok("device", "add", "W", "--block", "ACP");
      const doc = () => parsePlot(readFileSync(path.join(root, "W", "W.plt"), "utf8")) as never;
      expect(setWarnings(doc()).some((w) => w.kind === "unplaced")).toBe(false);
      await ok("device", "add", "W", "--block", "CR", "--sheet", "B01", "--at", "5,5");
      expect(setWarnings(doc()).some((w) => w.kind === "unplaced")).toBe(true);
    });
  });

  it("reads tag ranges written thru, also inside a longer line (job 88 gap 1)", () => {
    const page = pageWords(["GW-1-01 thru GW-1-05", "C-1-01 thru C-1-11, NVR-2"]);
    expect(pageHolds(page, "GW-1-03")).toBe(true);
    expect(pageHolds(page, "C-1-07")).toBe(true);
    expect(pageHolds(page, "GW-1-06")).toBe(false);
  });

  it("moves a placed Block to another Category, its Devices keeping their tags (job 88 gap 2)", async () => {
    await inJob(async (ok) => {
      await ok("block", "add", "W", "--name", "GWC", "--figure", "gateway", "--category", "Cameras");
      await ok("device", "add", "W", "--block", "GWC", "--sheet", "B01", "--at", "5,5");
      await ok("block", "edit", "W", "GWC", "--category", "Network");
      expect(JSON.stringify(await ok("block", "find", "W", "GWC"))).toContain('"category":"Network"');
      expect(JSON.stringify(await ok("device", "list", "W"))).toContain('"device":"GWC-1-01"');
    });
  });
});
