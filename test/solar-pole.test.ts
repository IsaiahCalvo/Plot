// Solar camera poles (clickup-rebuilds gaps/shared.md S10 items 1, 2, 6 and S27's CR63-E kit):
// the Gridless Sentry 2 pole (M11, SOL Block, cable SL), Verkada's CR63-E on its solar kit (Q9),
// the pole elevation view, and a Device as a cable's home.
import path from "node:path";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { defaultCableTypes } from "../src/document/cable-types.ts";
import { defaultStencil } from "../src/document/device.ts";
import { EDC_BLOCK_DEFAULTS } from "../src/document/block-defaults.ts";
import { SOLAR_CR63_Q9, SOLAR_M11 } from "../src/document/typical-gen/presets/solar-pole.ts";
import { elevView } from "../src/document/typical-gen/elev-view.ts";
import { resolveHeights } from "../src/document/typical-gen/heights.ts";
import { keyNumbers } from "../src/document/typical-gen/parts.ts";
import type { ElevContext, TypicalSpec } from "../src/document/typical-gen/types.ts";

const AERIAL = path.resolve("scripts/demo/demo-aerial.png");

const { ok } = useJob(async ({ ok }) => {
  await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
  await ok("sheet", "scale", JOB, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
});

type Cells = Record<string, string>;
async function cableRows(): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", JOB, "cable")) as { rows?: { cells: Cells }[]; groups?: { rows: { cells: Cells }[] }[] };
  return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((g) => g.rows.map((r) => r.cells));
}

function poleView(spec: TypicalSpec) {
  const ctx = spec.context as ElevContext;
  return elevView(ctx.views[0]!, spec.parts, resolveHeights(spec).aff, keyNumbers(spec), 0, 0);
}

describe("the solar library (Camden gap 1, Cape May gap 4)", () => {
  const lib = builtinTypicalsLibrary();
  it("ships M11 (Gridless Sentry 2) and Q9 (Verkada CR63-E), with part counts the BOM buys", () => {
    const m11 = lib.typicals.find((t) => t.id === "lib-misc-m11")!;
    expect(m11.subtitle).toBe("Solar Camera Pole, Gridless Sentry 2");
    expect(m11.parts.find((p) => p.partNumber === "GSX-SP-2")?.qty).toBe(2);
    expect(m11.parts.find((p) => p.partNumber === "GSX-019")?.qty).toBe(2);
    expect(m11.parts.find((p) => p.partNumber === "GSX-024")?.qty).toBe(2);
    expect(m11.parts.map((p) => p.partNumber)).toEqual(["GS2-LTE-3", "GSX-001", "GSX-SP-2", "GSX-019", "GSX-024", "GS-LIC-3Y", ""]);
    const q9 = lib.typicals.find((t) => t.id === "lib-camera-q9")!;
    expect(q9.kind).toBe("camera");
    expect(q9.parts.map((p) => p.partNumber)).toEqual(["CR63-512E-HW", "ACC-SOLP-100W-1", "ACC-MNT-SOLP-1", "ACC-BAT-430WH-E-1", "ACCX-TAP-DC100-E", "ACC-POLE-1"]);
    expect(q9.defaultCable).toEqual({ kind: "none" });
  });

  it("has the SOL and Verkada CR63-E Blocks and the solar DC cable SL", () => {
    const stencil = defaultStencil();
    expect(stencil.blocks.find((b) => b.id === "block-sol")?.name).toBe("SOL");
    expect(stencil.blocks.find((b) => b.id === "block-vk-cr63")?.name).toBe("Verkada CR63-E");
    expect(EDC_BLOCK_DEFAULTS["block-sol"]).toBe("lib-misc-m11");
    expect(EDC_BLOCK_DEFAULTS["block-vk-cr63"]).toBe("lib-camera-q9");
    expect(defaultCableTypes().find((c) => c.code === "SL")?.application).toBe("Solar DC (Panel to Battery Unit)");
  });
});

describe("pole elevation (Camden gap 2)", () => {
  it("stands the pole on finished grade, no ceiling, drawn full height behind the gear", () => {
    const view = poleView(SOLAR_M11);
    const words = view.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
    expect(words).toContain("Finished Grade");
    expect(words).not.toContain("Finished Ceiling");
    const pole = view.prims.find((p) => p.t === "rect" && p.tag === "part:POLE")!;
    const grade = view.prims.find((p) => p.t === "line" && p.tag === "floor")!;
    if (pole.t !== "rect" || grade.t !== "line") throw new Error("shapes");
    // 18 ft of pole at 1/4" = 1'-0", top to grade, its own 4 in wide.
    expect(pole.y + pole.h).toBeCloseTo(grade.y1, 6);
    expect(pole.h).toBeCloseTo(216 / 48, 6);
    expect(pole.w).toBeCloseTo(4 / 48, 6);
    // The pole draws first: everything strapped to it covers it.
    const first = view.prims.findIndex((p) => typeof p.tag === "string" && p.tag.startsWith("part:"));
    expect(view.prims[first]!.tag).toBe("part:POLE");
  });

  it("keeps the two panel pairs side by side at one height", () => {
    const aff = resolveHeights(SOLAR_M11).aff;
    expect(aff.PV1).toBe(186);
    expect(aff.PV2).toBe(186);
  });

  it("draws Verkada's 100 W panel at its datasheet size", () => {
    const panel = SOLAR_CR63_Q9.parts.find((p) => p.id === "PV")!;
    expect(panel.size).toEqual({ w: 30.12, h: 29.92, d: 1.18 });
    expect(poleView(SOLAR_CR63_Q9).prims.some((p) => p.tag === "part:PV" && p.t === "line")).toBe(true);
  });
});

describe("a Device as a cable's home (Camden gap 6)", () => {
  it("runs the pole's cameras to the Sentry's PoE ports, measured, and Land all leaves them there", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "100");
    await ok("device", "add", JOB, "--block", "SOL", "--sheet", "B01", "--at", "20,12", "--location", "Camera Pole", "--mountHeight", "10'-0\"");
    await ok("device", "add", JOB, "--block", "Verkada CD63", "--sheet", "B01", "--at", "20.2,12", "--location", "Camera Pole", "--mountHeight", "12'-0\"", "--typical", "N12", "--switch", "SOL-1-01", "--switchPort", "PoE 1");
    const devices = (await ok("device", "list", JOB)) as { device: string; typical: string }[];
    expect(devices.find((d) => d.device === "SOL-1-01")?.typical).toBe("M11");
    const row = (await cableRows()).find((r) => r.From === "C-1-01")!;
    expect(row["Termination Location"]).toBe("SOL-1-01, Camera Pole");
    expect(row.To).toBe("SOL-1-01 port PoE 1");
    expect(row.Pathway).toBe("Estimate: to SOL-1-01");
    // A few feet across the plan, 2 ft up the pole, the slack: an estimate rounds up to 5 ft.
    expect(row.Length).toMatch(/^\d+ ft$/);
    expect(Number.parseInt(row.Length!, 10)).toBeLessThanOrEqual(20);
    // A camera with no Switch typed waits for the closet; the pole's camera stays on the Sentry.
    await ok("device", "add", JOB, "--block", "Verkada CD63", "--sheet", "B01", "--at", "8,8", "--location", "Lobby");
    await ok("closet", "land-all", JOB);
    const after = (await cableRows()).find((r) => r.From === "C-1-01")!;
    expect(after["Termination Location"]).toBe("SOL-1-01, Camera Pole");
    expect((await cableRows()).find((r) => r.From === "C-1-02")?.["Termination Location"]).toBe("MDF (100)");
    // Its cable ends on the pole: the riser and MDF's patch panel leave it off, and it has no closet.
    const riser = (await ok("riser", "show", JOB)) as { groups: { devices: string[] }[] };
    expect(riser.groups.flatMap((g) => g.devices)).toEqual(["C-1-02"]);
    const listed = (await ok("device", "list", JOB)) as { device: string; closet?: string | null }[];
    expect(listed.find((d) => d.device === "C-1-01")?.closet ?? null).toBeNull();
    expect(JSON.stringify(await ok("page", "show", JOB, "G01"))).not.toContain('"C-1-01"');
  });

  it("measures along a home run drawn to the Device's tag", async () => {
    await ok("device", "add", JOB, "--block", "SOL", "--sheet", "B01", "--at", "10,12", "--location", "Lot Pole");
    await ok("device", "add", JOB, "--block", "Verkada CD63", "--sheet", "B01", "--at", "14,12", "--location", "Lot", "--switch", "SOL-1-01");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "14,12 14,14 10,14 10,12", "--to", "SOL-1-01", "--devices", "C-1-01");
    const row = (await cableRows()).find((r) => r.From === "C-1-01")!;
    expect(row.Pathway).toBe("Home run to SOL-1-01");
    // 8 in of run at 400 ft to 13.25 in, plus 10 ft slack.
    expect(Number.parseInt(row.Length!, 10)).toBe(Math.ceil((8 * 400) / 13.25 + 10));
  });
});
