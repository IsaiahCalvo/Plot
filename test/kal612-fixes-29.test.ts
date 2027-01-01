import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { unnamedOwners } from "../src/document/wall-fields/rack-fill.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";
import { inOutWord } from "../src/document/set-schedules/camera.ts";
import { recorderTb } from "../src/document/set-schedules/storage.ts";
import { recorderShortfallText } from "../src/document/recorder-storage.ts";
import { endOfSale, endOfSaleText, PTZ_HINT } from "../src/document/end-of-sale.ts";
import { CAMERAS, MOUNTS } from "../src/document/typical-gen/camera-catalog.ts";
import { BUILTIN_IPRO_CAMERAS } from "../src/document/typicals-builtin-cameras.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { INDOOR_TWINS } from "../src/document/camera-indoor-twin.ts";
import { planMarksRows } from "../src/agent/plan-marks-cli.ts";
import { edcCameraColor } from "../src/sheet/figures-edc.ts";
import { ownersSwitch } from "../src/document/land-all.ts";
import { closetsOf, equipmentOf } from "../src/document/links/index.ts";
import { endText, OWNER_PORT } from "../src/document/links/resolve.ts";
import { openJob } from "../src/agent/session.ts";

/**
 * Fixes 29 (KAL-612): the gaps blind test set 2 found on Lehmann School (job 03) and Drinq Linq (job 04).
 * Each test names the gap it closes.
 */

let root = "";
let school: PlotDocument;
const JOB = "School";

async function plot(...argv: string[]): Promise<Record<string, unknown>> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(reply.error);
  return reply.result as Record<string, unknown>;
}

async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} did not refuse`);
  return reply.error;
}

/** A fresh copy of the sample school under its own job name. */
function fresh(name: string): string {
  mkdirSync(path.join(root, name), { recursive: true });
  saveNewPlot({ document: school, path: path.join(root, name, `${name}.plt`) });
  return name;
}

type Box = { slot: string; tag: string; kind: string; model: string; description: string; by: string; where: string };
const boxes = async (job: string, closet = "MDF"): Promise<Box[]> => ((await plot("gear", "list", job, closet)).closets as { boxes: Box[] }[])[0]!.boxes;

// The checks that run plot commands open and save the whole sample school on each one: up to 3.4 s alone,
// past 5 s beside other files on GitHub (PR 912). Each of them has its own 30 s.
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-fixes-29-"));
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  fresh(JOB);
  // The sample school takes 7 s to build when no file before this one built it (scripts/demo/sample-cache.ts).
}, 60_000);

afterAll(() => {
  if (root) rmSync(root, { recursive: true, force: true });
});

describe("item 1: the owner's existing gear names no made-up model (job 03 bug 1)", () => {
  it("draws the owner's switch, PDU and UPS with no maker or part number", () => {
    for (const eq of [GEAR.PDU!, GEAR.UPS!]) {
      const owners = unnamedOwners(eq);
      expect([owners.maker, owners.partNumber]).toEqual(["", ""]);
      expect(owners.description).toMatch(/^Owner's existing .*field verify$/);
      expect(owners.size).toEqual(eq.size);
    }
    // Any other box is left as it is.
    expect(unnamedOwners(GEAR.NVRSFL!)).toBe(GEAR.NVRSFL!);
  });

  it("prints Owner's gear in the owner's existing rack, and Plot's sized pick in a new rack by others", async () => {
    const job = fresh("Owners");
    expect((await boxes(job)).find((b) => b.tag === "UPS-1")!.model).toBe("SMX2000LVUS");
    await plot("closet", "wall", job, "MDF", "--network", "others", "--rack", "existing");
    const list = await boxes(job);
    for (const kind of ["networkSwitch", "pdu", "ups"]) {
      const box = list.find((b) => b.kind === kind)!;
      expect([box.model, box.by], kind).toEqual(["", "others"]);
      expect(box.description, kind).toMatch(/^Owner's existing/);
    }
    // A model he names still wins.
    await plot("gear", "set", job, "MDF", "UPS-1", "--model", "SMT3000RM2U");
    expect((await boxes(job)).find((b) => b.tag === "UPS-1")!.model).toBe("SMT3000RM2U");
  }, 30_000);
});

describe("item 2: land-all leaves the owner's switch ports to the owner (job 03 bug 2)", () => {
  it("lands on the owner's switch in the owner's rack with no port, and the cable reads port by owner IT", async () => {
    const job = fresh("Ports");
    const mdfOf = (doc: PlotDocument) => closetsOf(doc).find((closet) => closet.name.startsWith("MDF"))!;
    // A rack Plot sizes with Schneider's "SW (By Others)" still numbers its ports.
    expect(ownersSwitch(school, mdfOf(school))).toBe(false);
    await plot("closet", "wall", job, "MDF", "--network", "others", "--rack", "existing");
    const doc = openJob(root, job).document;
    expect(ownersSwitch(doc, mdfOf(doc))).toBe(true);
    // A cable on a by-others switch with no port reads the owner's words; on Plot's own switch it still asks for one.
    const sw = equipmentOf(doc).find((eq) => eq.kind === "switch")!;
    const lists = (byOthers: boolean) => ({ ...doc, equipment: equipmentOf(doc).map((eq) => (eq.id === sw.id ? { ...eq, byOthers } : eq)) });
    expect(endText(lists(true) as never, { kind: "port", equipmentId: sw.id, port: "" })).toBe(`${sw.name}, port by owner IT`);
    expect(endText(lists(false) as never, { kind: "port", equipmentId: sw.id, port: "" })).toBe(`${sw.name}, port not chosen`);
    expect(OWNER_PORT).toBe("port by owner IT");
  }, 30_000);
});

describe("item 3: a store's rooms are indoors (job 04 bug 1)", () => {
  it("prints Indoor for Drinq Linq's retail, bar and cellar spots, and weather words still win", () => {
    for (const where of ["Retail Area", "Bar Seating Area", "Wine Cellar Display", "Stock Room"]) expect(inOutWord(where, true), where).toBe("Indoor");
    expect(inOutWord("Exterior - Parking Lot", false)).toBe("Outdoor");
    // The S4556L inside takes the indoor recessed fisheye, P13 (and the S4556LA P14).
    expect(INDOOR_TWINS["block-ip-s4556"]).toEqual({ outdoorId: "lib-camera-ip-p2", indoorCode: "P13" });
    expect(INDOOR_TWINS["block-ip-s4556la"]).toEqual({ outdoorId: "lib-camera-ip-p7", indoorCode: "P14" });
  });
});

describe("item 4: the recorders hold less than the cameras record (job 04 bug 2)", () => {
  it("reads each recorder's size from its words, the usable figure first", () => {
    expect(recorderTb(`${GEAR.NVRSFL!.partNumber} ${GEAR.NVRSFL!.description}`)).toBe(20);
    expect(recorderTb(`${GEAR.NVRRL!.partNumber} ${GEAR.NVRRL!.description}`)).toBe(32);
    expect(recorderTb("Network Video Recorder (model per the camera schedule)")).toBeNull();
  });

  it("names the gap, the recorder and the two ways out", () => {
    const text = recorderShortfallText({ needTb: 21.478, holdsTb: 20, recorders: [{ tag: "NVR-1", closet: "MDF (Utility)", model: "NVR-SFL-1-20TB-V8" }] });
    expect(text).toBe('The cameras record 21.48 TB and NVR-1 (NVR-SFL-1-20TB-V8) holds 20 TB. Pick a larger recorder (plot gear set <job> "MDF (Utility)" NVR-1 --model NVRRL (32 TB usable)), or record fewer days with device set --recordDays.');
    const shelf = recorderShortfallText({ needTb: 21.478, holdsTb: 20, recorders: [{ tag: "NVR-1", closet: "MDF (Utility)", model: "NVR-SFL-1-20TB-V8", shelf: true }] });
    expect(shelf).toContain('plot gear hide <job> "MDF (Utility)" NVR-1 puts the rack NVR back, then plot gear set');
  });
});

describe("item 5: a rack NVR swaps to the shelf recorder, and says so (job 04 bugs 3 and 4)", () => {
  it("gear set takes Plot's own shelf NVR in the rack NVR's place, and gear hide puts the rack one back", async () => {
    const job = fresh("Recorder");
    const reply = await plot("gear", "set", job, "MDF", "NVR-1", "--model", "NVR-SFL-1-20TB-V8");
    expect(reply.note).toMatch(new RegExp(`^NVR-1 is now the NVR-SFL-1-20TB-V8, on a wall shelf\\. The rack NVR is off\\. To put it back, take this one out: plot gear hide ${job} "MDF[^"]*" NVR-1\\.$`));
    const nvr = (await boxes(job)).filter((b) => b.kind === "nvr");
    expect(nvr.map((b) => [b.tag, b.model, b.where])).toEqual([["NVR-1", "NVR-SFL-1-20TB-V8", "wall"]]);
    // A rack model on the shelf recorder says how to get the rack one back.
    expect(await refused("gear", "set", job, "MDF", "NVR-1", "--model", "NVRRL")).toMatch(/take this one out \(plot gear hide <job> "MDF[^"]*" NVR-1\): the rack NVR comes back/);
    await plot("gear", "hide", job, "MDF", "NVR-1");
    expect((await boxes(job)).filter((b) => b.kind === "nvr").map((b) => b.where)).toEqual(["rack"]);
  }, 30_000);

  it("gear add NVRSFL says the rack NVR is off", async () => {
    const job = fresh("Recorder add");
    const reply = await plot("gear", "add", job, "MDF", "NVRSFL");
    expect(reply.note).toMatch(/^NVR-1 is now the NVR-SFL-1-20TB-V8, on a wall shelf\. The rack NVR is off\./);
    // A box that is no recorder adds with no note.
    expect((await plot("gear", "add", job, "MDF", "FE")).note).toBeUndefined();
  }, 30_000);
});

describe("item 6: purge and schedule show (job 04 bugs 5 and 6)", () => {
  it("purges a library Typical a Block's default alone holds, and the Block's next Device copies it in again", async () => {
    const job = fresh("Purge");
    await plot("device", "add", job, "--block", "CD53-E", "--sheet", "B01", "--at", "10,10", "--tag", "C-1-90");
    await plot("device", "delete", job, "C-1-90");
    const dry = (await plot("job", "purge", job, "--all", "--dry-run")) as { unused: { typicals?: { name: string }[] } };
    expect(dry.unused.typicals?.map((item) => item.name)).toEqual([expect.stringMatching(/^N\d+ /)]);
    await plot("job", "purge", job, "--all");
    await plot("device", "add", job, "--block", "CD53-E", "--sheet", "B01", "--at", "10,10", "--tag", "C-1-90");
    const listed = (await plot("device", "list", job)) as unknown;
    const all = (Array.isArray(listed) ? listed : (listed as { devices: unknown[] }).devices) as { device: string; typical: string | null }[];
    const device = all.find((one) => one.device === "C-1-90")!;
    expect(device.typical).toMatch(/^N\d+$/);
  }, 30_000);

  it("lists rows in the sort the printed page uses", async () => {
    const job = fresh("Sorted");
    await plot("schedule", "columns", job, "patching", "--sort", "Tag", "--desc");
    const rows = ((await plot("schedule", "show", job, "patching")) as { rows: { group?: string; cells: Record<string, string> }[] }).rows;
    for (const group of new Set(rows.map((row) => row.group ?? ""))) {
      const tags = rows.filter((row) => (row.group ?? "") === group).map((row) => row.cells.Tag!);
      expect(tags, group).toEqual([...tags].sort((a, b) => b.localeCompare(a, "en", { numeric: true })));
    }
  }, 30_000);
});

describe("item 7: old markers baked into a picture plan (job 03 gap 7)", () => {
  it("points the Plan marks reply for a picture at the wipeout", async () => {
    const pictures = school.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.viewport.underlay && sheet.viewport.underlay.source.kind !== "pdf");
    expect(pictures.length).toBeGreaterThan(0);
    const rows = await planMarksRows(pictures, "School");
    expect(rows[0]!.note).toContain('plot shape wipeout "School"');
  }, 30_000);
});

describe("items 8, 9 and 11: the i-PRO U line, the pendant and the square box", () => {
  const library = builtinTypicalsLibrary().typicals;
  const byCode = (code: string) => BUILTIN_IPRO_CAMERAS.find((typical) => typicalCode(typical) === code)!;

  it("knows the U2140LA, U25501-F3L and U15501-V3L from i-PRO's data sheets, each with its own color", () => {
    expect(CAMERAS["WV-U2140LA"]).toMatchObject({ form: "miniDome", power: "802.3af Class 2, 5.3 W" });
    expect(CAMERAS["WV-U25501-F3L"]).toMatchObject({ form: "miniDome", exterior: true });
    expect(CAMERAS["WV-U15501-V3L"]).toMatchObject({ form: "bullet", exterior: true });
    expect(edcCameraColor("WV-U2140LA", false)).not.toBe(edcCameraColor("WV-U25501-F3L", true));
    expect(byCode("N43").parts.map((row) => row.partNumber)).toContain("WV-U2140LA");
    expect(byCode("N44").parts.map((row) => row.partNumber)).toContain("WV-U25501-F3L");
    expect(byCode("Q15").parts.map((row) => row.partNumber)).toContain("WV-U15501-V3L");
  });

  it("hangs the U85402-V2L on i-PRO's pendant bracket and shroud with a drop pipe (R27)", () => {
    expect(MOUNTS["WV-QCL101-W"]).toBeDefined();
    expect(MOUNTS["WV-QSR507F1-W"]).toBeDefined();
    const parts = byCode("R27").parts;
    expect(parts.map((row) => row.partNumber)).toEqual(expect.arrayContaining(["WV-U85402-V2L", "WV-QCL101-W", "WV-QSR507F1-W"]));
    const pipe = parts.find((row) => row.description.startsWith("Drop Pipe"))!;
    expect([pipe.maker, pipe.partNumber, pipe.description]).toEqual(["", "", "Drop Pipe, 1-1/2\" NPT, cut to length on site, 1.5 m (59\") max"]);
  });

  it("buys Verkada's square junction box under the arm-mount domes, as EDC's Lehmann calculator does", () => {
    for (const code of ["N20", "N24", "N39"]) {
      const typical = library.find((one) => one.id === `lib-camera-vk-${code.toLowerCase()}`)!;
      expect(typical.parts.map((row) => row.partNumber), code).toContain("ACC-MNT-SJBOX-1");
    }
  });

  it("block find offers the library Typical and the block add step for a camera with no Block", async () => {
    const found = (await plot("block", "find", JOB, "U15501")) as { library?: { code: string }[]; hint: string };
    expect(found.library?.map((one) => one.code)).toContain("Q15");
    expect(found.hint).toContain("--typical Q15");
  }, 30_000);
});

describe("item 10: older Verkada models and PTZs say so on device add (job 03 gap 2)", () => {
  it("names the model Verkada sells in place of an end-of-sale one", async () => {
    expect(endOfSale("CD52-E")).toEqual({ model: "CD52-E", lastOrder: "July 31, 2025", next: "CD53-E" });
    expect(endOfSale("Verkada CH52-E")?.next).toBe("CH53-E");
    expect(endOfSale("CD53-E")).toBeNull();
    const job = fresh("Older");
    const old = await plot("device", "add", job, "--block", "CD52-E", "--sheet", "B01", "--at", "10,10");
    expect(old.olderModels).toEqual([endOfSaleText(endOfSale("CD52-E")!)]);
    const current = await plot("device", "add", job, "--block", "CD53-E", "--sheet", "B01", "--at", "11,10");
    expect(current.olderModels).toBeUndefined();
    expect(current.ptz).toBeUndefined();
    expect((await plot("device", "add", job, "--block", "CP52-E", "--sheet", "B01", "--at", "12,10")).ptz).toBe(PTZ_HINT);
  }, 30_000);
});
