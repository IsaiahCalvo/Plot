import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { allRoundSpot } from "../src/agent/camera-rooms-row.ts";
import { cameraSpots } from "../src/document/camera-area.ts";
import { deckLevel, roomsShort } from "../src/document/camera-room-rules.ts";
import { floorOfRoomName, otherFloorsRoom, ringGap, sameRoom } from "../src/document/camera-room-words.ts";
import { GROUND_FLOOR, ROOF_FLOOR } from "../src/document/floor-label.ts";
import { planMatchLines, wordsShownOn } from "../src/document/plan-words-shown.ts";
import { isCamera } from "../src/document/set-schedules/camera.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { matchLineCut } from "../src/document/view-cone-match-cut.ts";

/** KAL-612 blind test set 6, fixes 108: camera room outlines, 360s by their heads, deck levels, room words, match lines. */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f108-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const run = async (...argv: string[]): Promise<Record<string, unknown>> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return (reply as unknown as { result: Record<string, unknown> }).result;
};

/** A plan under the Sheet, scaled so one Viewport inch is `feet`. */
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const plan = async (job: string, feet: string, sheet = "B01") => {
  await run("sheet", "plan", job, sheet, "--file", PLAN, "--page", "1");
  await run("sheet", "scale", job, sheet, "--from", "10,10", "--to", "11,10", "--length", feet);
};

type Rooms = { places?: { place: string; kind: string; takes?: number; has: number; from?: string }[]; toOutline?: { place: string }[]; extraDomes?: { deck: string; tags: string[] }[]; hint: string };
const outlined = (rooms: Rooms | undefined) => (rooms?.places ?? []).filter((one) => one.from === "a room or area you named");

describe("words that tie a plan's name to a room", () => {
  it("matches a leader-line or match-line label to the room outlined under its name, and only a one-room name", () => {
    expect(sameRoom("CORRIDOR A  C-06", "CORRIDOR A")).toBe(true);
    expect(sameRoom("EXISTING CORR. B", "CORR. B")).toBe(true);
    expect(sameRoom("CORR. B", "Corridor B")).toBe(true);
    expect(sameRoom("STUDIO A -", "STUDIO A")).toBe(true);
    // A bare kind names no one room.
    expect(sameRoom("CORRIDOR", "Corridor C1C10")).toBe(false);
    expect(sameRoom("STUDIO A", "STUDIO B")).toBe(false);
  });

  it("reads the floor a room's number names, and leaves a room of the floor below off the floor above", () => {
    expect(floorOfRoomName("STUDIO 4E")).toBe(4);
    expect(floorOfRoomName("3W.CER")).toBe(3);
    expect(floorOfRoomName("STUDIO A")).toBeNull();
    expect(floorOfRoomName("LOCKERS C1N10")).toBeNull();
    const sheets = [{ buildingFloor: 4 }, { buildingFloor: 5 }];
    expect(otherFloorsRoom("STUDIO 4E", { buildingFloor: 5 }, sheets)).toBe(true);
    expect(otherFloorsRoom("STUDIO 5A", { buildingFloor: 5 }, sheets)).toBe(false);
    // No Sheet of floor 7 in the job: the name is only a room number.
    expect(otherFloorsRoom("STUDIO 7B", { buildingFloor: 5 }, sheets)).toBe(false);
  });

  it("measures how far a point stands outside an outline", () => {
    const square = [{ xIn: 0, yIn: 0 }, { xIn: 2, yIn: 0 }, { xIn: 2, yIn: 2 }, { xIn: 0, yIn: 2 }];
    expect(ringGap({ xIn: 1, yIn: 1 }, square)).toBe(0);
    expect(ringGap({ xIn: 2.5, yIn: 1 }, square)).toBeCloseTo(0.5);
  });
});

describe("360 cameras and deck levels", () => {
  it("counts a multisensor whose heads see all round as a 360, and a dome as none", () => {
    expect(allRoundSpot({ angleDeg: 100, heads: 4 })).toBe(true);
    expect(allRoundSpot({ angleDeg: 360, heads: 1 })).toBe(true);
    expect(allRoundSpot({ angleDeg: 103, heads: 1 })).toBe(false);
    expect(allRoundSpot({ angleDeg: 90, heads: 2 })).toBe(false);
  });

  it("gives a deck's level by its name, else the Sheet's floor, name and title", () => {
    const sheet = (name: string, buildingFloor = 2, title = "") => ({ name, buildingFloor, titleBlock: { drawingTitle: title } as never });
    expect(deckLevel(sheet("Second Level - Garage Addition"))).toBe("covered");
    expect(deckLevel(sheet("Roof Level - Garage Addition", ROOF_FLOOR))).toBe("roof");
    expect(deckLevel(sheet("Floor plan", 1, "Grade Level - Original Garage"))).toBe("grade");
    expect(deckLevel(sheet("Floor plan", GROUND_FLOOR))).toBe("grade");
    expect(deckLevel(sheet("Second Level"), "Roof deck")).toBe("roof");
  });
});

describe("camera room", () => {
  it("outlines a room in camera words, redraws a room of the same name, and takes one off", async () => {
    await run("job", "new", "CR", "--name", "CR");
    await plan("CR", "20'");
    const first = await run("camera", "room", "CR", "B01", "--name", "Corridor 2", "--area", "1,1 11,1.4");
    expect(first["room"]).toMatchObject({ room: "Corridor 2", kind: "corridor", takes: 4, has: 0 });
    expect(JSON.stringify(first)).not.toContain("speaker");
    // Again, the same name in other case: the room moves, and the Sheet still has one.
    const again = await run("camera", "room", "CR", "B01", "--name", "corridor 2", "--area", "1,1 6,1.4");
    expect(again["replaced"]).toBe(true);
    expect(again["rooms"]).toEqual(["corridor 2"]);
    expect(again["room"]).toMatchObject({ kind: "corridor", takes: 2 });
    const office = await run("camera", "room", "CR", "B01", "--name", "Office 201", "--area", "6,3 8,5");
    expect((office["room"] as { hint: string }).hint).toContain("counts cameras by size only for corridors");
    const removed = await run("camera", "room", "CR", "B01", "--name", "Office 201", "--remove");
    expect((removed["rooms"] as { room: string }[]).map((one) => one.room)).toEqual(["corridor 2"]);
    const reply = await runCommand(root, ["camera", "room", "CR", "B01", "--name", "Office 201", "--remove"]);
    expect(reply.ok).toBe(false);
  }, 60_000);

  it("makes paging room redraw a room of the same name too", async () => {
    await run("job", "new", "PR", "--name", "PR");
    await plan("PR", "20'");
    await run("paging", "room", "PR", "B01", "--name", "Stair A", "--area", "1,1 2,2", "--high");
    const again = await run("paging", "room", "PR", "B01", "--name", "Stair A", "--area", "1,1 3,3");
    const rooms = again["rooms"] as { room: string; high?: boolean }[];
    expect(rooms).toHaveLength(1);
    expect(rooms[0]).toMatchObject({ room: "Stair A", high: true });
  }, 60_000);

  it("counts a camera hung just outside an outline, not one in the next room", async () => {
    await run("job", "new", "Edge", "--name", "Edge");
    await run("block", "add", "Edge", "--name", "Axis P3245-LV", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N50");
    await plan("Edge", "20'");
    await run("camera", "room", "Edge", "B01", "--name", "Corridor 2", "--area", "1,1 11,1.4");
    // 1 in is 20 ft: 0.6 ft past the edge counts, 4 ft past does not.
    await run("device", "add", "Edge", "--block", "Axis P3245-LV", "--sheet", "B01", "--at", "2,1.43");
    await run("device", "add", "Edge", "--block", "Axis P3245-LV", "--sheet", "B01", "--at", "4,1.6");
    const rooms = (await run("camera", "coverage", "Edge", "B01"))["rooms"] as Rooms;
    expect(outlined(rooms).map((one) => [one.place, one.takes, one.has])).toEqual([["Corridor 2", 4, 1]]);
  }, 60_000);
});

describe("parking decks", () => {
  it("counts a four-head multisensor as a 360, names the job's multisensor, and names the domes on open deck", async () => {
    await run("job", "new", "Deck", "--name", "Parking Garage Cameras");
    await plan("Deck", "40'");
    // 300 ft by 200 ft: 60,000 sq ft takes 8.
    await run("camera", "room", "Deck", "B01", "--name", "Level 2 deck", "--area", "1,1 8.5,6");
    await run("device", "add", "Deck", "--block", "i-PRO WV-S4576L", "--sheet", "B01", "--at", "3,3");
    await run("device", "add", "Deck", "--block", "i-PRO WV-S8544L", "--sheet", "B01", "--at", "6,3");
    const aisle = ((await run("device", "add", "Deck", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,4"))["changes"] as { added: string[] }).added;
    await run("device", "add", "Deck", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "2,5", "--location", "Stair 1");
    const rooms = (await run("camera", "coverage", "Deck", "B01"))["rooms"] as Rooms & { places: { camera: string; otherCameras?: number }[] };
    expect(outlined(rooms).map((one) => [one.place, one.takes, one.has])).toEqual([["Level 2 deck", 8, 2]]);
    expect(rooms.places[0]!.camera).toBe("i-PRO WV-S8544L");
    expect(rooms.extraDomes).toHaveLength(1);
    expect(rooms.extraDomes![0]!.tags).toHaveLength(1);
    expect(JSON.stringify(aisle)).toContain(rooms.extraDomes![0]!.tags[0]!);
    expect(rooms.hint).toContain("stands on open deck, away from the stairs, ramps, elevators and ways in");
  }, 60_000);

  it("gives a roof deck and a deck at grade no 360 count", async () => {
    await run("job", "new", "Roof", "--name", "Parking Garage Cameras");
    await run("sheet", "add", "Roof", "--section", "B", "--name", "Roof Level", "--floor", "R");
    await plan("Roof", "40'", "B02");
    await run("device", "add", "Roof", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B02", "--at", "5,4");
    const room = (await run("camera", "room", "Roof", "B02", "--name", "Roof deck", "--area", "1,1 8.5,6"))["room"] as { level?: string; takes?: number; hint: string };
    expect(room.level).toBe("roof");
    expect(room.takes).toBeUndefined();
    const rooms = (await run("camera", "coverage", "Roof", "B02"))["rooms"] as Rooms;
    expect(outlined(rooms)).toEqual([]);
    expect(rooms.hint).toContain("an open roof deck takes its cameras on its light poles");
    expect(rooms.hint).not.toContain("outline each deck");
  }, 60_000);
});

describe("rooms the plan's words name", () => {
  const box = (text: string, at: { xIn: number; yIn: number }, turned = false) => ({ text, x0: at.xIn - 0.1, y0: at.yIn - 0.03, x1: at.xIn + 0.1, y1: at.yIn + 0.03, ...(turned ? { turned: true } : {}) });
  const shortOf = (job: string, words: ReturnType<typeof box>[]) => {
    const doc = openJob(root, job).document;
    const sheet = allSheets(doc).find((one) => one.id === "B1")! as Sheet;
    const cameras = doc.devices.filter((device) => isCamera(doc as never, device));
    const spots = cameraSpots(doc as never, sheet);
    return { found: roomsShort(sheet, cameras, spots, words, false, () => false, { sheets: allSheets(doc) }), spots };
  };

  it("needs a camera in a locker room, not a view through walls nobody traced", async () => {
    await run("job", "new", "Lk", "--name", "Lk");
    await run("block", "add", "Lk", "--name", "Axis P3245-LV", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N50");
    await plan("Lk", "20'");
    await run("device", "add", "Lk", "--block", "Axis P3245-LV", "--sheet", "B01", "--at", "8,6");
    const { spots } = shortOf("Lk", []);
    const ring = spots[0]!.cone[0]!;
    const mid = { xIn: ring.reduce((sum, p) => sum + p.xIn, 0) / ring.length, yIn: ring.reduce((sum, p) => sum + p.yIn, 0) / ring.length };
    // The view takes in the word, but the camera stands more than 15 ft away.
    expect(Math.hypot(mid.xIn - 8, mid.yIn - 6) * 20).toBeGreaterThan(15);
    const { found } = shortOf("Lk", [box("LOCKERS", mid)]);
    expect(found.short.map((one) => one.kind)).toEqual(["lockers"]);
    // A corridor's camera aims down it: within 50 ft its view counts.
    const corridor = shortOf("Lk", [box("CORRIDOR", mid)]).found;
    expect(corridor.short).toEqual([]);
  }, 60_000);

  it("reads a leader-line label as the room outlined under its name, and leaves the floor below's studio off", async () => {
    await run("job", "new", "Lbl", "--name", "Lbl");
    await plan("Lbl", "20'");
    await run("sheet", "floor", "Lbl", "B01", "--floor", "5");
    await run("sheet", "add", "Lbl", "--section", "B", "--name", "Level 4", "--floor", "4");
    await run("camera", "room", "Lbl", "B01", "--name", "CORRIDOR A", "--area", "1,1 6,1.4");
    const { found } = shortOf("Lbl", [box("EXISTING CORR. A", { xIn: 8, yIn: 4 }), box("STUDIO 4E", { xIn: 9, yIn: 5 }), box("STUDIO 5A", { xIn: 7, yIn: 5.5 })]);
    expect(found.short.filter((one) => one.from === "plan").map((one) => one.name)).toEqual(["STUDIO 5A"]);
    // Each word is on the plan: with no outline and no floor 4, both would be listed.
    const plain = shortOf("Lbl", [box("EXISTING CORR. B", { xIn: 8, yIn: 4 }), box("STUDIO 7E", { xIn: 9, yIn: 5 })]).found;
    expect(plain.short.filter((one) => one.from === "plan").map((one) => one.name)).toEqual(["EXISTING CORR. B", "STUDIO 7E"]);
    expect(found.unmeasured).toEqual([]);
  }, 60_000);

  it("reads the plan's match line from its pair of labels and drops the words past it", async () => {
    const labels = [box("Match Line (SEC-B01W)", { xIn: 12, yIn: 3 }, true), box("Match Line (SEC-B01E)", { xIn: 12.4, yIn: 3 }, true)];
    expect(planMatchLines(labels)).toEqual([{ a: { xIn: 12.2, yIn: -1000 }, b: { xIn: 12.2, yIn: 1000 } }]);
    expect(planMatchLines([labels[0]!])).toEqual([]);
    const doc = openJob(root, "Lbl").document;
    const sheet = allSheets(doc).find((one) => one.id === "B1")! as Sheet;
    const words = [...labels, box("STUDIO B", { xIn: 13, yIn: 8 }), box("STUDIO C", { xIn: 9, yIn: 8 })];
    const shown = wordsShownOn(sheet, words, [{ xIn: 5, yIn: 5 }]).map((one) => one.text);
    expect(shown).toContain("STUDIO C");
    expect(shown).not.toContain("STUDIO B");
    expect(wordsShownOn(sheet, words.slice(2), [{ xIn: 5, yIn: 5 }]).map((one) => one.text)).toEqual(["STUDIO B", "STUDIO C"]);
    // A view cone stops at the line, on the Sheet's side.
    const cut = matchLineCut(sheet, labels, [{ placement: { kind: "placed", sheetId: sheet.id, xIn: 5, yIn: 5 } } as never]);
    const cone = cut!([[{ xIn: 11, yIn: 2 }, { xIn: 14, yIn: 2 }, { xIn: 14, yIn: 4 }, { xIn: 11, yIn: 4 }]]);
    expect(Math.max(...cone.flat().map((p) => p.xIn))).toBeCloseTo(12.2);
  }, 60_000);
});
