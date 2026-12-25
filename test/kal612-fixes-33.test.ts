import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, rgb } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets } from "../src/document/sheet.ts";
import { catalogMegapixels, resolutionOf } from "../src/document/set-schedules/storage.ts";
import { printedPlanColor } from "../src/document/wipeout.ts";
import { underlayDisplayOf } from "../src/document/underlay-display.ts";
import { injectorForCamera } from "../src/document/wall-fields/poe-injectors.ts";
import { BUILTIN_VERKADA_CAMERAS } from "../src/document/typicals-builtin-cameras.ts";
import { typicalCamera } from "../src/document/view-cone-resolve.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Fixes 33 (KAL-612): items 10 to 15 of blind test set 2, round 2 (Lehmann School, job 03; Drinq Linq, job 04).
 * Each test names the gap it closes.
 */

const { ok, fails, root } = useJob();

type Box = { tag: string; kind: string; model: string; where: string };
const boxes = async (closet = "MDF"): Promise<Box[]> => ((await ok("gear", "list", JOB, closet)).closets as { boxes: Box[] }[])[0]!.boxes;

/** A one-closet i-PRO job: six U2140LA domes homed to the MDF (more than four, so not the small 4U fill). */
async function iproCloset(): Promise<void> {
  await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await ok("block", "add", JOB, "--name", "i-PRO WV-U2140LA", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N43");
  for (const at of ["10,10", "12,10", "14,10", "10,12", "12,12", "14,12"]) await ok("device", "add", JOB, "--block", "i-PRO WV-U2140LA", "--sheet", "B01", "--at", at);
}

describe("item 10: a shelf NVR takes no rack kit or rack UPS (job 04 gap 2)", () => {
  it("hangs the switch on the wall with EDC's 1500 VA UPS on a shelf, as Drinq Linq's calculator buys", async () => {
    await iproCloset();
    expect((await boxes()).some((b) => b.kind === "rack")).toBe(true);
    await ok("gear", "set", JOB, "MDF", "NVR-1", "--model", "NVR-SFL-1-20TB-V8");
    const list = await boxes();
    expect(list.filter((b) => ["rack", "cableManager", "pdu"].includes(b.kind))).toEqual([]);
    // gear list names the part G01 and the BOM print: Drinq Linq's i-PRO calculator 3.4 Bill of Materials C13 buys LENSUPS1500a (owner OK 2026-12-02).
    expect(list.find((b) => b.kind === "ups")).toMatchObject({ tag: "UPS-1", model: "LENSUPS1500a", where: "wall" });
    expect(list.find((b) => b.kind === "networkSwitch")?.where).toBe("wall");
    expect(list.find((b) => b.kind === "nvr")).toMatchObject({ model: "NVR-SFL-1-20TB-V8", where: "wall" });
  }, 60_000);

  it("brings the rack back when you pick one, or add a rack box", async () => {
    await iproCloset();
    await ok("gear", "set", JOB, "MDF", "NVR-1", "--model", "NVR-SFL-1-20TB-V8");
    await ok("gear", "add", JOB, "MDF", "FE");
    expect((await boxes()).filter((b) => b.kind === "rack" || b.kind === "pdu").length).toBe(2);
    await ok("undo", JOB);
    await ok("closet", "wall", JOB, "MDF", "--rack", "12");
    const list = await boxes();
    expect(list.some((b) => b.kind === "rack")).toBe(true);
    expect(list.find((b) => b.kind === "ups")?.model).not.toBe("LENSUPS1500");
    expect(list.find((b) => b.kind === "ups")?.model).not.toBe("LENSUPS1500a");
  }, 60_000);
});

describe("item 11: the storage table reads a 4MP camera as 4M (job 04 bug 2)", () => {
  it("takes the megapixels from the catalog words, checked against i-PRO's data sheets", () => {
    expect(catalogMegapixels("i-PRO WV-U2140LA")).toBe(4);
    expect(catalogMegapixels("i-PRO WV-U25501-F3L")).toBe(5);
    expect(catalogMegapixels("i-PRO WV-U15501-V3L")).toBe(5);
    expect(catalogMegapixels("WV-U85402-V2L")).toBe(4);
    expect(resolutionOf({ hfovDeg: 100, hPixels: 2688, layout: "single" }, 4)).toBe("4M");
    expect(resolutionOf({ hfovDeg: 96, hPixels: 2560, layout: "single" }, 5)).toBe("5M");
    expect(resolutionOf({ hfovDeg: 100, hPixels: 2688, layout: "single" })).toBe("5M");
  });

  it("prints 4M for the U2140LA at the calculator's 5M rate, the nearest row above it", async () => {
    await iproCloset();
    const table = await ok("schedule", "show", JOB, "storage");
    const row = (table.groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((g) => g.rows).find((r) => r.cells.Camera === "i-PRO WV-U2140LA")!;
    expect(row.cells).toMatchObject({ Qty: "6", Resolution: "4M", "Data Rate (Kbps)": "3010" });
  }, 60_000);
});

describe("item 12: device add --dry-run gives the old-model and PTZ hints (job 03 bug 2)", () => {
  it("names the model Verkada sells now, and writes nothing", async () => {
    const before = readFileSync(path.join(root(), FILE), "utf8");
    const dry = await ok("device", "add", JOB, "--block", "CD52-E", "--sheet", "B01", "--at", "20,20", "--dry-run");
    expect(dry.dryRun).toBe(true);
    expect(dry.olderModels).toEqual([expect.stringMatching(/CD52-E.*CD53-E/)]);
    expect(readFileSync(path.join(root(), FILE), "utf8")).toBe(before);
  }, 60_000);

  it("gives the PTZ hint before the write too", async () => {
    const dry = await ok("device", "add", JOB, "--block", "CP52-E", "--sheet", "B01", "--at", "20,20", "--dry-run");
    expect(dry.ptz).toMatch(/records only where it points/);
  }, 60_000);
});

describe("item 13: a camera Typical's note names the injector the closet buys (job 03 bug 4)", () => {
  it("R13 names the 60 W high-surge injector the MDF hangs for an outdoor CH53-E", () => {
    const r13 = BUILTIN_VERKADA_CAMERAS.find((t) => typicalCode(t as never) === "R13")!;
    expect(r13.notes.join(" ")).toContain("ACC-POE-60WHS-NA");
    expect(injectorForCamera("CH53-E").partNumber).toBe("ACC-POE-60WHS-NA");
  });

  it("every Verkada library Typical whose note names an injector names the one Plot hangs for its camera", () => {
    const named = BUILTIN_VERKADA_CAMERAS.flatMap((t) => {
      const part = /ACC-POE-[\w-]+/.exec(t.notes.join(" "))?.[0];
      const model = typicalCamera(t)?.product.replace(/^Verkada\s+/i, "").trim();
      return part && model ? [[typicalCode(t as never), part, injectorForCamera(model).partNumber]] : [];
    });
    expect(named.length).toBeGreaterThan(2);
    for (const [code, part, hung] of named) expect(part, code).toBe(hung);
  });
});

describe("item 15: the dome on an outside corner buys the square box (job 03 gap 3)", () => {
  it("ships N5 with ACC-MNT-SJBOX-1, as Lehmann bought it; the multisensor corners keep none", () => {
    const parts = (code: string) => BUILTIN_VERKADA_CAMERAS.find((t) => typicalCode(t as never) === code)!.parts.map((p) => p.partNumber);
    expect(parts("N5")).toEqual(expect.arrayContaining(["CD63-E", "ACC-MNT-CORNER-1", "ACC-MNT-ARM-1", "ACC-MNT-PEND-1", "ACC-MNT-SJBOX-1"]));
    expect(parts("R13")).not.toContain("ACC-MNT-SJBOX-1");
  });

  it("passes the checker on a Device", async () => {
    await ok("device", "add", JOB, "--block", "CD63-E", "--sheet", "B01", "--at", "20,20", "--typical", "N5");
    expect((await ok("check", JOB, "N5")).failing).toEqual([]);
  }, 60_000);
});

const GREEN = [60, 140, 60] as const;
const MARK = [230, 200, 0] as const;
const hex = (c: readonly number[]) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const near = (got: string, want: string, slack = 3) => {
  const a = [1, 3, 5].map((i) => Number.parseInt(got.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => Number.parseInt(want.slice(i, i + 2), 16));
  a.forEach((v, i) => expect(Math.abs(v - b[i]!), `${got} vs ${want}`).toBeLessThanOrEqual(slack));
};

/** A PDF aerial: one page of green with a yellow square mark in its middle, as a survey report's aerial page. */
async function aerialPdf(file: string): Promise<void> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([600, 400]);
  page.drawRectangle({ x: 0, y: 0, width: 600, height: 400, color: rgb(GREEN[0] / 255, GREEN[1] / 255, GREEN[2] / 255) });
  page.drawRectangle({ x: 270, y: 170, width: 60, height: 60, color: rgb(MARK[0] / 255, MARK[1] / 255, MARK[2] / 255) });
  writeFileSync(file, await pdf.save());
}

const b01 = () => allSheets(readPlot(path.join(root(), FILE)).document as never).find((s) => s.id === "B01" || s.id === "B1")!;
const wipeColor = () => (b01().shapes.filter((s) => s.wipeout).at(-1)!.fill as { color: string }).color;

describe("item 14: a Wipeout takes a PDF aerial's own color, at the plan's fade (job 03 bug 1)", () => {
  it("tones a color read off the plan the way Issue prints the plan", () => {
    expect(printedPlanColor({ tone: "color", opacity: 1 }, "pdf", "#3c8c3c")).toBe("#3c8c3c");
    // Faded lifts black to Underlay Gray at 55%, as a wall patch on a faded PDF prints (tonedBlack).
    expect(printedPlanColor({ tone: "faded", opacity: 1 }, "pdf", "#000000")).toBe("#b6bac2");
    expect(printedPlanColor({ tone: "faded", opacity: 1 }, "pdf", "#ffffff")).toBe("#ffffff");
    expect(printedPlanColor({ tone: "color", opacity: 0.5 }, "image", "#ff0000")).toBe("#ff8080");
  });

  it("reads the PDF page round the box, and prints it faded as the plan is", async () => {
    const file = path.join(root(), "aerial.pdf");
    await aerialPdf(file);
    const box = (await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit")).plan.box;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const at = `${cx - box.w * 0.06},${cy - box.h * 0.09},${box.w * 0.12},${box.h * 0.18}`;
    // A PDF plan still takes paper unless you ask for its color.
    await ok("shape", "wipeout", JOB, "B01", "--box", at);
    expect(wipeColor()).toBe("#ffffff");
    // Whatever tone Plot measured for the page (a green page reads as a photo), the patch prints at it.
    await ok("shape", "wipeout", JOB, "B01", "--box", at, "--color", "plan");
    near(wipeColor(), printedPlanColor(underlayDisplayOf(b01().viewport.underlay), "pdf", hex(GREEN)));
    await ok("sheet", "display", JOB, "B01", "--tone", "faded");
    await ok("shape", "wipeout", JOB, "B01", "--box", at, "--color", "plan");
    const faded = printedPlanColor(underlayDisplayOf(b01().viewport.underlay), "pdf", hex(GREEN));
    expect(faded).not.toBe(hex(GREEN));
    near(wipeColor(), faded);
    await ok("sheet", "display", JOB, "B01", "--tone", "color");
    await ok("shape", "wipeout", JOB, "B01", "--box", at, "--color", "plan");
    near(wipeColor(), hex(GREEN));
    // --pick takes the plan's color at one point: here, inside the mark.
    await ok("shape", "wipeout", JOB, "B01", "--box", at, "--pick", `${cx},${cy}`);
    near(wipeColor(), hex(MARK));
  }, 60_000);

  it("refuses --pick off the plan, or with a hex color", async () => {
    const file = path.join(root(), "aerial.pdf");
    await aerialPdf(file);
    const box = (await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit")).plan.box;
    expect((await fails("shape", "wipeout", JOB, "B01", "--box", `${box.x + 1},${box.y + 1},1,1`, "--pick", `${box.x - 5},${box.y - 5}`)).error).toMatch(/off the floor plan/);
    expect((await fails("shape", "wipeout", JOB, "B01", "--box", `${box.x + 1},${box.y + 1},1,1`, "--pick", `${box.x + 2},${box.y + 2}`, "--color", "87836c")).error).toMatch(/--pick reads the plan's color/);
  }, 60_000);
});
