import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { awayJobWords, categoryForLibrary, fieldChangesIn, plotReturnJobId, readFieldPackage } from "../src/document/field-changes.ts";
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

it("says which Plot document a Survey file belongs to when this device doesn't have it", async () => {
  const pkg = (app: string, name?: string) => ({ sourceApp: "survey", job: { suiteJobId: "job-1", name, source: { app } } }) as Parameters<typeof awayJobWords>[0];
  expect(awayJobWords(pkg("plot", "Corner Shop"))).toMatch(/^These changes belong to “Corner Shop”, a Plot document that is not on this device\./);
  expect(awayJobWords(pkg("plot"))).toMatch(/^These changes belong to a Plot document that is not on this device\./);
  // A document that started in Survey belongs to no Plot document.
  expect(awayJobWords(pkg("survey", "Corner Shop"))).toBe("");
  const file = zipSync({ "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", version: 1, sourceApp: "survey", job: { suiteJobId: "doc-1", name: "Corner Shop" }, pages: [], items: [], annotations: [] })) });
  const plan = await planWalkImport(newProjectDocument({ name: "Corner Shop" }), readWalkFile(file, "any"));
  const look = (away?: string) => renderWalkReviewHtml({ plan, source: "Corner Shop", survey: true, newDocumentIn: "Plot on this device", away });
  // Said first, over the list, so nobody has to scroll to it.
  expect(look("Not here <b>.")).toMatch(/data-wr-away>Not here &lt;b&gt;\.<\/p>[\s\S]*class="ir-list"/);
  expect(look()).not.toContain("data-wr-away");
});

const style = { width: 2, opacity: 1 };
const length = { kind: "markup", shape: "line", id: "len", color: "#ff0000", style, points: [{ x: 0.3, y: 0.3 }, { x: 0.5, y: 0.3 }], measure: { kind: "length" }, reading: "18′-5″" };
const area = { kind: "markup", shape: "polygon", id: "room", color: "#ff0000", style, points: [{ x: 0.2, y: 0.5 }, { x: 0.4, y: 0.5 }, { x: 0.4, y: 0.7 }], measure: { kind: "area" }, reading: "213 ft²" };
const box = { kind: "markup", shape: "rectangle", id: "box", color: "#ff0000", style, rotationDeg: 30, points: [{ x: 0.6, y: 0.6 }, { x: 0.7, y: 0.65 }, { x: 0.68, y: 0.75 }, { x: 0.58, y: 0.7 }] };
const marksOf = (job: string) => new Map<string, any>(doc(job).sections.flatMap((one: any) => one.sheets).flatMap((one: any) => one.shapes.map((shape: any) => [shape.id, shape])));

it("keeps a measurement's number, a turned box's angle, and offers nothing for a mark the field left alone", async () => {
  const { pkg, read } = await made("Marks", ["--block", "block-c", "--at", "5,5"]);
  const pageId = pkg.items[0].pageId;
  const at = (...marks: object[]) => ({ annotations: marks.map((mark) => ({ ...mark, pageId })) });
  const first = await read(at(length, area, box), "--accept", "all");
  expect(JSON.stringify(first)).toContain("18′-5″");
  const taken = marksOf("Marks");
  expect(taken.get("field-mark-len").geom).toMatchObject({ kind: "dimension", words: "18′-5″" });
  expect(taken.get("field-mark-room").geom.points).toHaveLength(3);
  expect(taken.get("field-mark-room:reading").geom.text).toBe("213 ft²");
  expect(taken.get("field-mark-box").geom.kind).toBe("polyline");

  const words = async (...marks: object[]) => (await read(at(...marks))).suggestions.map((one: any) => one.words);
  expect(await words(length, area, box)).toEqual([]);
  // The walk's own length comes back under an id Survey gave it.
  expect(await words({ ...length, id: "other", walkMarkId: "len", untouched: true })).toEqual([]);
  expect(await words({ ...area, id: "field-mark-room", untouched: true, points: [{ x: 0.1, y: 0.1 }, { x: 0.4, y: 0.5 }, { x: 0.4, y: 0.7 }] })).toEqual([]);
}, 120_000);

it("offers a mark the field only made thicker, dashed or filled, and a measurement it changed with its new number", async () => {
  const { pkg, read } = await made("Looks", ["--block", "block-c", "--at", "5,5"]);
  const pageId = pkg.items[0].pageId;
  const at = (...marks: object[]) => ({ annotations: marks.map((mark) => ({ ...mark, pageId })) });
  await read(at(length, area, box), "--accept", "all");
  const was = marksOf("Looks");
  const longer = { ...length, id: "other", walkMarkId: "len", points: [{ x: 0.3, y: 0.3 }, { x: 0.6, y: 0.3 }], reading: "27′-8″" };
  const wider = { ...area, points: [{ x: 0.1, y: 0.5 }, { x: 0.4, y: 0.5 }, { x: 0.4, y: 0.7 }], reading: "320 ft²" };
  const filled = { ...box, style: { width: 6, opacity: 0.5, dash: "dashed", fill: "#00aa50", fillOpacity: 0.5 } };
  const { suggestions } = await read(at(longer, wider, filled));
  expect(suggestions.map((one: any) => [one.kind, one.words])).toEqual([
    ["redline-update", "Edit red line on B01: length, now 27′-8″"],
    ["redline-update", "Edit red line on B01: polygon"],
    ["redline-update", "Edit red line on B01: rectangle, its line or Fill"],
  ]);
  await read(at(longer, wider, filled), "--accept", "all");
  const now = marksOf("Looks");
  expect(now.size).toBe(was.size);
  expect(now.get("field-mark-len").geom).toMatchObject({ kind: "dimension", words: "27′-8″" });
  expect(now.get("field-mark-room:reading").geom.text).toBe("320 ft²");
  expect(now.get("field-mark-box").geom).toEqual(was.get("field-mark-box").geom);
  expect(now.get("field-mark-box").stroke.weightIn).toBeGreaterThan(was.get("field-mark-box").stroke.weightIn * 2);
  expect(now.get("field-mark-box").stroke.dash.length).toBeGreaterThan(0);
  expect(now.get("field-mark-box").fill).toMatchObject({ kind: "solid", color: "#00aa50" });
  expect((await read(at(longer, wider, filled))).suggestions).toEqual([]);
}, 120_000);

it("keeps what the first crew sent when a second crew with the same job sends its own note and answers", async () => {
  const { pkg, read } = await made("Crews", ["--block", "block-c", "--at", "5,5"]);
  const device = pkg.items[0];
  const answer = (id: string, label: string, selection: string) => ({ id, label, selection });
  const from = (notes: string | undefined, answers: ReturnType<typeof answer>[], was: object) => ({ items: [{
    suiteId: device.suiteId, library: device.library, pageId: device.pageId, mediaIds: [], source: { app: "survey" },
    ...(notes ? { notes } : {}), ...(answers.length ? { checklistAnswers: answers, checklist: "said anew" } : {}), was,
  }] });
  await read(from("Ladder needed\nCrew one", [answer("a", "Cable in", "Y"), answer("b", "Plate on", "Y")], { notes: "", answers: {} }), "--accept", "all");
  // Crew two never saw crew one's words. It has a line and an answer of its own.
  const second = from("Crew two", [answer("c", "Tested?", "N")], { notes: "", answers: {} });
  await read(second, "--accept", "all");
  const now = () => doc("Crews").devices[0];
  expect(now().fieldEvidence).toMatchObject({ notes: "Ladder needed\nCrew one\nCrew two", checklist: "Cable in: Y; Plate on: Y; Tested? N" });
  expect((await read(second)).suggestions).toHaveLength(0);
  // Crew one, back with both, takes one line and one answer out and changes another.
  const all = { notes: "Ladder needed\nCrew one\nCrew two", answers: { a: "Y", b: "Y", c: "N" } };
  await read(from("Crew one\nCrew two", [answer("a", "Cable in", "N"), answer("c", "Tested?", "N")], all), "--accept", "all");
  expect(now().fieldEvidence).toMatchObject({ notes: "Crew one\nCrew two", checklist: "Cable in: N; Tested? N" });
  // A note taken out whole goes too.
  await read(from(undefined, [answer("a", "Cable in", "N"), answer("c", "Tested?", "N")], { notes: "Crew one\nCrew two", answers: { a: "N", c: "N" } }), "--accept", "all");
  expect(now().description).toBe("Checklist: Cable in: N; Tested? N");
}, 120_000);

it("a floor copied in Plot: what the field did to each copy reaches that copy, by Plot's own id for it", async () => {
  await ok("job", "new", "Copies", "--name", "Copies");
  await ok("device", "add", "Copies", "--sheet", "B01", "--block", "block-c", "--at", "5,5");
  // One a walk brought: it has the walk's shared id, which its copy keeps.
  const plt = path.join(root, "Copies", "Copies.plt");
  const saved = JSON.parse(readFileSync(plt, "utf8"));
  saved.devices[0].suiteId = "walk-1";
  writeFileSync(plt, JSON.stringify(saved));
  await ok("sheet", "duplicate", "Copies", "B01", "--floor", "2", "--title", "Floor 2");
  await ok("job", "export-kvjob", "Copies");
  const pkg = JSON.parse(strFromU8(unzipSync(new Uint8Array(readFileSync(path.join(root, "Copies", "Copies.kvjob"))))["package.json"]!));
  const [first, copy] = pkg.items;
  expect(copy.suiteId).toBe(first.suiteId);
  expect(copy.source.nativeId).not.toBe(first.source.nativeId);
  const read = async (back: object, ...rest: string[]) => {
    const file = path.join(root, "copies-back.kvjob");
    const photos = Object.fromEntries(["one", "two", "lost"].map((name) => [`media/${name}.jpg`, new Uint8Array([1, 2, 3])]));
    writeFileSync(file, zipSync({ ...photos, "package.json": strToU8(JSON.stringify({ ...pkg, sourceApp: "survey", items: [], annotations: [], ...back })) }));
    return ok("job", "field-changes", "Copies", file, ...rest);
  };
  const said = (item: any, notes: string, mediaId: string) => ({ suiteId: item.suiteId, pageId: item.pageId, source: item.source, copy: true, notes, mediaIds: [mediaId], was: { notes: "", answers: {} } });
  const photo = (mediaId: string) => ({ mediaId, suiteId: first.suiteId, kind: "photo", file: `media/${mediaId}.jpg`, mimeType: "image/jpeg" });
  const lost = { ...first, pageId: copy.pageId, source: { app: "plot", nativeId: "gone-from-the-job" } };
  const back = { items: [said(copy, "Crew upstairs", "two"), said(first, "Crew down", "one"), said(lost, "Nobody", "lost")], media: ["one", "two", "lost"].map(photo) };
  expect(JSON.stringify((await read(back)).notes)).toContain("is not in this job now, so its field changes are left out.");
  await read(back, "--accept", "all");
  const device = (item: any) => doc("Copies").devices.find((one: any) => one.id === item.source.nativeId);
  expect([device(first).description, device(copy).description]).toEqual([expect.stringContaining("Crew down"), expect.stringContaining("Crew upstairs")]);
  expect([first, copy].map((item) => device(item).jobAttachments.map((one: any) => one.mediaId))).toEqual([["one"], ["two"]]);
  // Taken once, the same photos are not offered again.
  expect((await read(back)).suggestions.filter((one: any) => one.kind === "photos")).toEqual([]);
  // Only the copy the field deleted goes.
  await read({ removed: [{ suiteId: copy.suiteId, tag: copy.tag, pageId: copy.pageId, nativeId: copy.source.nativeId }] }, "--accept", "all");
  expect(device(copy)).toBeUndefined();
  expect(device(first)).toBeDefined();
}, 120_000);

it("says when the changes were made on another job, such as the one this was duplicated from", async () => {
  const { pkg, read } = await made("Twin", ["--block", "block-c", "--at", "5,5"]);
  const items = [{ ...pkg.items[0], tag: "C-9-09" }];
  const own = { suiteJobId: pkg.job.suiteJobId, name: "Twin", source: { app: "plot" } };
  expect((await read({ items, job: own })).warning).toBeUndefined();
  const other = await read({ items, job: { ...own, suiteJobId: "11111111-1111-4111-8111-111111111111", name: "Design" } });
  expect(other.suggestions).toHaveLength(1);
  expect(other.warning).toBe("These changes were made on another job, “Design”. Check that they belong here before you accept.");
  // Survey's own job, or one with nothing to accept, says nothing.
  expect((await read({ items, job: { ...own, source: { app: "survey" } } })).warning).toBeUndefined();
  expect((await read({ job: { ...own, suiteJobId: "other" } })).warning).toBeUndefined();
}, 120_000);

it("offers the Block of the Category the crew picked in Survey, and only then", async () => {
  const { pkg, read } = await made("Picked", ["--block", "block-c", "--at", "5,5"], ["--block", "block-cr", "--at", "9,5"], ["--block", "block-c", "--at", "12,5"]);
  const [camera, reader] = pkg.items;
  const library = { ...reader.library, was: { categoryName: camera.library.categoryName } };
  const listed = await read({ items: [{ ...camera, library }, reader, pkg.items[2]] });
  expect(listed.suggestions.map((one: any) => [one.kind, one.words])).toEqual([["block", expect.stringContaining(`Change ${camera.tag} from C to `)]]);
  await read({ items: [{ ...camera, library }, reader, pkg.items[2]] }, "--accept", "all");
  const device = doc("Picked").devices.find((one: any) => one.name === camera.tag);
  expect(device.blockId).toBe("block-cr");
});

it("remembers what it took from Survey, and tells Survey with the newer word", async () => {
  const { pkg, read } = await made("Taken", ["--block", "block-c", "--at", "5,5"], ["--block", "block-c", "--at", "9,5"]);
  const [first, second] = pkg.items;
  const exportedAt = "2026-12-30T12:00:00.000Z";
  const spot = { x: first.position.x + 0.05, y: first.position.y };
  const items = [{ ...first, tag: "CREW-1", location: "Crew room", wing: "East", notes: "Crew note", position: spot }, { ...second, location: "Left alone" }, found(pkg, "f-9", "FOUND-9", "Cameras")];
  const { suggestions } = await read({ items, exportedAt });
  const wanted = suggestions.filter((one: any) => !/Left alone/.test(one.words));
  await read({ items, exportedAt }, "--accept", wanted.map((one: any) => one.n).join(","));
  const said = (words: string) => ({ said: words, at: exportedAt });
  const [one, two] = doc("Taken").devices;
  expect(one.fieldTaken).toEqual({ tag: said("CREW-1"), location: said("Crew room"), wing: said("East"), notes: said("Crew note"), description: said(""), spot: { ...spot, at: exportedAt } });
  expect(two.fieldTaken).toBeUndefined();
  await ok("device", "set", "Taken", "CREW-1", "--location", "Plot room");
  await ok("job", "export-kvjob", "Taken");
  const sent = JSON.parse(strFromU8(unzipSync(new Uint8Array(readFileSync(path.join(root, "Taken", "Taken.kvjob"))))["package.json"]!));
  expect(sent.items.find((item: any) => item.suiteId === first.suiteId)).toMatchObject({ location: "Plot room", taken: { location: said("Crew room") } });
  expect(sent.items.find((item: any) => item.suiteId === second.suiteId).taken).toBeUndefined();
  expect(sent.items.find((item: any) => item.suiteId === "f-9").taken).toMatchObject({ tag: said("FOUND-9") });
});

it("says which Sheets the field put a new plan on in Survey", async () => {
  const { pkg, read } = await made("Replanned", ["--block", "block-c", "--at", "5,5"]);
  expect((await read({ items: pkg.items })).notes).toBeUndefined();
  const page = pkg.pages.find((one: any) => one.pageId === pkg.items[0].pageId);
  expect((await read({ items: pkg.items, pages: [{ ...page, ownPlan: true }] })).notes).toEqual([
    "The field put a new plan on B01 in Survey. It stays there, so ask them for the PDF.",
  ]);
  // Two names for one Sheet are one Sheet.
  expect((await read({ items: pkg.items, pages: [{ ...page, ownPlan: true }, { ...page, ownPlan: true }] })).notes).toHaveLength(1);
});

it("keeps a device out that was deleted here, and a found one as it was changed here after", async () => {
  const { pkg, read } = await made("Out", ["--block", "block-c", "--at", "5,5", "--at", "7,5"]);
  const items = [found(pkg, "f-1", "NEW-1", "Cameras"), { ...found(pkg, "f-2", "NEW-2", "Cameras"), location: "Hall", position: { x: 0.6, y: 0.5 } }];
  await read({ items }, "--accept", "all");
  const idOf = (suiteId: string) => doc("Out").devices.find((one: any) => one.suiteId === suiteId).id;

  // The designer changes one after Plot took it: its first Tag, Location and spot are no news.
  await ok("device", "set", "Out", idOf("f-2"), "--tag", "MINE", "--location", "Office");
  await ok("device", "move", "Out", idOf("f-2"), "--to", "9,9");
  expect((await read({ items })).suggestions).toEqual([]);
  // A word the crew gave since then is.
  expect((await read({ items: [items[0]!, { ...items[1]!, location: "Attic" }] })).suggestions.map((one: any) => one.words)).toEqual(['MINE\'s Location: "Office" to "Attic"']);

  // Deleted here, the ones the field found and the ones Plot sent both stay out, and the note names them.
  await ok("device", "delete", "Out", idOf("f-1"), "--gap");
  const sent = pkg.items[0];
  await ok("device", "delete", "Out", doc("Out").devices.find((one: any) => one.name === sent.tag).id, "--gap");
  const listed = await read({ items: [...items, { ...sent, tag: "CREW", source: { app: "plot", nativeId: sent.source.nativeId }, takenSeen: {} }] });
  expect(listed.suggestions).toEqual([]);
  const notes = (listed.notes ?? listed.leftOut).join("\n");
  expect(notes).toContain("You deleted NEW-1 here, so it stays out.");
  expect(notes).toContain("is not in this job now");
}, 120_000);
