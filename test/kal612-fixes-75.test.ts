import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { laborEstimate } from "../src/document/labor/estimate.ts";
import { legendItems } from "../src/document/front-layout-legend.ts";
import { pathwayDrawing } from "../src/document/pathway-scene.ts";
import { backboneRouteLabels } from "../src/document/set-schedules/cable.ts";
import { frontItems } from "../src/document/front-layout.ts";
import { readerMountHint } from "../src/document/door-hardware-words.ts";
import type { Pathway } from "../src/document/pathways.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";

/**
 * Blind test set 5 round 2 (KAL-612 fixes 75): job 03 Linde Keasbey (one fiber backbone on J-hooks between two new wall
 * racks) and job 04 Avon ES (five Verkada reader doors). /mnt/project-files/blind-test-5/round-2-summary.md, "Fiber and
 * reader doors"; each job's plot-result-2/gaps.md.
 */

const PLAN = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts", "demo", "demo-floor-plan.pdf");
let root = "";
const was = process.env.PLOT_NIGHTLY;
beforeAll(() => { process.env.PLOT_NIGHTLY = "1"; root = mkdtempSync(path.join(tmpdir(), "plot-f75-")); });
afterAll(() => {
  if (was === undefined) delete process.env.PLOT_NIGHTLY;
  else process.env.PLOT_NIGHTLY = was;
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 600)).toBe(true); return r.result; };
const doc = (job: string) => openJob(root, job).document;
const planSheet = (job: string) => doc(job).sections.flatMap((section) => section.sheets).find((sheet) => (sheet.pathways ?? []).length > 0)!;
const route = (kind: Pathway["kind"], size?: string): Pathway => ({ id: "p1", kind, points: [{ xIn: 1, yIn: 1 }, { xIn: 9, yIn: 1 }], layerId: "pathways", deviceIds: [], ...(size ? { size } : {}) }) as unknown as Pathway;
const words = (items: readonly { kind: string; text?: string }[]) => items.flatMap((item) => (item.kind === "text" && item.text ? [item.text] : []));

describe("item 4: the route prints its backbone's tag and length", () => {
  it("labels a J-hook route with the cable it carries, and a tray after its size", () => {
    expect(pathwayDrawing(route("jHooks"), 0.01).labels).toEqual([]);
    expect(pathwayDrawing(route("jHooks"), 0.01, [], false, [], undefined, undefined, "BB-01 N1, 260 FT").labels.map((label) => label.text)).toEqual(["BB-01 N1, 260 FT"]);
    expect(pathwayDrawing(route("tray", '12"'), 0.01, [], false, [], undefined, undefined, "BB-01 N1, 260 FT").labels.map((label) => label.text)).toEqual(['12" TRAY; BB-01 N1, 260 FT']);
  });

  it("keys the closets' gear in the Legend of a set with no Blocks", () => {
    const items = legendItems({ symbols: [], abbreviations: [], labeling: null, cables: [], typicals: [], pathways: ["jHooks"], closetGear: [{ words: "Wall Rack, 10U (EWR-10-17SD)", qty: 2 }] }, 0, 30, 20);
    expect(words(items)).toEqual(expect.arrayContaining(["Pathways", "Closet Equipment", "Wall Rack, 10U (EWR-10-17SD)", "2"]));
  });
});

describe("item 4 on a fiber job from the command line", () => {
  beforeAll(async () => {
    await ok("job", "new", "Fiber", "--name", "Fiber");
    await ok("sheet", "plan", "Fiber", "B01", "--file", PLAN, "--printed", "1/16\" = 1'-0\"");
    await ok("closet", "add", "Fiber", "--floor", "1", "--name", "IDF 1", "--wall", "existing", "--backbone", "none");
    await ok("closet", "add", "Fiber", "--floor", "1", "--name", "IDF 2", "--wall", "existing", "--backbone", "new");
    await ok("riser", "backbone", "edit", "Fiber", "--from", "IDF 2", "--to", "IDF 1", "--cables", "N1");
    await ok("closet", "spot", "Fiber", "IDF 1", "--sheet", "B01", "--at", "4,4");
    await ok("closet", "spot", "Fiber", "IDF 2", "--sheet", "B01", "--at", "20,12");
    await ok("pathway", "add", "Fiber", "--sheet", "B01", "--kind", "jHooks", "--points", "20,12 20,4 4,4", "--spacing", "5");
    await ok("closet", "wall", "Fiber", "IDF 1", "--network", "others", "--rack", "10");
    await ok("closet", "wall", "Fiber", "IDF 2", "--network", "others", "--rack", "10");
    await ok("gear", "set", "Fiber", "IDF 1", "RACK-1-01", "--by", "edc");
    await ok("gear", "set", "Fiber", "IDF 2", "RACK-1-02", "--by", "edc");
  }, 180_000);

  it("gives the route the Cable Schedule's tag and length", async () => {
    const shown = await ok("schedule", "show", "Fiber", "cable");
    const bb = shown.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells)).find((row: any) => row["Cable Tag"] === "BB-01");
    const plan = planSheet("Fiber");
    const labels = backboneRouteLabels(doc("Fiber") as never, plan.id);
    expect([...labels.values()]).toEqual([`BB-01 N1, ${bb.Length.toUpperCase()}`]);
  });

  it("prints no Rack Power total when no row carries a current", async () => {
    await ok("gear", "add", "Fiber", "IDF 1", "SW24", "--model", "C9200-24P", "--maker", "Cisco", "--description", "Catalyst 9200 24-Port PoE+ Switch, existing", "--units", "1");
    await ok("gear", "set", "Fiber", "IDF 1", "SW-1", "--by", "others");
    const rack = wallFieldSet(doc("Fiber") as never).columns.find((one) => one.kind === "rack" && one.title.includes("IDF 1"))!;
    const text = rack.column.drawing.prims.flatMap((p: any) => (p.t === "text" ? [p.s] : []));
    expect(text).toContain("Rack Power (120 VAC)");
    expect(text).toContain("Per maker");
    expect(text.some((one: string) => /^Total/.test(one) || /0\.00 A/.test(one))).toBe(false);
  });

  it("lists the racks, fiber enclosures and fiber panels on the Legend", () => {
    const d = doc("Fiber");
    const legend = d.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "legend")!;
    const text = words(frontItems(d as never, legend) as never);
    expect(text).toEqual(expect.arrayContaining(["Closet Equipment", "Wall Rack, 10U (EWR-10-17SD)", "Fiber Enclosure (5R1UD-S12)", "Fiber Adapter Panel (5FUHD-6QC)"]));
  });
});

describe("item 5: a reader's mount, and a door's side from its own words", () => {
  const qty = (job: string, rate: string) => laborEstimate(doc(job)).lines.filter((one) => one.rate === rate).reduce((sum, one) => sum + one.qty, 0);

  beforeAll(async () => {
    await ok("job", "new", "Doors", "--name", "Doors");
    await ok("device", "add", "Doors", "--block", "ACP", "--sheet", "B01", "--at", "10,10", "--model", "AC12");
  }, 120_000);

  it("names --wallType Mullion when nothing says how a reader mounts", async () => {
    const added = await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "2,2", "--location", "Office Door", "--typical", "library:A6");
    // The ready line names the job, not a literal <job> that does not paste (blind test set 9 round 4, owner OK 2026-12-02).
    expect(added.readerMount).toBe(readerMountHint(["CR-1-01"], "Doors"));
    expect(added.readerMount).toContain('plot device set "Doors" CR-1-01 --wallType Mullion');
    const checked = await ok("job", "check", "Doors");
    expect(checked.checks.readerMount.hint).toMatch(/^CR-1-01: Plot buys a backplate \(ACC-AD-BP\) for the reader/);
  });

  it("asks nothing once the mount is known, mullion or wall", async () => {
    const mullion = await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "4,2", "--location", "Lobby Door", "--wallType", "Mullion", "--typical", "library:A6");
    expect(mullion.readerMount).toBeUndefined();
    const brick = await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "6,2", "--location", "Gym Door", "--wallType", "Brick", "--typical", "library:A6");
    expect(brick.readerMount).toBeUndefined();
    await ok("device", "set", "Doors", "CR-1-01", "--wallType", "Mullion");
    expect((await ok("job", "check", "Doors")).checks.readerMount).toBeUndefined();
  });

  it("prices a door exterior when its Hardware words say so", async () => {
    const before = qty("Doors", "ac.side.exterior");
    await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "8,2", "--location", "Stair 4 door", "--hardware", "Exterior door, existing electric lock", "--wallType", "Brick", "--typical", "library:A6");
    expect(qty("Doors", "ac.side.exterior")).toBe(before + 1);
  });

  it("keeps a door inside when its Hardware names an entrance lockset or outside trim", async () => {
    const before = qty("Doors", "ac.side.exterior");
    await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "12,2", "--location", "Room 12 door", "--hardware", "Entrance function lever, exit device with outside trim", "--wallType", "Drywall", "--typical", "library:A6");
    expect(qty("Doors", "ac.side.exterior")).toBe(before);
  });
});
