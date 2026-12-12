import { readFileSync } from "node:fs";
import { ArgsError, flag, type Args } from "./args.ts";
import { findBlockRef, findSheetRef } from "./refs.ts";
import { deviceField } from "../document/device.ts";
import { underlayToViewport } from "../document/scale.ts";
import type { PlotDocument } from "../document/model.ts";

/**
 * `plot device import --survey` (South Amboy gap 10, shared S28-10): Survey's points on a plan page,
 * read as Devices on the Sheet whose floor plan is that page. The file is the "survey-points" JSON the
 * Survey export writes (spec: clickup-rebuilds/scope/survey-to-plot-import.md):
 *
 *   { "format": "survey-points", "version": 1, "source": "MS-HS Layout.pdf",
 *     "pages": [{ "page": 1, "width": 2592, "height": 1728,
 *                 "points": [{ "x": 1200, "y": 840, "tag": "ELOK-051", "category": "NDEB", "location": "Room 112" }] }] }
 *
 * x, y is the marker's center from the page's top left as it shows, in the page's own units, the same units as
 * width and height (PDF points, or an image's pixels). Plot places each one through the floor plan's spot on the
 * Sheet, so a plan moved or scaled on the Sheet still lines up, and never reads a picture.
 */

export type SurveyPoint = { readonly x: number; readonly y: number; readonly tag?: string; readonly category: string; readonly location?: string };
/** A picture drawn on a PDF page: its box as it shows, in page points from the top left, and its own pixels. */
export type PagePicture = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly widthPx: number; readonly heightPx: number };
type SurveyPage = { readonly page: number; readonly width: number; readonly height: number; readonly points: readonly SurveyPoint[]; readonly pictures?: readonly PagePicture[] };
type Region = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/** --clip x0,y0,x1,y1: a box on the page in points from its top left, as `plan text` gives them. */
function clipOf(words: string | undefined): Region | undefined {
  if (words === undefined) return undefined;
  const n = words.split(",").map((w) => Number(w.trim()));
  if (n.length !== 4 || n.some((v) => !Number.isFinite(v)) || n[2]! <= n[0]! || n[3]! <= n[1]!) throw new ArgsError(`--clip takes x0,y0,x1,y1 in page points from the top left, like --clip=-7,305,1287,1351 (with = when it starts with a minus). "${words}" is not one.`);
  return { x0: n[0]!, y0: n[1]!, x1: n[2]!, y1: n[3]! };
}

export type SurveySkip = { readonly tag: string; readonly category: string; readonly why: string };
export type SurveyRows = { readonly rows: Record<string, string>[]; readonly skipped: SurveySkip[]; readonly blocks: Record<string, number> };

const num = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const text = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "");

export function readSurveyPages(file: string): SurveyPage[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""));
  } catch (error) {
    throw new ArgsError((error as NodeJS.ErrnoException).code === "ENOENT" ? `There is no file ${file}` : `${file} is not JSON. Give Survey's "survey-points" export.`);
  }
  const doc = parsed as { format?: unknown; pages?: unknown };
  if (!doc || doc.format !== "survey-points" || !Array.isArray(doc.pages)) throw new ArgsError(`${file} is not a Survey points export: it needs "format": "survey-points" and a "pages" list.`);
  return doc.pages.map((raw, i): SurveyPage => {
    const page = raw as Record<string, unknown>;
    if (!num(page.page) || !num(page.width) || !num(page.height) || page.width <= 0 || page.height <= 0 || !Array.isArray(page.points)) {
      throw new ArgsError(`Page ${i + 1} of ${file} needs page, width, height and a points list.`);
    }
    const points = page.points.map((p, j): SurveyPoint => {
      const point = p as Record<string, unknown>;
      if (!num(point.x) || !num(point.y) || !text(point.category)) throw new ArgsError(`Point ${j + 1} on page ${page.page} of ${file} needs x, y and a category.`);
      return { x: point.x, y: point.y, category: text(point.category), ...(text(point.tag) ? { tag: text(point.tag) } : {}), ...(text(point.location) ? { location: text(point.location) } : {}) };
    });
    return { page: page.page, width: page.width, height: page.height, points };
  });
}

/** "NDEB=CR:C3, GWE=GWE:M10": each Survey category to a Block, and a Typical when given. */
export function parseCategoryMap(words: string | undefined): Map<string, { block: string; typical?: string }> {
  const map = new Map<string, { block: string; typical?: string }>();
  for (const part of (words ?? "").split(",").map((w) => w.trim()).filter(Boolean)) {
    const eq = part.indexOf("=");
    if (eq <= 0) throw new ArgsError(`--map takes Category=Block or Category=Block:Typical, comma separated, like "NDEB=CR:C3,GWE=GWE". "${part}" is not one.`);
    const [block, typical] = part.slice(eq + 1).split(":").map((w) => w.trim());
    if (!block) throw new ArgsError(`--map gives ${part.slice(0, eq)} no Block.`);
    map.set(part.slice(0, eq).trim().toLowerCase(), { block, ...(typical ? { typical } : {}) });
  }
  return map;
}

/** The rows `device add` takes, one per Survey point on the Sheet's floor plan page, and what was left out. */
export function surveyRows(doc: PlotDocument, args: Args, pages: readonly SurveyPage[]): SurveyRows {
  const sheetRef = flag(args, "sheet") ?? "";
  if (!sheetRef) throw new ArgsError("Give --sheet: the plan Sheet whose floor plan is the page Survey marked, like B01.");
  const sheet = findSheetRef(doc, sheetRef);
  const underlay = sheet.viewport.underlay;
  if (!underlay) throw new ArgsError(`${sheetRef.toUpperCase()} has no floor plan. Place the same page Survey marked first: plot sheet plan.`);
  const want = flag(args, "page") !== undefined ? Number(flag(args, "page")) : underlay.source.page;
  // With no --page, a file whose markers are all on one page uses that page: a design PDF's cover holds none, and the
  // floor plan placed from its page 2 keeps only that page (Hawthorne Library, hub job 84).
  const marked = pages.filter((p) => p.points.length > 0);
  const chosen = pages.find((p) => p.page === want);
  const page = flag(args, "page") === undefined && (!chosen || chosen.points.length === 0) && marked.length === 1 ? marked[0] : (chosen ?? (pages.length === 1 && flag(args, "page") === undefined ? pages[0] : undefined));
  if (!page) throw new ArgsError(`The Survey file has no page ${want}. It has page${pages.length === 1 ? "" : "s"} ${pages.map((p) => p.page).join(", ")}; pick one with --page.`);
  // The same page, at another resolution, still lines up: only its shape must match.
  const ratio = (a: number, b: number) => Math.abs(Math.log(a / b));
  // One page holding several plans (Black Horse Pike, ClickUp job 169 gap 13: two floors and a roof aerial, each its
  // own picture, on EDC's page 7). A Sheet whose floor plan is a picture takes the points on that picture alone: the
  // picture on the page with the same pixels, or the --clip box, stretched over the Sheet's plan. On a Sheet whose plan
  // is the page itself, --clip only leaves out the points outside the box.
  let region = clipOf(flag(args, "clip"));
  const picturePlan = underlay.source.kind === "image";
  if (!region && picturePlan) region = page.pictures?.find((p) => p.widthPx === underlay.source.width && p.heightPx === underlay.source.height);
  const stretch = picturePlan && region !== undefined;
  if (stretch && ratio((region!.x1 - region!.x0) / (region!.y1 - region!.y0), underlay.source.width / underlay.source.height) > 0.05) {
    throw new ArgsError(`The --clip box is ${Math.round(region!.x1 - region!.x0)} x ${Math.round(region!.y1 - region!.y0)}, another shape than ${sheetRef.toUpperCase()}'s plan picture (${underlay.source.width} x ${underlay.source.height}). Give the box the picture fills on the page: plot plan text <file> --page ${page.page} --strokes lists each picture under images as x, y, w, h; give x,y,x+w,y+h.`);
  }
  if (!stretch && ratio(page.width / page.height, underlay.source.width / underlay.source.height) > 0.02) {
    throw new ArgsError(`Survey's page ${page.page} is ${page.width} x ${page.height}, another shape than ${sheetRef.toUpperCase()}'s floor plan (${underlay.source.width} x ${underlay.source.height}). Place the page Survey marked on ${sheetRef.toUpperCase()}.`);
  }
  const map = parseCategoryMap(flag(args, "map"));
  // Old tags count per Sheet: three schools' layouts each tag SPK-001, and a second school's markers were skipped as
  // "already on the job" (Elmwood Park, hub job 132 gap 1).
  const have = new Set(doc.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === sheet.id).map((d) => deviceField(d, "oldTag").trim().toLowerCase()).filter(Boolean));
  const clip = underlay.clip;
  const rows: Record<string, string>[] = [];
  const skipped: SurveySkip[] = [];
  const blocks: Record<string, number> = {};
  for (const point of page.points) {
    const tag = point.tag ?? "";
    if (region && (point.x < region.x0 || point.x > region.x1 || point.y < region.y0 || point.y > region.y1)) {
      skipped.push({ tag, category: point.category, why: stretch && !flag(args, "clip") ? `not on ${sheetRef.toUpperCase()}'s plan picture` : "outside --clip" });
      continue;
    }
    // "DM-ANT purple" (a design's letters on icons of two colors, edc-visio.ts) falls back to a map for "DM-ANT".
    const named = map.get(point.category.toLowerCase()) ?? map.get(point.category.toLowerCase().replace(/ (red|orange|yellow|green|cyan|blue|purple|pink)$/, ""));
    let block: string;
    let model: string | undefined;
    try {
      block = findBlockRef(doc, named?.block ?? point.category).name;
    } catch {
      // A model Plot has no Block for takes its nearest Block, typed as itself: CB52-TE on CB52-E, CD62-E on CD63-E,
      // CD42-E-F on CD43-E (Sea Girt and Fuel One, hub jobs 120 gap 2 and 121 gap 5).
      const near = named ? undefined : nearestBlock(doc, point.category);
      if (!near) {
        skipped.push({ tag, category: point.category, why: named ? `no Block ${named.block}` : "no Block of that name: give --map" });
        continue;
      }
      block = near;
      model = point.category.trim().toUpperCase();
    }
    if (tag && have.has(tag.toLowerCase())) {
      skipped.push({ tag, category: point.category, why: "already on the job (its old tag)" });
      continue;
    }
    // Where it falls on the plan, 0 to 1 across and down.
    const u = stretch ? (point.x - region!.x0) / (region!.x1 - region!.x0) : point.x / page.width;
    const v = stretch ? (point.y - region!.y0) / (region!.y1 - region!.y0) : point.y / page.height;
    // In the page's units, scaled to the plan's own: a crop hides what lies outside it.
    const sx = u * underlay.source.width;
    const sy = v * underlay.source.height;
    if (clip && (sx < clip.x0 || sx > clip.x1 || sy < clip.y0 || sy > clip.y1)) {
      skipped.push({ tag, category: point.category, why: `outside ${sheetRef.toUpperCase()}'s crop` });
      continue;
    }
    const at = underlayToViewport({ u, v }, underlay.placement);
    rows.push({
      block,
      sheet: sheetRef,
      at: `${at.xIn.toFixed(3)},${at.yIn.toFixed(3)}`,
      ...(tag ? { oldTag: tag } : {}),
      ...(named?.typical ? { typical: named.typical } : {}),
      ...(model ? { model } : {}),
      ...(point.location ? { location: point.location } : {}),
    });
    blocks[block] = (blocks[block] ?? 0) + 1;
  }
  return { rows, skipped, blocks };
}

/**
 * The Block nearest a camera model Plot has none for: the same model without its FIPS "-F", its telephoto "-TE" as the
 * plain "-E", then the next generation of the same form ("CD62-E" to "CD63-E", "CD42-E" to "CD43-E").
 */
function nearestBlock(doc: PlotDocument, category: string): string | undefined {
  const model = category.trim().toUpperCase();
  const m = /^([A-Z]{2})(\d)(\d)(-.*)?$/.exec(model);
  if (!m) return undefined;
  const [, form, gen, size, rest = ""] = m;
  const bare = rest.replace(/-F$/, "");
  const tries = [`${form}${gen}${size}${bare}`, `${form}${gen}${size}${bare.replace(/-TE$/, "-E")}`, `${form}${gen}${Number(size) + 1}${bare.replace(/-TE$/, "-E")}`];
  for (const name of tries) {
    if (name === model) continue;
    try {
      return findBlockRef(doc, name).name;
    } catch {
      // next
    }
  }
  return undefined;
}
