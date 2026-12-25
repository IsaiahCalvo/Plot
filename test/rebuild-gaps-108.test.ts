import { describe, expect, it } from "vitest";
import { defaultCableTypes } from "../src/document/cable-types.ts";

/** ClickUp rebuild job 108 (Riverdale board room AV) gap 2: HDMI and HDBaseT runs had no cable code, so no schedule row and no BOM line. */
describe("rebuild gap 108-2: AV cable codes", () => {
  it("ships K2 active optical HDMI and K3 shielded CAT6 HDBaseT", () => {
    const byCode = new Map(defaultCableTypes().map((type) => [type.code, type] as const));
    expect(byCode.get("K2")?.description).toBe("HDMI, Active Optical (AOC)");
    expect(byCode.get("K3")?.description).toMatch(/CAT 6.*Shielded/);
  });
});

describe("rebuild gap 108-2: a job made before K2 shipped", () => {
  it("names the standard code and how to add it", async () => {
    const { parseCableText } = await import("../src/document/device-links.ts");
    const old = defaultCableTypes().filter((type) => type.code !== "K2");
    expect(() => parseCableText("A1,K2", old)).toThrow(/Plot's standard K2 is HDMI Video.*plot cable add <job> --code K2/);
    expect(() => parseCableText("ZZ9", old)).toThrow(/^Cable ZZ9 is not in this Project's Cable Types$/);
  });
});

describe("rebuild gap 108-3: AV heading and BOM system", () => {
  it("an AV Typical with video reads AV; a speaker with none stays Paging", async () => {
    const { typicalHeading } = await import("../src/document/typicals.ts");
    const { typicalSystem } = await import("../src/document/set-schedules/bom-systems.ts");
    const base = { id: "t", kind: "av", family: "V", number: 3, title: "", subtitle: "PTZ Camera", parts: [], operation: { ingress: "", egress: "", fireAlarm: "" }, notes: [] };
    const cam = { ...base, wiring: { parts: [{ id: "CAM", terminals: [{ name: "HDMI OUT", role: "videoOut" }] }], cables: [] } } as never;
    const spk = { ...base, number: 2, subtitle: "Pendant Speaker", wiring: { parts: [{ id: "SP", terminals: [{ name: "TAP", role: "audioIn" }] }], cables: [] } } as never;
    expect(typicalHeading(cam)).toBe("AV Type V3 Detail: PTZ Camera");
    expect(typicalSystem(cam)).toBe("AV");
    expect(typicalHeading(spk)).toBe("Paging Type V2 Detail: Pendant Speaker");
    expect(typicalSystem(spk)).toBe("Paging");
  }, 60_000);
});

describe("rebuild gap 108-8: pendant speaker view", () => {
  it("draws the structure, one suspension cable, a safety cable and the can, not a tile ceiling", async () => {
    const { pendantView } = await import("../src/document/typical-gen/av-pendant.ts");
    const spk = { id: "SPK", kind: "speaker", label: "Pendant Speaker", productId: "JBL Control 65P/T", size: { w: 10.6, h: 17, d: 10.6 }, mount: { heightIn: 0, ref: "floor" }, slot: "ceiling", face: "both", terminals: [] };
    const out = pendantView({ mount: "pendant", caption: "Pendant" }, { cableCallout: ["U1"] } as never, [spk] as never, new Map([["SPK", 1]]), 0, 0);
    const tags = new Set(out.prims.map((p) => p.tag));
    for (const tag of ["structure", "suspensionCable", "safetyCable", "part:SPK", "grille", "fieldCable", "view:pendant"]) expect(tags.has(tag), tag).toBe(true);
    expect(out.prims.filter((p) => p.tag === "suspensionCable").length).toBe(2);
    expect(tags.has("tile")).toBe(false);
  });
});

describe("rebuild gap 104-1: pole speaker view", () => {
  it("draws the pole, bands, bracket, speaker, box and grade", async () => {
    const { poleView } = await import("../src/document/typical-gen/av-pole.ts");
    const spk = { id: "SPK", kind: "speaker", label: "Exterior Speaker", productId: "JBL AWC129", size: { w: 15.4, h: 22.1, d: 14.6 }, mount: { heightIn: 360, ref: "floor" }, slot: "wall", face: "both", terminals: [] };
    const box = { ...spk, id: "BOX", kind: "mountKit", label: "Weatherproof Box", size: { w: 2.5, h: 4.5, d: 2.5 } };
    const out = poleView({ mount: "pole", caption: "Pole" }, { cableCallout: ["16/2"] } as never, [spk, box] as never, new Map([["SPK", 1]]), 0, 0);
    const tags = new Set(out.prims.map((p) => p.tag));
    for (const tag of ["pole", "band", "bracket", "part:SPK", "part:BOX", "grade", "fieldCable", "view:pole"]) expect(tags.has(tag), tag).toBe(true);
    expect(tags.has("ceiling")).toBe(false);
  });
});
