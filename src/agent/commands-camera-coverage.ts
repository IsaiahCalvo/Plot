import { cameraAreaCoverage, cameraSpots, modelView, purposeWords } from "../document/camera-area.ts";
import { drawingNumber } from "../document/sheet.ts";
import { arg, ArgsError, flag, num } from "./args.ts";
import { read, type Command } from "./command-types.ts";
import { findSheetRef } from "./refs.ts";

/** --area: two corners (a rectangle) or an outline, Viewport inches. */
function ringArg(text: string): { xIn: number; yIn: number }[] {
  const points = text.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  if (points.some((p) => p.length !== 2 || p.some((n) => !Number.isFinite(n)))) throw new ArgsError(`--area takes Viewport inches as "x,y x,y x,y", not "${text}".`);
  const ring = points.map(([xIn, yIn]) => ({ xIn: xIn!, yIn: yIn! }));
  if (ring.length === 2) return [ring[0]!, { xIn: ring[1]!.xIn, yIn: ring[0]!.yIn }, ring[1]!, { xIn: ring[0]!.xIn, yIn: ring[1]!.yIn }];
  if (ring.length < 3) throw new ArgsError('--area needs two corners or three points at least, like --area "10,2 20,8".');
  return ring;
}

/** "CH63-E" and "Verkada CH63-E" are one camera. */
function sameModel(a: string, b: string): boolean {
  const [x, y] = [a, b].map((one) => one.trim().toUpperCase());
  return x === y || x!.endsWith(` ${y}`) || y!.endsWith(` ${x}`);
}

export const CAMERA_COVERAGE_COMMANDS: Command[] = [
  {
    name: "camera coverage",
    usage: 'plot camera coverage <job> <sheet> [--area "x,y x,y" | "x,y x,y x,y ..."] [--model CH63-E [--height 25]]',
    summary: "How much floor each camera on a scaled plan sees: its maker's field of view, aimed as you set it, out to where it still gives an Observe picture (62 pixels a meter), stopped at traced Walls. --area, two corners or an outline in Viewport inches, adds the share of that area the cameras see, the spot farthest from any view, and how many cameras of each model on the plan it takes at the least, views laid edge to edge. --model, with --height in feet, says how many of a camera you have not placed yet the area takes. A hint only: it writes nothing and never fails a check.",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const host = doc as unknown as Parameters<typeof cameraSpots>[0];
        const model = flag(args, "model");
        const height = num(args, "height");
        if (height !== undefined && !(height > 0 && height < 200)) throw new ArgsError("--height is the camera's mount height in feet, like 25.");
        if (height !== undefined && model === undefined) throw new ArgsError("--height goes with --model: the camera you have not placed yet.");
        const view = model !== undefined ? modelView(model, height ?? null) : null;
        if (model !== undefined && !view) throw new ArgsError(`Plot has no field of view for ${model}. Give a camera model Plot knows, like CH63-E or CD63-E.`);
        const number = drawingNumber(sheet.id);
        const row = (spot: ReturnType<typeof cameraSpots>[number]) => ({ tag: spot.device.name, camera: spot.product, purpose: purposeWords(spot.device), reachFt: spot.reachFt, angleDeg: spot.angleDeg, ...(spot.heads > 1 ? { heads: spot.heads } : {}), seesSqFt: spot.sqFt });
        const areaText = flag(args, "area");
        if (!areaText) {
          const spots = cameraSpots(host, sheet);
          return { sheet: number, cameras: spots.map(row), ...(view ? { model: view } : {}), ...(spots.length ? {} : { note: "No camera here with a lens Plot knows, or the plan has no scale." }) };
        }
        const found = cameraAreaCoverage(host, sheet, ringArg(areaText));
        if (!found) throw new ArgsError(`${number} has no scale, so Plot can't measure the area. Set one with plot sheet scale.`);
        const takes = [...found.takes, ...(view && !found.takes.some((one) => sameModel(one.product, view.product)) ? [{ product: view.product, sqFtEach: view.sqFt, atLeast: Math.max(1, Math.ceil(found.areaSqFt / view.sqFt)) }] : [])];
        const words = takes.map((one) => `at least ${one.atLeast} ${one.product}${one.atLeast === 1 ? "" : "s"} (each sees about ${one.sqFtEach.toLocaleString("en-US")} sq ft)`);
        const hint = found.coveredPercent >= 100
          ? `The cameras see all of this area, about ${found.areaSqFt.toLocaleString("en-US")} sq ft.`
          : `The cameras see ${found.coveredPercent}% of this area, about ${found.areaSqFt.toLocaleString("en-US")} sq ft.${found.farthestAt ? ` The spot farthest from any view is ${found.farthestFt} ft out, at ${found.farthestAt.xIn},${found.farthestAt.yIn}.` : ""}${words.length ? ` Edge to edge, the area takes ${words.join(", or ")}; overlap and walls take more.` : ""}`;
        return {
          sheet: number,
          area: { sqFt: found.areaSqFt, coveredPercent: found.coveredPercent, ...(found.farthestAt ? { farthestFromViewFt: found.farthestFt, farthestAt: `${found.farthestAt.xIn},${found.farthestAt.yIn}` } : {}) },
          takes,
          hint,
          cameras: found.cameras.map(row),
        };
      }),
  },
];
