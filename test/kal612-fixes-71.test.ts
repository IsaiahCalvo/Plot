import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { marksOf, shxLinesOf } from "../src/agent/plan-marks.ts";
import { graphicScaleOf } from "../src/document/graphic-scale.ts";
import { unionArea } from "../src/document/camera-area.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { classWords, poeShortText, wattsGiven } from "../src/document/wall-fields/poe-ratings.ts";

/**
 * KAL-612 fixes 71: blind test 5 job 01, Red Bank Marine Park (Verkada CH63-E cameras on new park poles), items 1 to 5
 * of round-1-summary.md "Outdoor cameras". Each test names the item it closes.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-71-"));
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
beforeAll(() => void setNightlyForRun(true));
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const bom = async (job: string) => rowsOf(await ok("schedule", "show", job, "bom"));
const boxes = async (job: string, closet: string) => (await ok("gear", "list", job, closet)).closets[0].boxes as { slot: string; tag: string; kind: string; model: string; maker: string }[];
const issues = async (job: string): Promise<string[]> => {
  const check = await ok("job", "check", job);
  return check.checks.issue?.failing ?? [];
};

describe("the part's power class against its camera's (item 1)", () => {
  it("reads watts a port from the maker's part, else from its words", () => {
    expect(wattsGiven({ partNumber: "NETWAYSP8WP", description: "", label: "", kind: "networkSwitch" })).toBe(30);
    expect(wattsGiven({ partNumber: "ALT-NETWAYSP8X", description: "", label: "", kind: "networkSwitch" })).toBe(30);
    expect(wattsGiven({ partNumber: "ALT-NETWAY5BTQ", description: "", label: "", kind: "networkSwitch" })).toBe(90);
    expect(wattsGiven({ partNumber: "NETWAYSP8BTWPX", description: "", label: "", kind: "networkSwitch" }, 2)).toBe(90);
    expect(wattsGiven({ partNumber: "NETWAYSP8BTWPX", description: "", label: "", kind: "networkSwitch" }, 6)).toBe(30);
    expect(wattsGiven({ partNumber: "DTK-MRJPOE", description: "", label: "", kind: "surge" })).toBe(144);
    expect(wattsGiven({ partNumber: "X-1", description: "Hardened PoE+ Switch", label: "", kind: "networkSwitch" })).toBe(30);
    expect(wattsGiven({ partNumber: "X-2", description: "802.3bt PoE switch", label: "", kind: "networkSwitch" })).toBe(60);
    expect(wattsGiven({ partNumber: "X-3", description: "Switch", label: "", kind: "networkSwitch" })).toBeUndefined();
    expect(classWords(60)).toBe("802.3bt (60 W)");
    expect(classWords(30)).toBe("802.3at (30 W)");
  });

  it("says who is short and the part and command that fix it", () => {
    const text = poeShortText({ closet: "Camera Enclosure (At the cabinet)", tag: "SW-ENC", part: "Altronix NETWAYSP8WP", kind: "switch", gives: 30, needs: 60, cameras: ["C-1-01", "C-1-02"] });
    expect(text).toBe('C-1-01, C-1-02 need 802.3bt (60 W) power, but SW-ENC in Camera Enclosure (Altronix NETWAYSP8WP) gives 802.3at (30 W) a port. Use an 802.3bt switch, such as Altronix\'s NetWay5BTQ board (four 90 W ports): plot gear set <job> "Camera Enclosure" "SW-ENC" --model NETWAY5BTQ.');
  });
});

describe("words an AutoCAD bid set draws as lines (item 5)", () => {
  const shx = (contents: string, rect: number[]) => ({ subtype: "Square", titleObj: { str: "AutoCAD SHX Text" }, contentsObj: { str: contents }, rect, hasAppearance: false }) as never;
  // A page 792 pt tall: pdf.js's view transform flips y.
  const vt = [1, 0, 0, -1, 0, 792];

  it("reads each SHX note as a run of words, and keeps them out of the marks", () => {
    const lines = shxLinesOf([shx("CAMERA POLE", [100, 700, 160, 708])], vt);
    expect(lines).toEqual([{ text: "CAMERA POLE", x: 100, y: 92, w: 60, size: 8, cx: 130, cy: 88, shx: true }]);
    expect(marksOf([shx("CAMERA POLE", [100, 700, 160, 708])], vt)).toEqual([]);
  });

  it("reads 1 inch = 40 ft off a graphic scale bar's numbers", () => {
    // Red Bank's layout page: 0, 20, 40, 80 on one baseline, 80 ft over 143.5 pt; the left 40 sits before the 0.
    const at = (text: string, cx: number, cy = 515) => ({ text, cx, cy, size: 6 });
    const words = [{ text: "GRAPHIC SCALE", cx: 990, cy: 495, size: 8 }, at("40", 900), at("0", 935.9), at("20", 971.8), at("40", 1007.6), at("80", 1079.4)];
    expect(graphicScaleOf(words)).toBeCloseTo(1 / 480, 8);
    expect(graphicScaleOf(words.filter((one) => one.text !== "GRAPHIC SCALE"))).toBeNull();
    // Numbers that do not fall in a line are a table, not a bar.
    expect(graphicScaleOf([...words.slice(0, 4), at("80", 1300)])).toBeNull();
  });
});

describe("a multisensor's floor (item 4)", () => {
  it("counts the overlap of its heads once", () => {
    const square = (x: number) => [{ xIn: x, yIn: 0 }, { xIn: x + 10, yIn: 0 }, { xIn: x + 10, yIn: 10 }, { xIn: x, yIn: 10 }];
    expect(unionArea([square(0)])).toBe(100);
    expect(unionArea([square(0), square(5)])).toBeGreaterThan(145);
    expect(unionArea([square(0), square(5)])).toBeLessThan(155);
  });
});

describe("an outdoor enclosure for pole multisensors (items 1 and 2)", () => {
  const JOB = "Park";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
    await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
    await ok("sheet", "scale", JOB, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "Camera Enclosure", "--kind", "outdoor", "--room", "At the cabinet");
    await ok("closet", "spot", JOB, "Camera Enclosure", "--sheet", "B01", "--at", "20,12");
    await ok("device", "add", JOB, "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "17,8", "--at", "22,6", "--at", "18,14");
  }, 180_000);

  it("buys a WP3 NEMA 4 box and 802.3bt switch boards, never a TBD part", async () => {
    const all = await boxes(JOB, "Camera Enclosure");
    expect(all.filter((box) => box.kind === "outdoorEnclosure").map((box) => box.model)).toEqual(["ALT-WP3"]);
    const switches = all.filter((box) => box.kind === "networkSwitch");
    expect(switches.length).toBeGreaterThan(0);
    expect(new Set(switches.map((box) => box.model))).toEqual(new Set(["ALT-NETWAY5BTQ"]));
    const rows = await bom(JOB);
    expect(rows.find((row) => row["Part Number"] === "ALT-WP3")?.Manufacturer).toBe("Altronix");
    expect(rows.find((row) => row["Part Number"] === "ALT-NETWAY5BTQ")).toBeDefined();
    expect(rows.filter((row) => row["Part Number"] === "TBD" && /switch|enclosure|nema/i.test(row.Description ?? ""))).toEqual([]);
    expect((await issues(JOB)).filter((text) => /802\.3bt/.test(text))).toEqual([]);
  }, 120_000);

  it("fails job check when a PoE+ switch feeds them, naming the fix", async () => {
    const tag = (await boxes(JOB, "Camera Enclosure")).find((box) => box.kind === "networkSwitch")!.tag;
    await ok("gear", "set", JOB, "Camera Enclosure", tag, "--model", "NETWAYSP8WP");
    const short = (await issues(JOB)).filter((text) => /802\.3bt/.test(text));
    expect(short).toHaveLength(1);
    expect(short[0]).toMatch(/need 802\.3bt \(60 W\) power, but .* gives 802\.3at \(30 W\) a port\. Use an 802\.3bt switch/);
    expect(short[0]).toContain(`plot gear set <job> "Camera Enclosure" "${tag}" --model NETWAY5BTQ.`);
    await ok("undo", JOB);
    expect((await issues(JOB)).filter((text) => /802\.3bt/.test(text))).toEqual([]);
  }, 120_000);

  it("takes new words for a catalog box with no model, and keeps its part", async () => {
    const tag = (await boxes(JOB, "Camera Enclosure")).find((box) => box.kind === "networkSwitch")!.tag;
    await ok("gear", "set", JOB, "Camera Enclosure", tag, "--description", "Hardened 802.3bt PoE Switch Board");
    const after = (await boxes(JOB, "Camera Enclosure")).find((box) => box.tag === tag)!;
    expect(after.model).toBe("ALT-NETWAY5BTQ");
    expect((await bom(JOB)).find((row) => row.Description === "Hardened 802.3bt PoE Switch Board")).toMatchObject({ Manufacturer: "Altronix", "Part Number": "ALT-NETWAY5BTQ" });
    await ok("undo", JOB);
    // A new maker is a new part: it still takes --model.
    expect((await run("gear", "set", JOB, "Camera Enclosure", tag, "--maker", "NVT")).error).toMatch(/give --model/);
  }, 120_000);
});

describe("an outdoor enclosure for PoE+ bullets (item 2)", () => {
  const JOB = "Lot";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
    await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
    await ok("sheet", "scale", JOB, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--kind", "outdoor", "--room", "At the panel");
    await ok("closet", "spot", JOB, "IDF", "--sheet", "B01", "--at", "4,4");
    await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--sheet", "B01", "--at", "8,8", "--at", "10,8");
  }, 180_000);

  it("buys the NetWaySP8WP, EDC's hardened PoE+ switch, and passes job check", async () => {
    const switches = (await boxes(JOB, "IDF")).filter((box) => box.kind === "networkSwitch");
    expect(switches.map((box) => box.model)).toEqual(["NETWAYSP8WP"]);
    expect((await issues(JOB)).filter((text) => /802\.3/.test(text))).toEqual([]);
  }, 120_000);
});

describe("camera coverage of an area (item 4)", () => {
  const JOB = "Park";
  it("gives each camera's floor, and the share of an area its cameras see", async () => {
    const all = await ok("camera", "coverage", JOB, "B01");
    expect(all.cameras.map((cam: any) => [cam.tag, cam.camera, cam.purpose, cam.heads])).toEqual([
      ["C-1-01", "Verkada CH63-E", "Observe", 4],
      ["C-1-02", "Verkada CH63-E", "Observe", 4],
      ["C-1-03", "Verkada CH63-E", "Observe", 4],
    ]);
    // Four heads at full reach cover a circle at most once.
    for (const cam of all.cameras) expect(cam.seesSqFt).toBeLessThanOrEqual(Math.PI * cam.reachFt ** 2 * 1.03);
    const area = await ok("camera", "coverage", JOB, "B01", "--area", "15,4 24,16", "--model", "CD63-E", "--height", "12");
    expect(area.area.coveredPercent).toBeGreaterThan(0);
    expect(area.area.coveredPercent).toBeLessThan(100);
    expect(area.takes.map((one: any) => one.product)).toEqual(["Verkada CH63-E", "CD63-E"]);
    expect(area.hint).toMatch(/^The cameras see \d+% of this area, about [\d,]+ sq ft\. The spot farthest from any view is \d+ ft out/);
    expect(area.hint).toMatch(/overlap and walls take more\.$/);
  }, 120_000);

  it("says plainly what it can't read", async () => {
    expect((await run("camera", "coverage", JOB, "B01", "--area", "10,2")).error).toMatch(/--area needs two corners/);
    expect((await run("camera", "coverage", JOB, "B01", "--model", "XYZ-9")).error).toMatch(/Plot has no field of view for XYZ-9/);
    expect((await run("camera", "coverage", JOB, "B01", "--height", "20")).error).toMatch(/--height goes with --model/);
  }, 120_000);
});

describe("a camera pole Block (item 3)", () => {
  const JOB = "Lot";
  it("says how to make one, then draws it, lists it in the Legend and buys the pole and its base", async () => {
    const found = await ok("block", "find", JOB, "pole");
    expect(found.hint).toMatch(/^No camera pole Block yet\. Make it with plot block add <job> --name "Camera pole" --figure cameraPole/);
    await ok("block", "add", JOB, "--name", "Camera pole", "--figure", "cameraPole", "--category", "Camera poles", "--prefix", "POLE");
    await ok("device", "add", JOB, "--block", "Camera pole", "--sheet", "B01", "--at", "8.35,8", "--at", "10.35,8");
    expect((await ok("block", "find", JOB, "pole")).hint).toBeUndefined();
    const rows = await bom(JOB);
    expect(rows.find((row) => row["Part Number"] === "SP-SM25XH")).toMatchObject({ Manufacturer: "StrongPoles", Qty: "2" });
    expect(rows.find((row) => row.Item === "Pole Base")).toMatchObject({ Qty: "2" });
    const front = await ok("front", "show", JOB);
    expect(JSON.stringify(front)).toContain('"block":"Camera pole"');
    expect((await issues(JOB)).filter((text) => /POLE-1/.test(text))).toEqual([]);
  }, 120_000);
});

describe("plan text on an AutoCAD page (item 5)", () => {
  it("reads the hidden SHX notes and the printed scale off the bar", async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([1224, 792]);
    const note = (text: string, x: number, y: number, w: number, h = 6) =>
      pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Square", Rect: [x, y, x + w, y + h], T: PDFString.of("AutoCAD SHX Text"), Contents: PDFString.of(text), F: 4 }));
    const refs = [note("GRAPHIC SCALE", 960, 294, 60, 8), note("40", 897, 274, 6), note("0", 934, 274, 4), note("20", 969, 274, 6), note("40", 1005, 274, 6), note("80", 1077, 274, 6), note("CAMERA POLE", 600, 400, 50)];
    page.node.set(PDFName.of("Annots"), pdf.context.obj(refs));
    const file = path.join(root, "shx.pdf");
    writeFileSync(file, await pdf.save());
    const text = await ok("plan", "text", file, "--page", "1");
    expect(text.printed).toBe("1\" = 40'-0\"");
    expect(text.printedFrom).toBe("the graphic scale bar's numbers");
    expect(text.note).toMatch(/^Page 1 draws its words as lines \(AutoCAD SHX fonts\), not as text\./);
    expect(text.lines.some((line: any) => line.text === "CAMERA POLE" && line.shx)).toBe(true);
  }, 120_000);
});
