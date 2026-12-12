import { describe, expect, it } from "vitest";
import { roomRepeatsName, withBuilding } from "../src/document/closet-words.ts";
import { closetSpotText } from "../src/document/closet-spot.ts";
import { closetText } from "../src/document/set-schedules/where.ts";

describe("closet words (Kuhl, hub job 114 gaps 7 and 8)", () => {
  it("a room that says the name again is left off", () => {
    expect(roomRepeatsName("PA Backboard", "Paging backboard")).toBe(true);
    expect(closetSpotText({ name: "PA Backboard", room: "Paging backboard" })).toBe("PA Backboard");
    expect(closetSpotText({ name: "MDF", room: "120" })).toBe("MDF (120)");
    expect(closetSpotText({ name: "IDF 2", room: "IDF 210" })).toBe("IDF 2 (IDF 210)");
    expect(roomRepeatsName("IT Room", "Gym")).toBe(false);
    expect(closetSpotText({ name: "IDF 136", room: "136" })).toBe("IDF 136");
  });
  it("a closet named for its building prints the building once", () => {
    expect(withBuilding("Main Building", "Main Building")).toBe("Main Building");
    expect(withBuilding("IDF 1", "Gym")).toBe("IDF 1, Gym");
    const all = [{ name: "Main Building", building: "Main Building" }, { name: "Main Building", building: "Annex" }];
    expect(closetText({ name: "Main Building", room: "", building: "Main Building" }, all)).toBe("Main Building");
    expect(closetText({ name: "Main Building", room: "", building: "Annex" }, all)).toBe("Main Building, Annex");
  });
});

import { drawnPartClashes } from "../src/document/drawn-part-checks.ts";

describe("an EDC order code over a drawn maker part (hub job 114 gap 4)", () => {
  it("LENSPAGHEAD2 over a drawn Bogen PCMSYS3 is no clash; a wrong maker part still is", () => {
    const wiring = { parts: [{ id: "PCM", kind: "amplifier", label: "Head End", productId: "Bogen PCMSYS3", terminals: [] }], cables: [], context: { kind: "net" } };
    const typical = (number: string, maker: string) => ({ id: "t1", code: "V1", kind: "misc", parts: [{ key: 1, description: "Paging Head End", maker, partNumber: number, byOthers: false }], wiring, drawing: { kind: "none" }, notes: [], operation: { ingress: "", egress: "", fireAlarm: "" }, cableLabelRule: "" });
    const host = (number: string, maker: string) => ({ typicals: [typical(number, maker)] as never[], devices: [{ typical: { kind: "ref", typicalId: "t1" } }] });
    expect(drawnPartClashes(host("LENSPAGHEAD2", "Eastern DataComm"))).toEqual([]);
    expect(drawnPartClashes(host("TPU-250", "Bogen"))).toHaveLength(1);
    // OneKey Omega (hub job 85): an owner-furnished row names no product, so it never disagrees with the drawing.
    expect(drawnPartClashes(host("Owner furnished", "Owner furnished"))).toEqual([]);
  });
});
