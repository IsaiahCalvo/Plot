import { cameraAreaCoverage, cameraSpots, modelView, type PurposeFor } from "../document/camera-area.ts";
import { cameraKinds, defaultLevel, levelName, levelOf, planSpots, sameCamera, type CameraKind } from "../document/camera-plan.ts";
import { paperInPerFt } from "../document/range-resolve.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { DORI_PURPOSES, purposeOf, type ViewPurpose } from "../document/view-cone.ts";
import type { ZoneGeom } from "../document/zones.ts";
import { zoneRoomLabel } from "../document/zones.ts";
import { arg, ArgsError, flag, num } from "./args.ts";
import { read, type Command } from "./command-types.ts";
import { findSheetRef } from "./refs.ts";

type Ring = { xIn: number; yIn: number }[];

/** The rooms and areas on a Sheet you can name: outlined rooms and areas (zones), and Sheet areas (`sheet area add --name`). */
function namedAreas(sheet: Sheet): { name: string; ring: Ring }[] {
  const zones = sheet.shapes.flatMap((shape) => (shape.geom.kind === "zone" ? [{ name: zoneRoomLabel(shape.geom as ZoneGeom), ring: (shape.geom as ZoneGeom).points.map((p) => ({ xIn: p.xIn, yIn: p.yIn })) }] : []));
  const floors = (sheet.floorAreas ?? []).flatMap((area) => (area.name ? [{ name: area.name, ring: [{ xIn: area.xIn, yIn: area.yIn }, { xIn: area.xIn + area.widthIn, yIn: area.yIn }, { xIn: area.xIn + area.widthIn, yIn: area.yIn + area.heightIn }, { xIn: area.xIn, yIn: area.yIn + area.heightIn }] }] : []));
  return [...zones, ...floors].filter((one) => one.name.trim() && one.ring.length >= 3);
}

/** --area: two corners (a rectangle) or an outline, Viewport inches, or the name of a room or area on the Sheet. */
function ringArg(text: string, sheet: Sheet): { ring: Ring; name?: string } {
  if (/[a-z]/i.test(text)) {
    const key = text.trim().toLowerCase();
    const areas = namedAreas(sheet);
    const found = areas.filter((one) => one.name.trim().toLowerCase() === key);
    if (found.length === 1) return { ring: found[0]!.ring, name: found[0]!.name };
    if (found.length > 1) throw new ArgsError(`${drawingNumber(sheet.id)} has ${found.length} rooms or areas named "${text}". Rename one, or give the outline in Viewport inches.`);
    const names = areas.map((one) => one.name);
    throw new ArgsError(`${drawingNumber(sheet.id)} has no room or area named "${text}". ${names.length ? `Its rooms and areas: ${names.join(", ")}.` : "It has none yet: outline one with plot sheet area add --name, or give the outline in Viewport inches."}`);
  }
  const points = text.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  if (points.some((p) => p.length !== 2 || p.some((n) => !Number.isFinite(n)))) throw new ArgsError(`--area takes Viewport inches as "x,y x,y x,y", or a room or area name, not "${text}".`);
  const ring = points.map(([xIn, yIn]) => ({ xIn: xIn!, yIn: yIn! }));
  if (ring.length === 2) return { ring: [ring[0]!, { xIn: ring[1]!.xIn, yIn: ring[0]!.yIn }, ring[1]!, { xIn: ring[0]!.xIn, yIn: ring[1]!.yIn }] };
  if (ring.length < 3) throw new ArgsError('--area needs two corners or three points at least, like --area "10,2 20,8".');
  return { ring };
}

const sqFt = (n: number): string => Math.round(n).toLocaleString("en-US");
const plural = (n: number, product: string): string => `${n} ${product}${n === 1 ? "" : "s"}`;

/** The second hint: what the rest takes at this level, each kind alone, and the mix at the spots Plot found. */
function planWords(level: ViewPurpose, restSqFt: number, kinds: readonly CameraKind[], plan: { disc: CameraKind; spots: number; dome: CameraKind | null; domes: number } | null): string {
  const at = `At ${levelName(level)}`;
  if (restSqFt <= 0) return `${at}, the cameras see the whole area.`;
  const alone = kinds.map((one) => `${plural(Math.max(1, Math.ceil(restSqFt / one.sqFtEach)), one.product)}${one.onJob ? "" : " (not on the job yet)"}`);
  const domes = plan?.dome && plan.domes > 0 ? `about ${plural(plan.domes, plan.dome.product)} aimed at the gaps${plan.spots > 0 ? " left" : ""}, such as from a building wall` : "";
  const mix = plan && plan.spots > 0 ? ` A mix: ${plural(plan.spots, plan.disc.product)} at the spots under "spots"${domes ? `, and ${domes}` : ""}. A hint only: check the spots on the plan.` : domes ? ` The gaps are small: ${domes}.` : "";
  return `${at}, the part no camera sees, about ${sqFt(restSqFt)} sq ft, takes ${alone.join(", or ")}, edge to edge.${mix}`;
}

export const CAMERA_COVERAGE_COMMANDS: Command[] = [
  {
    name: "camera coverage",
    usage: 'plot camera coverage <job> <sheet> [--area "x,y x,y" | "x,y x,y x,y ..." | "<room or area name>"] [--level detect|observe|recognize|identify] [--model CH63-E [--height 25]]',
    summary: "How much floor each camera on a scaled plan sees: its maker's field of view, aimed as you set it, out to where its picture still holds the level's pixels (Detect 25, Observe 62, Recognize 125, Identify 250 a meter, IEC 62676-4), stopped at traced Walls. --level picks the level for every camera; with none each keeps its own. --area, two corners or an outline in Viewport inches, or the name of a room, area or Sheet area on the plan, adds the share of that area the cameras see at each level, the spot farthest from any view, how many of each camera kind on the job it takes, a dome and a multisensor from the library when the job has none, and spots for multisensors over the parts nobody sees. With no --level an area is measured at Detect when every camera there is an outdoor model (an open outdoor area), else at Observe. --model, with --height in feet, adds a camera you have not placed yet. A hint only: it writes nothing and never fails a check.",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const host = doc as unknown as Parameters<typeof cameraSpots>[0];
        const model = flag(args, "model");
        const height = num(args, "height");
        const levelText = flag(args, "level");
        const picked = levelText !== undefined ? levelOf(levelText) : null;
        if (levelText !== undefined && !picked) throw new ArgsError(`--level is detect, observe, recognize or identify, not "${levelText}".`);
        if (height !== undefined && !(height > 0 && height < 200)) throw new ArgsError("--height is the camera's mount height in feet, like 25.");
        if (height !== undefined && model === undefined) throw new ArgsError("--height goes with --model: the camera you have not placed yet.");
        if (model !== undefined && !modelView(model, height ?? null)) throw new ArgsError(`Plot has no field of view for ${model}. Give a camera model Plot knows, like CH63-E or CD63-E.`);
        const number = drawingNumber(sheet.id);
        const row = (spot: ReturnType<typeof cameraSpots>[number]) => ({ tag: spot.device.name, camera: spot.product, purpose: purposeOf(spot.purpose).label, reachFt: spot.reachFt, angleDeg: spot.angleDeg, ...(spot.heads > 1 ? { heads: spot.heads } : {}), seesSqFt: spot.sqFt });
        const areaText = flag(args, "area");
        if (!areaText) {
          const spots = cameraSpots(host, sheet, picked ? () => picked : undefined);
          const view = model !== undefined ? modelView(model, height ?? null, picked ?? undefined) : null;
          return { sheet: number, ...(picked ? { level: purposeOf(picked).label } : {}), cameras: spots.map(row), ...(view ? { model: view } : {}), ...(spots.length ? {} : { note: "No camera here with a lens Plot knows, or the plan has no scale." }) };
        }
        const { ring, name } = ringArg(areaText, sheet);
        const own = cameraSpots(host, sheet);
        const fallback = defaultLevel(own.length ? own.map((one) => one.product) : model ? [model] : []);
        const level = picked ?? fallback.level;
        // With no --level a camera keeps a level you set on it; the rest take the area's.
        const purposeFor: PurposeFor = picked ? () => picked : (device) => device.view?.purpose ?? fallback.level;
        const found = cameraAreaCoverage(host, sheet, ring, purposeFor);
        const perFt = paperInPerFt(sheet);
        if (!found || !perFt) throw new ArgsError(`${number} has no scale, so Plot can't measure the area. Set one with plot sheet scale.`);
        const view = model !== undefined ? modelView(model, height ?? null, level) : null;
        const takes = [...found.takes, ...(view && !found.takes.some((one) => sameCamera(one.product, view.product)) ? [{ product: view.product, sqFtEach: view.sqFt, atLeast: Math.max(1, Math.ceil(found.areaSqFt / view.sqFt)) }] : [])];
        const words = takes.map((one) => `at least ${one.atLeast} ${one.product}${one.atLeast === 1 ? "" : "s"} (each sees about ${one.sqFtEach.toLocaleString("en-US")} sq ft)`);
        const hint = found.coveredPercent >= 100
          ? `The cameras see all of this area, about ${found.areaSqFt.toLocaleString("en-US")} sq ft.`
          : `The cameras see ${found.coveredPercent}% of this area, about ${found.areaSqFt.toLocaleString("en-US")} sq ft.${found.farthestAt ? ` The spot farthest from any view is ${found.farthestFt} ft out, at ${found.farthestAt.xIn},${found.farthestAt.yIn}.` : ""}${words.length ? ` Edge to edge, the area takes ${words.join(", or ")}; overlap and walls take more.` : ""}`;
        const levels = DORI_PURPOSES.map((one) => {
          const at = one.id === level ? found : cameraAreaCoverage(host, sheet, ring, () => one.id);
          return { level: one.label, pxPerM: one.pxPerM, coveredPercent: at?.coveredPercent ?? 0 };
        });
        const kinds = cameraKinds(host as never, level, model ? { model, heightFt: height ?? null } : null);
        const restSqFt = found.coveredPercent >= 100 ? 0 : Math.round(found.missed.length * found.sampleSqFt);
        const disc = [...kinds].filter((one) => one.sweepDeg >= 300).sort((a, b) => b.sqFtEach - a.sqFtEach)[0] ?? null;
        const dome = [...kinds].filter((one) => one.sweepDeg < 300).sort((a, b) => b.sqFtEach - a.sqFtEach)[0] ?? null;
        const planned = disc && restSqFt > 0 ? planSpots(found.missed, found.sampleSqFt, perFt, disc, dome?.sqFtEach ?? 0) : null;
        const domes = planned && dome ? Math.ceil(planned.restSqFt / dome.sqFtEach) : 0;
        return {
          sheet: number,
          ...(name ? { areaName: name } : {}),
          level: purposeOf(level).label,
          levelWhy: picked ? `${purposeOf(level).label}, as you picked` : fallback.why,
          area: { sqFt: found.areaSqFt, coveredPercent: found.coveredPercent, ...(found.farthestAt ? { farthestFromViewFt: found.farthestFt, farthestAt: `${found.farthestAt.xIn},${found.farthestAt.yIn}` } : {}) },
          levels,
          takes,
          hint,
          mix: kinds.map((one) => ({ camera: one.product, onJob: one.onJob, ...(one.heightFt !== null ? { heightFt: one.heightFt } : {}), reachFt: one.reachFt, seesSqFt: one.sqFtEach, forArea: Math.max(1, Math.ceil(found.areaSqFt / one.sqFtEach)), forRest: restSqFt > 0 ? Math.max(1, Math.ceil(restSqFt / one.sqFtEach)) : 0 })),
          ...(planned && disc && planned.spots.length ? { spots: planned.spots.map((spot) => ({ camera: disc.product, at: `${spot.at.xIn},${spot.at.yIn}`, seesSqFt: spot.seesSqFt })) } : {}),
          plan: planWords(level, restSqFt, kinds, planned && disc ? { disc, spots: planned.spots.length, dome, domes } : null),
          cameras: found.cameras.map(row),
        };
      }),
  },
];
