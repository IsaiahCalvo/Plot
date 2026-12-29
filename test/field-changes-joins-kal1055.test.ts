import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { categoryForLibrary, fieldChangesIn, plotReturnJobId, readFieldPackage } from "../src/document/field-changes.ts";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { locationOf, typicalOf } from "../src/document/set-schedules/table.ts";
import { typicalName } from "../src/document/typical-checklist.ts";
import { typicalCode } from "../src/document/typicals.ts";

/** KAL-1055: whole jobs through all three apps. What Survey changed that used to be lost on the way back. */
const root = mkdtempSync(path.join(tmpdir(), "plot-joins-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const doc = (job: string): any => readPlot(path.join(root, job, `${job}.plt`)).document;

async function made(job: string, ...adds: string[][]) {
  await ok("job", "new", job, "--name", job);
  for (const add of adds) await ok("device", "add", job, "--sheet", "B01", ...add);
  await ok("job", "export-kvjob", job);
  const pkg = JSON.parse(strFromU8(unzipSync(new Uint8Array(readFileSync(path.join(root, job, `${job}.kvjob`))))["package.json"]!));
  const read = async (back: object, ...rest: string[]) => {
    const file = path.join(root, `${job}-back.kvjob`);
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify({ ...pkg, sourceApp: "survey", items: [], annotations: [], ...back })) }));
    return ok("job", "field-changes", job, file, ...rest);
  };
  return { pkg, read };
}

const found = (pkg: any, id: string, tag: string, categoryName: string) => ({
  suiteId: id, tag, library: { categoryName }, pageId: pkg.items[0].pageId, position: { x: 0.5, y: 0.5 }, mediaIds: [], source: { app: "survey" },
});

it("gives a device the field found its Category's plain Block, or the Typical its Category is named after", async () => {
  const { pkg, read } = await made("Found", ["--block", "block-c", "--at", "5,5"], ["--block", "block-cr", "--at", "9,5"]);
  const before = doc("Found");
  const reader = before.devices.find((one: any) => one.blockId === "block-cr");
  const typical = typicalOf(before, reader)!;
  const items = [
    found(pkg, "f-1", "C-1-02", "Cameras"),
    found(pkg, "f-2", "CR-1-02", `${typicalCode(typical)} ${typicalName(typical)}`),
    found(pkg, "f-3", "T-1", "Clocks"),
  ];
  const listed = await read({ items });
  expect(listed.suggestions.map((one: any) => one.words)).toEqual([
    "Add C-1-02 (C) the field found on B01", "Add CR-1-02 (CR) the field found on B01", expect.stringContaining("add it by hand"),
  ]);
  await read({ items }, "--accept", "1,2");
  const after = doc("Found");
  const door = after.devices.find((one: any) => one.suiteId === "f-2");
  expect(door).toMatchObject({ name: "CR-1-02", blockId: "block-cr" });
  expect(typicalOf(after, door)?.id).toBe(typical.id);
  expect(after.devices.find((one: any) => one.suiteId === "f-1")).toMatchObject({ name: "C-1-02", blockId: "block-c" });
  // The same file again says only what was not taken.
  expect((await read({ items })).suggestions).toHaveLength(1);
}, 120_000);

it("offers a device the field deleted as a delete, and the others keep their Tags", async () => {
  const { pkg, read } = await made("Gone", ["--block", "block-c", "--at", "5,5", "--at", "7,5", "--at", "9,5"]);
  const [one, two] = pkg.items;
  // Left out is not deleted.
  expect((await read({})).suggestions).toEqual([]);
  const removed = [{ suiteId: one.suiteId, tag: one.tag, pageId: one.pageId }, { suiteId: "never-here", tag: "X" }];
  // A device the file also carries is still there, and another job's file deletes nothing.
  expect((await read({ removed: [{ suiteId: two.suiteId }], items: [two] })).suggestions).toEqual([]);
  expect((await read({ removed, job: { ...pkg.job, suiteJobId: "other" } })).suggestions).toEqual([]);
  const listed = await read({ removed }, "--accept", "all");
  expect(listed.accepted.map((s: any) => s.words)).toEqual([`Delete ${one.tag} from B01: the field deleted it`]);
  expect(doc("Gone").devices.map((device: any) => device.name)).toEqual(pkg.items.slice(1).map((item: any) => item.tag));
  expect((await read({ removed })).suggestions).toEqual([]);
}, 120_000);

it("takes a Wing the field changed, and says a Building or Floor it changed", async () => {
  const { pkg, read } = await made("Place", ["--block", "block-c", "--at", "5,5", "--at", "7,5"]);
  const slim = pkg.items.map((item: any) => ({ suiteId: item.suiteId, pageId: item.pageId, building: "Annex", floor: "3" }));
  slim[0].wing = "West";
  const listed = await read({ items: slim });
  expect(listed.suggestions.map((s: any) => s.words)).toEqual([`${pkg.items[0].tag}'s Wing: "blank" to "West"`]);
  expect(listed.notes ?? listed.leftOut).toEqual([`${pkg.items.map((item: any) => item.tag).join(", ")}: the field says Building Annex, Floor 3. Plot takes these from B01, so change them there if they are right.`]);
  await read({ items: slim }, "--accept", "all");
  expect(doc("Place").devices.map((device: any) => device.wing)).toEqual(["West", undefined]);
  expect((await read({ items: slim })).suggestions).toEqual([]);
}, 120_000);

it("knows a motion sensor and wifi by their everyday names, and never sends a building's name as a Location", async () => {
  await ok("job", "new", "Words", "--name", "Words");
  const document = doc("Words");
  const named = (categoryName: string) => categoryForLibrary(document, { categoryName })?.name;
  expect([named("Motion sensor"), named("Wifi"), named("Wi-Fi access points"), named("Access control panel"), named("Horn strobe")]).toEqual(["Motions", "WAPs", "WAPs", "ACP", undefined]);
  await ok("device", "add", "Words", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
  const job = doc("Words");
  const at = job.sections.findIndex((section: any) => section.sheets.some((sheet: any) => sheet.id === job.devices[0].placement.sheetId));
  const plan = job.sections[at].sheets.find((sheet: any) => sheet.id === job.devices[0].placement.sheetId);
  // A second building on the job: Plot's own schedules then print the building where a room is blank.
  const sheets = [{ ...plan, building: "North School" }, { ...plan, id: "B2", building: "South School", shapes: [] }];
  const two = { ...job, sections: job.sections.map((section: any, index: number) => (index === at ? { ...section, sheets } : section)) };
  expect(locationOf(two.devices[0], two)).toBe("North School");
  const item = kvjobPackage(two, [{ title: "B01 First Floor Plan", widthPt: 2592, heightPt: 1728 }], new Date().toISOString()).items[0]!;
  expect(item.building).toBe("North School");
  expect(item.location).toBeUndefined();
}, 120_000);

it("reads the field's changes inside a drawing Survey sent on its own", () => {
  const job = (more: object) => strToU8(JSON.stringify({ format: "kalvoe.job", version: 1, items: [], ...more }));
  const changes = zipSync({ "package.json": job({ sourceApp: "survey", job: { suiteJobId: "job-1", source: { app: "plot" } } }) });
  const alone = (sourceApp: string) => zipSync({ "package.json": job({ sourceApp, job: { suiteJobId: "doc-1", source: { app: "survey" } } }), "field-changes.kvjob": changes });
  expect(plotReturnJobId(readFieldPackage(alone("survey")))).toBeUndefined();
  expect(plotReturnJobId(readFieldPackage(fieldChangesIn(alone("survey"))))).toBe("job-1");
  // A file with none, or from another app, is read as it is.
  expect(fieldChangesIn(changes)).toBe(changes);
  expect(plotReturnJobId(readFieldPackage(fieldChangesIn(alone("walkthru"))))).toBeUndefined();
});
