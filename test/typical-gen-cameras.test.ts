import { describe, expect, it } from "vitest";
import {
  CAMERA_N1,
  COLUMBIA_CAMERAS,
  EDC_CAMERAS,
  GALAXY_CAMERAS,
  MADISON_550_CAMERAS,
  ROCK_CENTER_CAMERAS,
  cameraHeightProblems,
  chainWiring,
  drawingToSvg,
  findCollisions,
  findCrossings,
  generateTypical,
  type TypicalSpec,
} from "../src/document/typical-gen/index.ts";
import { symbolAsset } from "../src/document/typical-gen/symbols/index.ts";
import { CAMERAS, MOUNTS } from "../src/document/typical-gen/camera-catalog.ts";
// @ts-expect-error plain JS module
import { CAMERA_REVIEW } from "../scripts/typical-gen/review-cameras.mjs";
// @ts-expect-error plain JS module
import { anchorOf } from "../scripts/typical-gen/regions.mjs";

/** Camera typical library: every preset generates clean, with legal heights and vector art only. */

const ALL: [string, TypicalSpec][] = [
  ["Rock Center N1", CAMERA_N1],
  ...ROCK_CENTER_CAMERAS.map((s) => [`Rock Center ${s.code}`, s] as [string, TypicalSpec]),
  ...MADISON_550_CAMERAS.map((s) => [`550 Madison ${s.code}`, s] as [string, TypicalSpec]),
  ...COLUMBIA_CAMERAS.map((s) => [`Columbia ${s.code}`, s] as [string, TypicalSpec]),
  ...GALAXY_CAMERAS.map((s) => [`Galaxy ${s.code}`, s] as [string, TypicalSpec]),
  ...EDC_CAMERAS.map((s) => [`EDC ${s.code}`, s] as [string, TypicalSpec]),
];

describe("camera typicals", () => {
  it("reproduce every camera typical in Schneider's four jobs (12 + 20 + 5 + 17)", () => {
    expect(ROCK_CENTER_CAMERAS.length + 1).toBe(12);
    expect(MADISON_550_CAMERAS).toHaveLength(20);
    expect(COLUMBIA_CAMERAS).toHaveLength(5);
    expect(GALAXY_CAMERAS).toHaveLength(17);
  });

  it.each(ALL)("%s: generates with zero collisions and no crossing wires", (_, spec) => {
    const t = generateTypical(spec);
    expect(findCollisions(t.drawing)).toEqual([]);
    expect(t.report.crossings).toBe(0);
  });

  it.each(ALL)("%s: vector only (no <image>, no raster data URI)", (_, spec) => {
    const svg = drawingToSvg(generateTypical(spec).drawing, 100, 0.1);
    expect(svg).not.toMatch(/<image|data:image/);
  });

  it.each(ALL)("%s: mounting heights are legal (ADA 307.2, 307.4; below the ceiling)", (_, spec) => {
    expect(cameraHeightProblems(spec)).toEqual([]);
  });

  it.each(ALL)("%s: every keyed part is in the key list", (_, spec) => {
    const keyed = spec.parts.filter((p) => p.keyed !== false);
    const words = generateTypical(spec).drawing.prims.filter((p) => p.t === "text").map((p) => (p.t === "text" ? p.s : ""));
    for (const p of keyed) expect(words.join("\n")).toContain((p.keyText ?? p.label).split(" ")[0]!);
  });

  it("a ceiling camera under 80 in is caught; a job override that puts a wall camera too low is flagged", () => {
    const n1 = EDC_CAMERAS[0]!;
    const lowCeiling = { ...n1, context: { ...n1.context, ceilingIn: 82 } };
    expect(cameraHeightProblems(lowCeiling).join()).toMatch(/headroom/);
    const wall = EDC_CAMERAS[2]!;
    const low = { ...wall, overrides: { CAM: { heightIn: 60, ref: "floor" as const } } };
    expect(cameraHeightProblems(low).join()).toMatch(/headroom/);
    expect(cameraHeightProblems(low).join()).toMatch(/sticks out/);
  });

  it("the library covers interior and exterior, every mount and every form factor", () => {
    const lib = [CAMERA_N1, ...ROCK_CENTER_CAMERAS, ...MADISON_550_CAMERAS, ...COLUMBIA_CAMERAS, ...GALAXY_CAMERAS, ...EDC_CAMERAS];
    const mounts = new Set(lib.flatMap((s) => (s.context.kind === "ceiling" ? (s.context.views ?? []).map((v) => v.mount) : [])));
    for (const m of ["recessed", "surface", "pendant", "recessedWall", "surfaceWall", "wallArm", "corner", "pole", "soffit", "elevatorCab", "elevatorCorner"]) expect(mounts).toContain(m);
    const forms = new Set(lib.flatMap((s) => s.parts.filter((p) => p.kind === "camera" || p.kind === "sensorUnit").map((p) => Object.values(CAMERAS).find((c) => `${c.maker} ${c.model}` === p.productId)?.form)));
    for (const f of ["dome", "miniDome", "bullet", "fisheye", "multiSensor", "dualLens"]) expect(forms).toContain(f);
    const ext = lib.filter((s) => s.context.kind === "ceiling" && s.context.views?.some((v) => v.exterior));
    expect(ext.length).toBeGreaterThan(10);
    for (const maker of ["Verkada", "i-PRO", "Hanwha", "Axis"]) expect(lib.some((s) => s.parts.some((p) => p.productId.startsWith(maker)))).toBe(true);
  });

  it("every catalog part with art names a real symbol", () => {
    for (const p of [...Object.values(CAMERAS), ...Object.values(MOUNTS)]) if (p.art) expect(symbolAsset(p.art).prims.length).toBeGreaterThan(0);
  });

  it("chain wiring: Rock Center Q2 runs surge protector then outlet, ground off the lug, nothing crossing", () => {
    const q2 = ROCK_CENTER_CAMERAS.find((s) => s.code === "Q2")!;
    const w = chainWiring(q2);
    const ids = w.deviceBoxes.map((d) => q2.parts.find((p) => p.id === d.id)!.kind);
    expect(ids.slice(0, 3)).toEqual(["surgeProtector", "telecomOutlet", "camera"]);
    expect(w.deviceBoxes[0]!.box.y).toBeLessThan(w.deviceBoxes[1]!.box.y);
    expect(w.segments.some((s) => s.net.startsWith("G"))).toBe(true);
    expect(findCrossings(w.segments)).toEqual([]);
  });

  it("review regions: every camera region names a preset and anchors on its title", () => {
    const jobs: Record<string, TypicalSpec[]> = { rc: ROCK_CENTER_CAMERAS, "550": MADISON_550_CAMERAS, col: COLUMBIA_CAMERAS, gx: GALAXY_CAMERAS };
    expect(CAMERA_REVIEW).toHaveLength(53);
    for (const r of CAMERA_REVIEW as { job: string; s: number[]; rect: number[] }[]) {
      const [job, code] = r.job.split("-");
      const spec = jobs[job!]!.find((s) => s.code === code);
      expect(spec, r.job).toBeTruthy();
      const [x, y] = anchorOf(generateTypical(spec!).drawing.prims, { tag: "title", at: "anchor" });
      expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
      expect(r.s[0]).toBeGreaterThan(r.rect[0]!);
      expect(r.s[0]).toBeLessThan(r.rect[2]!);
    }
  }, 30_000); // generates all 53 camera typicals
});
