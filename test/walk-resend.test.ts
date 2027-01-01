import { describe, expect, it } from "vitest";
import { fieldSuggestions, readFieldPackage } from "../src/document/field-changes.ts";
import { deviceField } from "../src/document/device.ts";
import { jobTemplateFrom } from "../src/document/job-template.ts";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { planWalkImport, readWalkFile, type WalkPlan } from "../src/document/walk-import.ts";
import { walkPageTurns } from "../src/document/walk-page.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { landed, walkBytes, walkOf, type KitNode } from "./walk-kit.ts";

const job = (): PlotDocument => createProject({ name: "Resend" });
const cam = (id: string, x: number, y: number, more: Partial<KitNode> = {}): KitNode => ({ id, tag: id.toUpperCase(), category: "Camera", x, y, ...more });
const at = (document: PlotDocument, id: string) => {
  const spot = document.devices.find((one) => one.suiteId === id)!.placement;
  if (spot.kind !== "placed") throw new Error(`${id} is not placed`);
  return spot;
};

describe("a page turned in Walkthru between two sends (KAL-1005)", () => {
  it("puts a new device where it is on the plan the job already holds", async () => {
    const first = (await landed(job(), await walkOf({ nodes: [cam("c1", 0.2, 0.3)] }))).document;
    const turned = await walkBytes({ pages: [{ id: "page-1", turn: 90 }], nodes: [cam("c1", 0.2, 0.3), cam("c2", 0.2, 0.3)] });
    const after = (await landed(first, readWalkFile(turned))).document;
    // Walkthru measures on the upright page, so both Nodes are on one spot there, and here too.
    expect(at(after, "c2").xIn).toBeCloseTo(at(after, "c1").xIn, 6);
    expect(at(after, "c2").yIn).toBeCloseTo(at(after, "c1").yIn, 6);
    // Import field changes reads the same file the same way: nothing moved.
    const moves = fieldSuggestions(after, readFieldPackage(turned), await walkPageTurns(turned, allSheets(after))).suggestions.filter((one) => one.kind === "move");
    expect(moves).toEqual([]);
  });
});

const first: KitNode[] = [
  cam("c1", 0.2, 0.3, { location: "Lobby", notes: ["Over the desk"] }),
  cam("c2", 0.4, 0.3, { location: "Hall", notes: ["High"] }),
  cam("c3", 0.6, 0.3),
];
const edit = (nodes: readonly KitNode[], id: string, more: Partial<KitNode>): KitNode[] => nodes.map((one) => (one.id === id ? { ...one, ...more } : one));
const started = async (nodes = first, pages?: Parameters<typeof walkOf>[0]["pages"]) => parsePlot(serializePlot((await landed(job(), await walkOf({ nodes, pages }))).document));
const device = (document: PlotDocument, id: string) => document.devices.find((one) => one.suiteId === id)!;
const rows = (plan: WalkPlan) => (plan.changes ?? []).map((one) => [one.id, one.ticked]);
const html = (plan: WalkPlan) => renderWalkReviewHtml({ plan, source: "Oak walk" });

describe("a walk sent again lists what it changed (KAL-1005)", () => {
  it("says there is nothing to add when nothing changed", async () => {
    const plan = await planWalkImport(await started(), await walkOf({ nodes: first }));
    expect(plan.actions).toEqual([]);
    expect(plan.changes).toBeUndefined();
    expect(html(plan)).toContain("Nothing to add: this job already has this walk.");
  });

  it("ticks a move, a rename, a new Location and a changed note, and makes them", async () => {
    const before = await started();
    const nodes = edit(edit(first, "c1", { x: 0.25, tag: "LOBBY", location: "Main lobby", notes: ["Over the door"] }), "c2", { location: undefined, notes: undefined });
    const { plan, document } = await landed(before, await walkOf({ nodes }));
    expect(rows(plan)).toEqual([["move:c1", true], ["tag:c1", true], ["note:c1", true], ["location:c1", true], ["location:c2", true], ["note:c2", true]]);
    expect(html(plan)).toContain("Makes 6 changes. Nothing changes until you import.");
    const c1 = device(document, "c1");
    expect([c1.name, deviceField(c1, "location"), c1.description]).toEqual(["LOBBY", "Main lobby", "Over the door"]);
    expect(at(document, "c1").xIn).toBeGreaterThan(at(before, "c1").xIn + 0.5);
    expect([deviceField(device(document, "c2"), "location"), device(document, "c2").description]).toEqual(["", ""]);
    expect((await planWalkImport(document, await walkOf({ nodes }))).actions).toEqual([]);
  });

  it("keeps the lines a crew or the designer added when the walk's note changes too (KAL-1055)", async () => {
    let before = await started();
    const wrote = (id: string, value: string) => { before = applyAction({ document: before, action: { type: "editScheduleField", deviceId: device(before, id).id, field: "description", value } }); };
    wrote("c1", "Over the desk\nCrew: needs a lift.");
    wrote("c2", "Low");
    const nodes = edit(edit(first, "c1", { notes: ["Over the desk", "Paint it white"] }), "c2", { notes: ["Mid"] });
    const plan = await planWalkImport(before, await walkOf({ nodes }));
    // Both changed c2's one line, so that one is for the designer to look at.
    expect(rows(plan)).toEqual([["note:c1", true], ["note:c2", false]]);
    const { document } = await landed(before, await walkOf({ nodes }));
    expect(device(document, "c1").description).toBe("Over the desk\nCrew: needs a lift.\nPaint it white");
    expect(device(document, "c2").description).toBe("Low");
  });

  it("Import field changes offers what the walk changed, not what the job changed since (KAL-1055)", async () => {
    let before = await started();
    const c1 = device(before, "c1");
    before = applyAction({ document: before, action: { type: "editScheduleField", deviceId: c1.id, field: "location", value: "Reception" } });
    before = applyAction({ document: before, action: { type: "editScheduleField", deviceId: c1.id, field: "tag", value: "MINE" } });
    before = applyAction({ document: before, action: { type: "moveDevices", sheetId: at(before, "c1").sheetId, deviceIds: [c1.id], dxIn: 1, dyIn: 0 } });
    const offered = async (nodes: KitNode[]) => fieldSuggestions(before, readFieldPackage(await walkBytes({ nodes }))).suggestions.map((one) => one.kind);
    expect(await offered(first)).toEqual([]);
    expect(await offered(edit(first, "c1", { location: "Main lobby" }))).toEqual(["location"]);
    expect(await offered(edit(first, "c1", { tag: "LOBBY", x: 0.25 }))).toEqual(["move", "tag"]);
  });

  it("shows what the designer changed here since, not ticked, and takes it when it is ticked", async () => {
    let before = await started();
    const c1 = device(before, "c1");
    before = applyAction({ document: before, action: { type: "editScheduleField", deviceId: c1.id, field: "location", value: "Reception" } });
    before = applyAction({ document: before, action: { type: "editScheduleField", deviceId: c1.id, field: "tag", value: "MINE" } });
    before = applyAction({ document: before, action: { type: "moveDevices", sheetId: at(before, "c1").sheetId, deviceIds: [c1.id], dxIn: 1, dyIn: 0 } });
    // Only the designer changed things: nothing to say.
    expect((await planWalkImport(before, await walkOf({ nodes: first }))).changes).toBeUndefined();

    const walk = await walkOf({ nodes: edit(first, "c1", { x: 0.25, tag: "LOBBY", location: "Main lobby" }) });
    const plan = await planWalkImport(before, walk);
    expect(rows(plan)).toEqual([["move:c1", false], ["tag:c1", false], ["location:c1", false]]);
    expect(plan.changes!.every((one) => one.why === "You changed this here.")).toBe(true);
    expect(plan.actions).toEqual([]);
    expect(html(plan)).toContain("Nothing is ticked now, so nothing changes.");
    const took = await landed(before, walk, {}, { ticks: { "tag:c1": true } });
    expect([device(took.document, "c1").name, deviceField(device(took.document, "c1"), "location")]).toEqual(["LOBBY", "Reception"]);
  });

  it("follows a device to another page, swaps two Tags, and says when a Tag is taken", async () => {
    const pages = [{ id: "page-1" }, { id: "page-2" }];
    const before = await started(first, pages);
    const nodes = edit(edit(edit(first, "c1", { tag: "C2" }), "c2", { tag: "C1" }), "c3", { page: "page-2" });
    const { document } = await landed(before, await walkOf({ pages, nodes }));
    expect([device(document, "c1").name, device(document, "c2").name]).toEqual(["C2", "C1"]);
    expect(allSheets(document).find((one) => one.id === at(document, "c3").sheetId)?.suitePage).toBe("walkthru:page-2");

    const clash = await planWalkImport(applyAction({ document: before, action: { type: "dropDevice", sheetId: at(before, "c1").sheetId, blockId: "block-c", xIn: 5, yIn: 5, tag: "HERE" } }), await walkOf({ pages, nodes: edit(first, "c1", { tag: "HERE" }) }));
    expect(clash.changes).toMatchObject([{ id: "tag:c1", ticked: false, blocked: true, why: "That Tag is taken in this job." }]);
    expect(clash.actions).toEqual([]);
  });

  it("a Tag Plot had to change on the way in still follows the walk", async () => {
    const taken = applyAction({ document: (await landed(job(), await walkOf({ id: "walk-0", nodes: [cam("z1", 0.5, 0.5, { tag: "C1" })], pages: [{ id: "page-0" }] }))).document, action: { type: "clearSelection" } });
    const before = (await landed(taken, await walkOf({ nodes: first }))).document;
    expect(device(before, "c1").name).not.toBe("C1");
    expect((await planWalkImport(before, await walkOf({ nodes: first }))).changes).toBeUndefined();
    expect(rows(await planWalkImport(before, await walkOf({ nodes: edit(first, "c1", { tag: "LOBBY" }) })))).toEqual([["tag:c1", true]]);
  });

  it("a job from before Plot kept this shows the differences, not ticked", async () => {
    const raw = JSON.parse(serializePlot(await started()));
    delete raw.walks;
    const old = parsePlot(JSON.stringify(raw));
    const plan = await planWalkImport(old, await walkOf({ nodes: edit(first, "c1", { x: 0.25, notes: ["Over the door"] }) }));
    // The note is as the walk left it, so that one is sure.
    expect(plan.changes?.map((one) => [one.id, one.ticked, one.why])).toEqual([["move:c1", false, "Plot can't tell if you changed this here."], ["note:c1", true, undefined]]);
  });

  it("an older file ticks nothing, and a job template keeps no walk", async () => {
    const before = await started();
    const plan = await planWalkImport(before, await walkOf({ sentAt: "2026-12-01T00:00:00.000Z", nodes: edit(first, "c1", { tag: "OLD" }) }));
    expect(plan.changes).toMatchObject([{ id: "tag:c1", ticked: false, why: "This file is older than the last one." }]);
    expect(before.walks?.[0]?.id).toBe("walk-1");
    expect(jobTemplateFrom(before, { name: "T" })).not.toHaveProperty("walks");
  });
});

describe("what was deleted, here or in the walk (KAL-1005)", () => {
  const remove = (document: PlotDocument, id: string) => applyAction({ document, action: { type: "deleteDevice", deviceId: device(document, id).id } });

  it("a device deleted here stays out until it is ticked, also on a job from before", async () => {
    const saved = await started();
    const raw = JSON.parse(serializePlot(saved));
    delete raw.walks;
    for (const before of [remove(saved, "c2"), remove(parsePlot(JSON.stringify(raw)), "c2")]) {
      const walk = await walkOf({ nodes: first });
      const plan = await planWalkImport(before, walk);
      expect(plan.deletedHere).toEqual([{ id: "back:c2", words: "C2 on B01", ticked: false }]);
      expect(plan.actions).toEqual([]);
      expect(html(plan)).toContain("You deleted these here");
      const back = await landed(before, walk, {}, { ticks: { "back:c2": true } });
      expect(back.document.devices.map((one) => one.suiteId).sort()).toEqual(["c1", "c2", "c3"]);
    }
  });

  it("a device with no Tag of its own is named by the one Plot gave it, and comes back with it (KAL-1055)", async () => {
    const nodes = [...edit(first, "c2", { tag: "" }), cam("c4", 0.7, 0.4, { tag: "" })];
    const saved = await started(nodes);
    const tag = device(saved, "c2").name;
    const before = remove(saved, "c2");
    const walk = await walkOf({ nodes });
    expect((await planWalkImport(before, walk)).deletedHere).toEqual([{ id: "back:c2", words: `${tag} on B01`, ticked: false }]);
    expect(device((await landed(before, walk, {}, { ticks: { "back:c2": true } })).document, "c2").name).toBe(tag);
    const found = fieldSuggestions(before, readFieldPackage(await walkBytes({ nodes })), new Map()).suggestions;
    expect(found.map((one) => one.words)).toEqual([`Bring back ${tag} (C) on B01. You deleted it here`]);
  });

  it("a page deleted here stays out with its devices, and one tick brings all of it back", async () => {
    const pages = [{ id: "page-1" }, { id: "page-2", title: "Roof" }];
    const nodes = edit(first, "c3", { page: "page-2" });
    const saved = await started(nodes, pages);
    const before = applyAction({ document: remove(saved, "c3"), action: { type: "deleteSheet", sheetId: at(saved, "c3").sheetId, devices: "delete" } });
    const walk = await walkOf({ nodes: [...nodes, cam("c4", 0.5, 0.5, { page: "page-2" })], pages });
    const plan = await planWalkImport(before, walk);
    expect(plan.actions).toEqual([]);
    expect(plan.deletedHere).toHaveLength(1);
    expect(plan.deletedHere![0]!.words).toMatch(/Roof.*, with 2 devices/);
    const back = await landed(before, walk, {}, { ticks: { "page:walkthru:page-2": true } });
    expect(back.document.devices).toHaveLength(4);
  });

  it("lists what is gone from the walk and deletes nothing", async () => {
    const pages = [{ id: "page-1" }, { id: "page-2", title: "Roof" }];
    const before = await started(first, pages);
    const plan = await planWalkImport(before, await walkOf({ nodes: first.filter((one) => one.id !== "c2") }));
    expect(plan.gone).toHaveLength(2);
    expect(plan.gone!.join(" | ")).toMatch(/Roof.*C2 on B01/);
    expect(plan.actions).toEqual([]);
    expect(html(plan)).toContain("They stay in this job. Delete them here if you don't need them.");
  });

  it("a Category left out stays left out the next time", async () => {
    const nodes = [...first, { id: "d1", tag: "D1", category: "Network drop", x: 0.5, y: 0.6 }];
    const { document } = await landed(job(), await walkOf({ nodes }), { "Network drop": "" });
    const plan = await planWalkImport(document, await walkOf({ nodes }));
    expect(plan.actions).toEqual([]);
    expect(plan.notInJob).toMatchObject([{ category: "Network drop", count: 1 }]);
  });

  it("says the changes in plain words, and lists them above the Sheets it adds", async () => {
    const before = await started(first);
    const plan = await planWalkImport(before, await walkOf({ nodes: [{ ...first[0]!, notes: ["Mount high"] }, ...first.slice(1), cam("c9", 0.7, 0.7)] }));
    const page = html(plan);
    expect(page).toContain("Adds 1 device and makes 1 change.");
    expect(page).not.toContain("0 plan Pages");
    expect(plan.changes!.map((one) => one.words)).toEqual([expect.stringMatching(/^C1 note: (blank|".*") to "Mount high"$/)]);
    expect(page.indexOf("Changed in the walk")).toBeLessThan(page.indexOf(">Devices <"));
  });
});
