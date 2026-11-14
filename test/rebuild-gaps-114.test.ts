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
  });
  it("a closet named for its building prints the building once", () => {
    expect(withBuilding("Main Building", "Main Building")).toBe("Main Building");
    expect(withBuilding("IDF 1", "Gym")).toBe("IDF 1, Gym");
    const all = [{ name: "Main Building", building: "Main Building" }, { name: "Main Building", building: "Annex" }];
    expect(closetText({ name: "Main Building", room: "", building: "Main Building" }, all)).toBe("Main Building");
    expect(closetText({ name: "Main Building", room: "", building: "Annex" }, all)).toBe("Main Building, Annex");
  });
});
