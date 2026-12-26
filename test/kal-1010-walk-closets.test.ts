// A walk's MDF and IDFs come into Plot as closets, on the same spots (KAL-1010).
import { describe, expect, it } from "vitest";
import { createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { homeClosetOf } from "../src/document/links/closets.ts";
import { closetSpotsOf, closetTagPoint } from "../src/document/links/types.ts";
import { closetPlanOf } from "../src/document/closets.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelNeeds } from "../src/document/panel-layout/place-panels.ts";
import { allSheets } from "../src/document/sheet.ts";
import { underlayToViewport } from "../src/document/scale.ts";
import { isClosetName } from "../src/document/walk-closets.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { landed, walkOf, type KitNode } from "./walk-kit.ts";
import { act } from "./riser-helpers.ts";

const blank = (): PlotDocument => createProject({ name: "Oak School" });
const pages = [{ id: "one", floor: "1" }, { id: "two", floor: "2" }];
const nodes: KitNode[] = [
  { id: "idf", tag: "IDF 1", category: "IDFs", page: "two", x: 0.6, y: 0.4 },
  { id: "mdf", tag: "MDF", category: "IT closet", page: "one", x: 0.3, y: 0.5, location: "Room 104" },
  { id: "c1", tag: "Camera 1", page: "one", x: 0.2, y: 0.2 },
  { id: "c2", tag: "Camera 2", page: "two", x: 0.2, y: 0.2 },
  { id: "d1", tag: "Door 1", category: "Card reader", page: "one", x: 0.4, y: 0.2 },
  { id: "d2", tag: "Door 2", category: "Card reader", page: "two", x: 0.4, y: 0.2 },
];
const names = (doc: PlotDocument) => (doc.closets ?? []).map((one) => `${one.name} ${one.buildingFloor}`);

describe("a walk's IT closets", () => {
  it("come in as closets with their tag on the same spot, the MDF first", async () => {
    const { document, plan } = await landed(blank(), await walkOf({ pages, nodes }));
    expect(names(document)).toEqual(["MDF 1", "IDF 1 2"]);
    expect(document.closets![0]!.room).toBe("Room 104");
    expect(closetPlanOf(document).mainId).toBe(document.closets![0]!.id);
    expect(plan.closets?.map((one) => one.name)).toEqual(["MDF", "IDF 1"]);
    expect(plan.notInJob.map((one) => one.category)).not.toContain("IDFs");
    expect(plan.devices).toHaveLength(4);
    for (const [closet, x, y] of [[document.closets![0]!, 0.3, 0.5], [document.closets![1]!, 0.6, 0.4]] as const) {
      const spot = closetSpotsOf(closet)[0]!;
      const sheet = allSheets(document).find((one) => one.id === spot.sheetId)!;
      const at = closetTagPoint(sheet.shapes.find((shape) => shape.id === spot.shapeId))!;
      const asked = underlayToViewport({ u: x, v: y }, sheet.viewport.underlay!.placement);
      expect(Math.hypot(at.xIn - asked.xIn, at.yIn - asked.yIn)).toBeLessThan(0.01);
    }
    expect(allSheets(document).some((sheet) => sheet.kind === "plan" && sheet.shapes.length > 0)).toBe(true);
  });

  it("give every device its own floor's closet, and one press places each closet's panel", async () => {
    const { document } = await landed(blank(), await walkOf({ pages, nodes }));
    const home = Object.fromEntries(document.devices.map((one) => [one.name, homeClosetOf(document as never, one)?.closet.name]));
    expect(home).toMatchObject({ "Camera 1": "MDF", "Camera 2": "IDF 1", "Door 1": "MDF", "Door 2": "IDF 1" });
    expect(panelNeeds(document as never).map((need) => [need.closet.name, need.doors.length])).toEqual([["MDF", 1], ["IDF 1", 1]]);
    const done = act(document, { type: "placePanels" } as never);
    expect(panelJob(done as never).builds.map((build) => build.landings.length)).toEqual([1, 1]);
  });

  it("come from Nodes with no Category too, which Walkthru lists by name", async () => {
    const { document } = await landed(blank(), await walkOf({ pages, nodes: nodes.slice(2), closets: [{ id: "n1", name: "MDF", page: "one", x: 0.3, y: 0.5 }, { id: "n2", name: "IDF 2", page: "two", x: 0.6, y: 0.4 }] }));
    expect(names(document)).toEqual(["MDF 1", "IDF 2 2"]);
  });

  it("with one name twice both come in, each with its own name, unless their buildings differ", async () => {
    const both = [{ id: "n1", name: "MDF", page: "one", x: 0.3, y: 0.5 }, { id: "n2", name: "MDF", page: "two", x: 0.6, y: 0.4 }, { id: "n3", name: "MDF", page: "one", x: 0.7, y: 0.5 }];
    const { document, plan } = await landed(blank(), await walkOf({ pages, nodes: nodes.slice(2), closets: both }));
    expect(names(document)).toEqual(["MDF 1", "MDF 2 2", "MDF 3 1"]);
    expect(plan.notes).toContain("The job has more than one closet named MDF. Plot calls the one on B01 MDF 3.");
    const idfs = await landed(blank(), await walkOf({ pages, nodes: nodes.slice(2), closets: both.map((one) => ({ ...one, name: "IDF 1" })) }));
    expect(names(idfs.document)).toEqual(["IDF 1 1", "IDF 1B 2", "IDF 1C 1"]);
    const apart = await landed(blank(), await walkOf({ pages: [{ ...pages[0]!, building: "North" }, { ...pages[1]!, building: "South" }], nodes: nodes.slice(2), closets: both.slice(0, 2) }));
    expect(apart.document.closets!.map((one) => `${one.name} ${one.building}`)).toEqual(["MDF North", "MDF South"]);
  });

  it("with a very long name or room still come in", async () => {
    const long = { id: "x", tag: "IDF by the loading dock behind the kitchen stairs", category: "IDF", page: "one", x: 0.3, y: 0.5, location: "Behind the kitchen ".repeat(12) };
    const { document } = await landed(blank(), await walkOf({ pages, nodes: [long as never] }));
    expect(document.closets![0]!.name.length).toBeLessThanOrEqual(40);
  });

  it("are not made twice: not from the same walk again, nor when the job has that closet", async () => {
    const walk = await walkOf({ pages, nodes });
    const once = (await landed(blank(), walk)).document;
    const again = await landed(parsePlot(serializePlot(once)), walk);
    expect(names(again.document)).toEqual(["MDF 1", "IDF 1 2"]);
    expect(again.plan.closets).toBeUndefined();
    // Renamed here, it is still the walk's closet.
    const renamed = act(once, { type: "editCloset", closetId: once.closets![1]!.id, patch: { name: "IDF A" } } as never);
    expect(names((await landed(renamed, walk)).document)).toEqual(["MDF 1", "IDF A 2"]);
    const has = act(blank(), { type: "addCloset", closet: { id: "mine", name: "mdf", buildingFloor: 1 } } as never);
    const met = await landed(has, walk);
    expect(names(met.document)).toEqual(["mdf 1", "IDF 1 2"]);
    expect(closetSpotsOf(met.document.closets![0]!)).toHaveLength(1);
    expect(renderWalkReviewHtml({ plan: met.plan, source: "Oak walk" })).toContain("MDF is already in this job. Its tag goes on B01.");
  });

  it("stay deleted when he deleted one here, until he ticks it", async () => {
    const walk = await walkOf({ pages, nodes });
    const once = (await landed(blank(), walk)).document;
    const without = act(once, { type: "deleteCloset", closetId: once.closets![1]!.id } as never);
    const again = await landed(without, walk);
    expect(names(again.document)).toEqual(["MDF 1"]);
    const row = again.plan.deletedHere!.find((one) => one.words.startsWith("IDF 1"))!;
    expect(names((await landed(without, walk, {}, { ticks: { [row.id]: true } })).document)).toEqual(["MDF 1", "IDF 1 2"]);
  });

  it("get a name when the walk gave none, and say their photos stay behind", async () => {
    const { document, plan } = await landed(blank(), await walkOf({ pages, nodes: [{ id: "a", category: "IDF", page: "one", x: 0.2, y: 0.2 }, { id: "b", category: "IDF", tag: "IDF 1", page: "two", x: 0.2, y: 0.2, mediaIds: ["p1"] }] }));
    expect(names(document).sort()).toEqual(["IDF 1 2", "IDF 2 1"]);
    expect(plan.notes).toContain("IDF 1 comes in as a closet. Its photos and recordings stay in Walkthru.");
  });

  it("leave a device alone when its name only mentions a closet", async () => {
    for (const name of ["MDF", "IDF 2", "IDF-1A", "IDF B", "idf2", "MDF Room", "MDF/IDF", "IT closet 3", "Server room", "IDF 2-1"]) expect([name, isClosetName(name)]).toEqual([name, true]);
    for (const name of ["Camera at IDF 2", "IDF run", "Cable to MDF", "Closet", "Janitor closet", "MDF camera", "Room 12", ""]) expect([name, isClosetName(name)]).toEqual([name, false]);
    const { document } = await landed(blank(), await walkOf({ nodes: [{ id: "c", tag: "IDF 1", category: "Camera", x: 0.2, y: 0.2 }] }));
    expect(document.closets ?? []).toEqual([]);
    expect(document.devices).toHaveLength(1);
  });

  it("are listed in the review", async () => {
    const { plan } = await landed(blank(), await walkOf({ pages, nodes }));
    const html = renderWalkReviewHtml({ plan, source: "Oak walk" });
    expect(html).toContain("2 closets");
    expect(html).toContain("IDF 1 on B02");
  });
});
