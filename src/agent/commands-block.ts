import { unzipJobFile } from "../document/safe-unzip.ts";
import { isIlluminatorTypical } from "../document/illuminator.ts";
import { readFileSync, statSync } from "node:fs";
import { basename, extname } from "node:path";
import { cadBlocks } from "../document/cad-block-import.ts";
import { artFromSvg, createVectorArt, parseCustomArt, SYMBOL_IMAGE_LIMIT, SYMBOL_IMAGE_PIXELS, type CustomArt } from "../document/custom-symbol.ts";
import { flags, readJson, words } from "./args.ts";
import { endOfSale, endOfSaleText } from "../document/end-of-sale.ts";
import { isTamperTypical } from "../document/typicals-builtin-plain.ts";
import { FIGURE_IDS } from "../document/device.ts";
import { HANDHOLE_ADD } from "../document/site-work.ts";
import { asksForVolumeControl, VOLUME_CONTROL_ADD } from "./volume-control-block.ts";
import { asksForClockBridge, CLOCK_BRIDGE_ADD } from "./clock-bridge-block.ts";
import { CAMERA_POLE_ADD, POLE_PLACE_WORDS } from "../document/set-schedules/bom-poles.ts";
import { typicalCode } from "../document/typicals.ts";
import { INTRUSION_ROLE_WORDS, libraryAlarmFamily, libraryAlarmRole, type IntrusionRole } from "../document/systems/intrusion-points.ts";
import { jobCopyOfLibrary, LIBRARY_CODE, libraryCodeOf } from "../document/typical-numbers.ts";
import { FIGURE_WORDS } from "../sheet/block-search.ts";
import { blockWord } from "../document/block-words.ts";
import { arg, ArgsError, flag, need } from "./args.ts";
import { libraryCopySteps, shownLibrary } from "./library.ts";
import { isButtonPoint } from "../document/panel-layout/build.ts";
import type { Typical } from "../document/typicals.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { blockList } from "./describe.ts";
import { jobAlarmMaker } from "./job-alarm.ts";
import { findBlockRef, findDeviceRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { typicalCameraStep } from "./commands-device.ts";
import { retypedClockTypicalStep } from "./commands-strobe-typicals.ts";
import { clockRole, GUARDED_CODES } from "../document/systems/clock-roles.ts";
import { typicalCodeOf } from "../document/systems/host.ts";
import { deviceTypical, typicalCamera } from "../document/view-cone-resolve.ts";
import type { Step } from "./session.ts";

/**
 * Finding and adding Blocks for a device kind (`block find`, `block add`).
 * `block list` and `block typical` live in commands-job.ts. A Device is a
 * dropped Block, so a new system's device needs a Block before it can go on
 * a floor plan or the Schedule.
 */

/** Library Typicals whose title or key words hold every one of the words: a model number finds its Typical. */
type LibraryMatch = { code: string; title: string; model: string; figure: string; category: string; prefix: string; leadModel?: string };

/**
 * The device a door Typical stands for, by the product its wiring names: the door station on an intercom door, else
 * the reader. `block find pedestal` listed D5 (a 2N IP Verso on a pedestal) and the reader doors with a blank model
 * (blind test set 9 job 01 round 4 bug 3). It only shows in the reply: the hints keep naming a door Block by its title.
 */
function doorLead(t: Typical): { leadModel?: string } {
  const parts = t.wiring?.parts ?? [];
  const lead = parts.find((p) => p.kind === "intercom" && p.productId) ?? parts.find((p) => p.kind === "cardReader" && p.productId);
  return lead?.productId ? { leadModel: lead.productId } : {};
}

/** The library rows as the reply shows them: a door's lead device fills its model. */
/** A Category as a command line takes it: quoted when it has a space ("IR Illuminators"). */
function categoryArg(name: string): string {
  return /\s/.test(name) ? `"${name}"` : name;
}

export function shownMatches(rows: readonly LibraryMatch[]): Omit<LibraryMatch, "leadModel">[] {
  return rows.map(({ leadModel, ...row }) => ({ ...row, model: row.model || leadModel || "" }));
}

/**
 * An alarm Typical's role: by its library code, else by its cable rule's prefix (BP-xx-yy is a panel). I57, the NAPCO
 * panel with StarLink cellular, has no code role and listed as an Other EQ Block where I43 listed Intrusion BP (blind
 * test set 10 job 04 round 3 gap 7, KAL-612 fix 170).
 */
function alarmRoleOf(t: Typical): IntrusionRole | undefined {
  const byCode = libraryAlarmRole(typicalCode(t));
  if (byCode) return byCode;
  const prefix = /^[A-Z]+(?=-)/.exec(t.cableLabelRule.trim())?.[0]?.toLowerCase();
  return prefix && prefix in INTRUSION_ROLE_WORDS ? (prefix as IntrusionRole) : undefined;
}

export function libraryMatches(typicals: readonly Typical[], words: readonly string[], alarm: "bosch" | "dsc" | "napco" | null = null, makers: ReadonlySet<string> = makerWords(typicals), cameraMakers: ReadonlySet<string> = new Set()): LibraryMatch[] {
  if (words.length === 0) return [];
  // Several words read as a phrase: a Typical whose heading holds them in order comes first ("door release" finds A57's
  // desk button before the doors whose key rows say "release"; KAL-612 fixes 142).
  const phrase = words.length > 1 ? words.join(" ") : "";
  // On a job whose alarm is Bosch or DSC, that panel line's alarm Typicals come first, then other alarm Typicals, then the
  // rest: `block find glass` on a Bosch job listed M6 (a Honeywell VISTA kit) before I34, the glass break on a Bosch point
  // (blind test set 9 jobs 02 and 03).
  const alarmRank = (t: Typical): number => {
    if (!alarm) return 0;
    const family = libraryAlarmFamily(typicalCode(t));
    return t.kind === "alarm" && family === alarm ? 0 : t.kind === "alarm" ? 1 : 2;
  };
  // On a job whose cameras are one maker's, that maker's camera Typicals come first: `block find corner` on an i-PRO job
  // listed five Verkada corners and cut the i-PRO ones (KAL-612 set 10 job 01).
  const cameraRank = (t: Typical): number => (cameraMakers.size === 0 || t.kind !== "camera" ? 0 : cameraMakers.has((t.parts.find((row) => row.partNumber.trim())?.maker ?? "").trim().toLowerCase()) ? 0 : 1);
  const ranked = [...typicals].sort((a, b) => alarmRank(a) - alarmRank(b) || cameraRank(a) - cameraRank(b) || (phrase ? Number(!headingHas(a, phrase)) - Number(!headingHas(b, phrase)) : 0));
  const textOf = (t: Typical): string => {
    // An alarm Typical is found by what it is too: I36 is the Bosch monitor point, though its heading says "Relay"
    // (blind test set 9 job 03: `block find "monitor point"` listed only E1 and E2).
    const role = t.kind === "alarm" ? alarmRoleOf(t) : undefined;
    return [t.title, t.subtitle ?? "", role ? INTRUSION_ROLE_WORDS[role] : "", ...t.parts.map((row) => `${row.maker} ${row.partNumber} ${row.description}`)].join(" ").toLowerCase();
  };
  const hits = ranked.filter((t) => words.every((w) => textOf(t).includes(w)));
  // A maker or a model ("Axis", "P3737") lists every Typical that buys it: five cut Axis's N46 and N47 from
  // `block find Axis` (blind test set 9 job 01, round 2 bug 4). Loose words still stop at five.
  const named = hits.filter((t) => namesMakerOrModel(t, words, makers));
  // A job with no camera placed yet has no maker to rank by: loose words that match several makers' cameras list up to
  // 12, so no maker is cut. `block find corner` on a new job listed Verkada's five corners and no i-PRO N62 until a
  // camera was placed (KAL-612 set 10 job 01, round 2 gaps).
  const cameraLine = (t: Typical): string => (t.kind === "camera" ? (t.parts.find((row) => row.partNumber.trim())?.maker ?? "").trim().toLowerCase() : "");
  const loose = cameraMakers.size === 0 && new Set(hits.map(cameraLine).filter(Boolean)).size > 1 ? 12 : 5;
  const shown = named.length ? [...named, ...hits.filter((t) => !named.includes(t)).slice(0, Math.max(0, 5 - named.length))] : hits.slice(0, loose);
  return shown.map((t) => {
    const role = t.kind === "alarm" ? alarmRoleOf(t) : undefined;
    const camera = t.kind === "camera";
    const first = t.parts.find((row) => row.partNumber.trim());
    const model = camera && first ? `${first.maker} ${first.partNumber}`.trim() : "";
    // A door Typical's Block stands where its reader does, tagged as its cables are: T1's turnstile lane takes TS-1-01
    // under its rule TS-xx-yy, not EQ-1-01 (blind test set 6 job 04 gap 4; 550 Madison SEC-T01 tags the lane readers).
    // A tamper switch (E5) is no reader: it stands as a contact (KAL-612 fixes 128).
    // A desk release or lockdown button (A57, A58) stands as a button.
    const button = isButtonPoint({ wiring: t.wiring ?? undefined } as never);
    if (t.kind === "door") return { code: typicalCode(t), title: t.subtitle || t.title, model, ...doorLead(t), figure: isTamperTypical(t) ? "contact" : button ? "button" : "cardReader", category: button ? "Buttons" : "Doors", prefix: /^[A-Z]+(?=-)/.exec(t.cableLabelRule.trim())?.[0] ?? "CR" };
    // An alarm Typical's Block is an Intrusion Block on the alarm figure of what it is, tagged by its cable rule (GB-xx-yy).
    if (role) return { code: typicalCode(t), title: t.subtitle || t.title, model, figure: ALARM_FIGURE[role], category: "Intrusion", prefix: /^[A-Z]+(?=-)/.exec(t.cableLabelRule.trim())?.[0] ?? "EQ" };
    // A speaker or horn Typical's Block is a Paging speaker, tagged as the stock SPK and HRN Blocks are, with its model
    // ("Bogen CSD2X2VRU"): `block find CSD2X2` listed V20 with no model on an Other EQ Block (blind test set 9 job 01 bug 5).
    const sounder = speakerKindOf(t);
    if (sounder) return { code: typicalCode(t), title: t.subtitle || t.title, model: first ? `${first.maker} ${first.partNumber}`.trim() : "", figure: "speaker", category: "Paging", prefix: sounder === "horn" ? "HRN" : "SPK" };
    // An IR illuminator's Block is its own figure and Category, tagged IR, so it never counts as a camera (KAL-612 fixes
    // 173: the tester's IR Block went in Category Cameras on the equipment figure, blind test 11 job 04 gap 4).
    if (isIlluminatorTypical(t)) return { code: typicalCode(t), title: t.subtitle || t.title, model: first ? `${first.maker} ${first.partNumber}`.trim() : "", figure: "illuminator", category: "IR Illuminators", prefix: "IR" };
    return { code: typicalCode(t), title: t.subtitle || t.title, model, figure: camera ? "camera" : "equipment", category: camera ? "Cameras" : "Other", prefix: camera ? "C" : "EQ" };
  });
}

/** "speaker" or "horn" for a paging Typical whose own device (its first drawn part) is one, else null. */
function speakerKindOf(t: Typical): "speaker" | "horn" | null {
  if (t.kind !== "av") return null;
  const kind = t.wiring?.parts[0]?.kind;
  return kind === "speaker" || kind === "horn" ? kind : null;
}

/**
 * The plan figure a Block for each alarm role draws. A glass break takes its own glass break figure (alarmGlass), as
 * the plan draws it from its Typical (plan-symbols.ts, fixes 151; blind test set 9 job 02, Baxter ES).
 */
const ALARM_FIGURE: Readonly<Record<IntrusionRole, string>> = {
  bp: "alarmPanel", be: "alarmPanel", om: "alarmPanel", kp: "keypad", ss: "siren", ms: "alarmMotion", wms: "alarmMotion", gb: "alarmGlass",
  dpc: "alarmContact", wds: "alarmContact", mp: "alarmContact", sp: "alarmContact", pb: "button", db: "button", ks: "button", wh: "hub",
};

/**
 * The job's alarm panel line: by the library alarm Typicals it holds, else by its pick (`job alarm bosch|dsc`), which
 * points the BP Block at the maker's panel before any Typical comes in. Else null. Blind test set 9 round 3, jobs 02
 * and 03 (KAL-612 fixes 151 item 1): `job alarm bosch` then `block find glass` listed Honeywell's M6 first and hinted
 * `--figure equipment --typical M6`, until a placed Device copied I26 into the job.
 */
export function jobAlarmFamily(doc: PlotDocument): "bosch" | "dsc" | "napco" | null {
  const codes = doc.typicals.map((t) => /^lib-alarm-(i\d+)$/.exec(t.library?.id ?? "")?.[1]?.toUpperCase() ?? "");
  // NAPCO's panel (I43, KAL-612 fixes 161) first: its points buy Bosch's motion and glass break.
  if (codes.includes("I43")) return "napco";
  if (codes.includes("I26")) return "bosch";
  if (codes.includes("I18")) return "dsc";
  const picked = jobAlarmMaker(doc);
  return picked === "verkada" ? null : picked;
}

const tokensOf = (text: string): string[] => text.toLowerCase().split(/[\s,/()]+/).filter(Boolean);

/** Every word in the makers' names the Typicals' parts give ("axis", "i-pro", "von", "duprin"). */
export function makerWords(typicals: readonly Typical[]): Set<string> {
  return new Set(typicals.flatMap((t) => t.parts.flatMap((row) => tokensOf(row.maker))));
}

/**
 * Each word is a maker's name or starts a part number the Typical buys ("axis", "i-pro", "p3267" for P3267-LVE), or is
 * a maker its heading names: I30 is a contact "on a Bosch Point" and V17 the "Nyquist Paging Head End".
 */
export function namesMakerOrModel(t: Typical, words: readonly string[], makers: ReadonlySet<string>): boolean {
  if (words.length === 0) return false;
  // A maker is a whole word ("lock" is not Locknetics); a part number may be its start ("p3267" for P3267-LVE).
  const own = new Set(t.parts.flatMap((row) => tokensOf(row.maker)));
  const numbers = t.parts.flatMap((row) => tokensOf(row.partNumber));
  const heading = tokensOf(`${t.title} ${t.subtitle ?? ""}`);
  return words.every((w) => own.has(w) || numbers.some((token) => token.startsWith(w)) || (makers.has(w) && heading.includes(w)));
}

/** A long list of codes names the first 12 and counts the rest, which the reply's library lists. */
const codeList = (list: readonly { code: string }[]): string => (list.length > 12 ? `${list.slice(0, 12).map((one) => one.code).join(", ")} and ${list.length - 12} more, listed under library` : list.map((one) => one.code).join(", "));
/** A Block name for a library Typical: its camera's model, else its heading up to the first comma ("Card Reader Door"). */
/**
 * The Block name a hint suggests: the model, else the title up to its first comma. A comma inside the brackets keeps the
 * bracket closed: "Control Panel Head End (NAPCO GEMC-BURG256KT, Network Module, ...)" names "Control Panel Head End
 * (NAPCO GEMC-BURG256KT)", not one with its closing bracket cut off (KAL-612 fixes 167 item 8).
 */
const blockName = (one: { model: string; title: string }): string => {
  if (one.model) return one.model;
  const cut = one.title.replace(/^.*?–\s*/, "").split(",")[0]!.trim();
  const open = (cut.match(/\(/g) ?? []).length - (cut.match(/\)/g) ?? []).length;
  return open > 0 ? `${cut}${")".repeat(open)}` : cut;
};

const headingHas = (t: Typical, phrase: string): boolean => `${t.title} ${t.subtitle ?? ""}`.toLowerCase().includes(phrase);

/**
 * The Typical `block find`'s hint makes the Block on: a wall detail first, then any that is not a pole or a cellular
 * one, else the first. A camera Block defaults to its wall detail, as the CB62-TE's Block takes Q7 and EDC hung the
 * CB63-TE on the building wall (blind test 4 job 03, Kuhl design page and Scope of Work); the hint named the pole
 * detail Q3 only because it came first (round 2 bug E).
 */
export function hintTypical<T extends { readonly title: string }>(library: readonly T[]): T {
  return library.find((one) => /\bwall\b/i.test(one.title)) ?? library.find((one) => !/\bpole\b|\bcellular\b/i.test(one.title)) ?? library[0]!;
}

export function typicalByCode(doc: PlotDocument, want: string) {
  if (LIBRARY_CODE.test(want)) {
    const copy = jobCopyOfLibrary(doc.typicals, want);
    if (copy) return copy;
  }
  const code = want.replace(LIBRARY_CODE, "").trim().toUpperCase();
  // A renumbered job's N2 is still found by its library code, N14 (ruling 2026-10-03; bughunt 5).
  const typical = doc.typicals.find((t) => typicalCode(t).toUpperCase() === code) ?? doc.typicals.find((t) => libraryCodeOf(t).toUpperCase() === code);
  if (!typical) throw new ArgsError(`There is no Typical ${want} in this job or the library. The job has: ${doc.typicals.map(typicalCode).join(", ") || "none"}. See plot library list.`);
  return typical;
}

function artBlock(name: string, customArt: CustomArt, category: string): PlotAction {
  return { type: "addBlock", name, category, customArt, figure: "equipment", prefix: "EQ" };
}

function fileBytes(file: string, limit: number): Buffer {
  if (statSync(file).size > limit) throw new ArgsError("That file is too large.");
  const bytes = readFileSync(file);
  if (bytes.length > limit) throw new ArgsError("That file is too large.");
  return bytes;
}

async function imageArt(file: string): Promise<CustomArt> {
  const bytes = fileBytes(file, 20 * 1024 * 1024);
  if (extname(file).toLowerCase() === ".svg") return artFromSvg(bytes.toString("utf8"));
  const { default: sharp } = await import("sharp");
  const limitInputPixels = 40_000_000;
  let image = sharp(bytes, { limitInputPixels });
  if (bytes.subarray(0, 2).toString() === "BM") {
    if (bytes.length < 54) throw new ArgsError("That BMP is damaged.");
    const width = bytes.readInt32LE(18);
    const height = Math.abs(bytes.readInt32LE(22));
    const depth = bytes.readUInt16LE(28);
    const stride = Math.ceil(width * depth / 32) * 4;
    if (bytes.readUInt32LE(14) !== 40 || bytes.readUInt32LE(30) !== 0 || ![24, 32].includes(depth) ||
        width < 1 || height < 1 || width * height > limitInputPixels || bytes.readUInt32LE(10) !== 54 ||
        bytes.length < 54 + stride * height) throw new ArgsError("Give an uncompressed 24-bit or 32-bit BMP.");
    const { default: bmp } = await import("bmp-js");
    const decoded = bmp.decode(bytes);
    const rgb = Buffer.alloc(width * height * 3);
    for (let src = 0, dst = 0; src < decoded.data.length; src += 4, dst += 3) {
      rgb[dst] = decoded.data[src + 3]!;
      rgb[dst + 1] = decoded.data[src + 2]!;
      rgb[dst + 2] = decoded.data[src + 1]!;
    }
    image = sharp(rgb, { raw: { width, height, channels: 3 } });
  } else {
    const { format, width, height, compression } = await image.metadata().catch(() => {
      throw new ArgsError(`Plot can't read ${basename(file)} as a picture. Give a PNG, JPEG or SVG file.`);
    });
    if (!format || !["png", "jpeg", "webp", "gif", "tiff", "heif"].includes(format)) throw new ArgsError("Give a supported image file.");
    if (format === "heif" && compression === "hevc") {
      if (!width || !height || width * height > limitInputPixels) throw new ArgsError("That image has too many pixels.");
      const { default: decode } = await import("heic-decode");
      const decoded = await decode({ buffer: bytes });
      const pixels = decoded.width * decoded.height;
      if (!Number.isInteger(decoded.width) || !Number.isInteger(decoded.height) ||
          decoded.width <= 0 || decoded.height <= 0 || pixels > limitInputPixels) {
        throw new ArgsError("The decoded HEIC has invalid dimensions or too many pixels.");
      }
      if (decoded.data.byteLength < pixels * 4) throw new ArgsError("The decoded HEIC has incomplete pixel data.");
      const rgba = Buffer.from(decoded.data.buffer, decoded.data.byteOffset, pixels * 4);
      image = sharp(rgba, { raw: { width: decoded.width, height: decoded.height, channels: 4 }, limitInputPixels });
    }
  }
  const { data, info } = await image.rotate().resize({ width: SYMBOL_IMAGE_PIXELS, height: SYMBOL_IMAGE_PIXELS, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer({ resolveWithObject: true });
  if (data.length > SYMBOL_IMAGE_LIMIT) throw new ArgsError("The symbol image exceeds 2 MiB.");
  return parseCustomArt({ kind: "image", dataUri: `data:image/jpeg;base64,${data.toString("base64")}`, width: info.width, height: info.height });
}

const CAD_FILE_LIMIT = 64 * 1024 * 1024;

export const BLOCK_COMMANDS: Command[] = [
  {
    name: "block list-cad",
    usage: "plot block list-cad <file.dxf|file.dwg|file.svg>",
    summary: "List named blocks in a CAD or SVG file.",
    run: async (_ctx, args) => {
      const file = arg(args, 0, "a CAD file");
      return { blocks: (await cadBlocks(file, fileBytes(file, CAD_FILE_LIMIT))).names };
    },
  },
  {
    name: "block import-cad",
    usage: "plot block import-cad <job> <file.dxf|file.dwg|file.svg> [--block <name>...] [--category <cat>]",
    summary: "Import named CAD blocks into the job stencil. Give --block to pick specific names, including internal blocks.",
    run: async (ctx, args) => {
      const file = arg(args, 1, "a CAD file");
      const source = await cadBlocks(file, fileBytes(file, CAD_FILE_LIMIT));
      const picks = flags(args, "block");
      const names = picks.length ? picks : source.names;
      if (!names.length) throw new ArgsError("The file has no named blocks.");
      const category = words(args, "category", "a stencil category") ?? "Imported CAD";
      return write(ctx, args, names.map((name) => artBlock(name, source.art(name), category)), "Import CAD blocks");
    },
  },
  {
    name: "block import-kvjob",
    usage: "plot block import-kvjob <job> <file.kvjob> [--category <cat>]",
    summary: "Import the reusable custom blocks from a Plot job package.",
    run: (ctx, args) => {
      const file = arg(args, 1, "a Plot job package");
      const files = unzipJobFile(fileBytes(file, 150 * 1024 * 1024), (name) => name === "plot/custom-blocks.json");
      const data = files["plot/custom-blocks.json"];
      if (!data) throw new ArgsError("The job package has no custom blocks.");
      const blocks: unknown = JSON.parse(new TextDecoder().decode(data));
      if (!Array.isArray(blocks) || blocks.length > 500) throw new ArgsError("The custom block library is invalid or too large.");
      const category = words(args, "category", "a stencil category");
      const actions = blocks.map((block: unknown) => {
        if (!block || typeof block !== "object" || !("name" in block) || typeof block.name !== "string" ||
            !("category" in block) || typeof block.category !== "string" || !("customArt" in block)) throw new ArgsError("A custom block is invalid.");
        return artBlock(block.name, parseCustomArt(block.customArt), category ?? block.category);
      });
      return write(ctx, args, actions, "Import custom blocks");
    },
  },
  {
    name: "block create-shape",
    usage: "plot block create-shape <job> --name <name> --category <cat> --primitives '<json>' [--ports '<json>']",
    summary: "Create a block from 24 by 24 vector art. Each JSON primitive has a kind (path, line, rect, circle, arc, polyline, polygon or text). Arc and path take SVG d, and text takes x, y, size and text. Ports take id, label, x and y.",
    run: (ctx, args) => {
      const ports = words(args, "ports", "JSON ports");
      const art = createVectorArt(readJson(need(args, "primitives", "JSON primitives"), "Primitives"), ports ? readJson(ports, "Ports") : undefined);
      return write(ctx, args, [artBlock(need(args, "name", "a block name"), art, need(args, "category", "a stencil category"))], "Create shape block");
    },
  },
  {
    name: "block from-image",
    usage: "plot block from-image <job> <image-file> --name <name> --category <cat>",
    summary: "Save an image as a reusable block.",
    run: async (ctx, args) => {
      const art = await imageArt(arg(args, 1, "an image file"));
      return write(ctx, args, [artBlock(need(args, "name", "a block name"), art, need(args, "category", "a stencil category"))], "Create image block");
    },
  },
  {
    name: "block find",
    usage: 'plot block find <job> "paging adapter"',
    summary: "The job's Blocks that match the words (name, tag prefix, Category, or what the figure is: speaker, amplifier, camera...).",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        arg(args, 1, "the words to look for");
        const words = args.positional.slice(1).join(" ").toLowerCase().split(/\s+/).filter(Boolean);
        const series = new Map(doc.stencil.series.map((s) => [s.id, s.name]));
        const categories = new Map(doc.stencil.categories.map((c) => [c.id, c.name]));
        const has = (text: string) => words.every((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text));
        const ownText = (b: (typeof doc.stencil.blocks)[number]) => [b.name, series.get(b.seriesId) ?? "", b.categoryId ? (categories.get(b.categoryId) ?? "") : "", blockWord(b, series.get(b.seriesId) ?? ""), ...typicalModelWords(doc, b.defaultTypicalId)].join(" ").toLowerCase();
        const hits = new Set(
          doc.stencil.blocks
            .filter((b) => has([ownText(b), b.figure, FIGURE_WORDS[b.figure] ?? ""].join(" ").toLowerCase()))
            .map((b) => b.id),
        );
        // Every Block found only by what its figure is ("beacon" is a strobe's figure word): a library Typical whose title
        // names the words is listed beside them (fixes 181).
        const byFigure = hits.size > 0 && doc.stencil.blocks.filter((b) => hits.has(b.id)).every((b) => !has(ownText(b)));
        const found = blockList(doc).filter((b) => hits.has(b.id));
        // A camera pole draws and buys from its figure, but a new job ships no pole Block: name the one command (bom-poles.ts).
        const poleWords = words.some((w) => /^(?:camera-?)?poles?$/.test(w)) && words.every((w) => FIGURE_WORDS.cameraPole.includes(w.replace(/s$/, "")));
        const poleHint = poleWords && !doc.stencil.blocks.some((b) => b.figure === "cameraPole") ? `No camera pole Block yet. Make it with ${CAMERA_POLE_ADD}, then place one beside each pole camera with device add --block "Camera pole", ${POLE_PLACE_WORDS}. It draws the pole symbol, takes a Legend row, and buys a 25 ft pole and its anchor base in the Bill of Materials.` : undefined;
        // A Block for a camera its maker no longer sells says so here too, before it is placed (end-of-sale.ts).
        const olderModels = [...new Set(found.map((b) => endOfSale(b.block)).filter((row) => row !== null))].map(endOfSaleText);
        // A camera Block whose model the library hangs other ways too (the PNM-7000VD's R4 on the ceiling, P21 on a pendant):
        // name those Typicals, so a Device takes the one its mount needs (blind test set 6 job 04, fixes 95).
        const others = poleHint || found.length !== 1 ? [] : libraryMatches(shownLibrary(ctx.root).typicals, words, jobAlarmFamily(doc)).filter((one) => one.model && one.model.toLowerCase() === found[0]!.block.toLowerCase() && one.code !== found[0]!.defaultTypical);
        const otherHint = others.length ? `The ${found[0]!.block} Block takes ${found[0]!.defaultTypical ?? "its own Typical"}. The library also has ${others.map((one) => `${one.code} (${one.title.replace(/^.*?–\s*/, "")})`).join(", ")}: place it with device add --block "${found[0]!.block}" --typical ${others[0]!.code}.` : undefined;
        // The LENS lockdown stations (LDS, LDB) are the only lockdown Blocks a job ships: name the access panel's button too
        // (A58; blind test set 9 job 02, a lockdown button wired to the access control panel).
        const lensOnly = found.length > 0 && doc.stencil.blocks.filter((b) => hits.has(b.id)).every((b) => /^lens/.test(b.categoryId ?? ""));
        const lockdownHint = lensOnly && words.some((w) => /^lock-?downs?$/.test(w)) ? `${found.length === 1 ? "This is a LENS Block" : "These are LENS Blocks"}, for a LENS lockdown system. For a lockdown button on an access control panel input, place a PB with --typical A58, or give the PB a Description that says lockdown.` : undefined;
        // A maker or model the job has some Blocks for still names the library's other Typicals by it: the job's Axis
        // P3267-LVE Block hid the M4216-LV's N46 from `block find Axis` (blind test set 9 job 01, round 2).
        const more = found.length && !poleHint && !otherHint && !lockdownHint ? moreByMakerOrModel(ctx.root, doc, [...hits], words, byFigure) : [];
        const moreHint = more.length ? `The library also has ${codeList(more)} for these words. Make a Block for one, as plot block add <job> --name "${blockName(more[0]!)}" --figure ${more[0]!.figure} --category ${more[0]!.category} --prefix ${more[0]!.prefix} --typical ${more[0]!.code} does for ${more[0]!.code}.` : undefined;
        if (found.length) return { found, ...(more.length ? { library: shownMatches(more) } : {}), ...(olderModels.length ? { olderModels } : {}), ...(poleHint ? { hint: poleHint } : otherHint ? { hint: otherHint } : lockdownHint ? { hint: lockdownHint } : moreHint ? { hint: moreHint } : {}) };
        if (poleHint) return { found, hint: poleHint };
        // A volume control is no Block a new job ships (a test pins the default list): device add makes it (volume-control-block.ts).
        if (asksForVolumeControl(words)) return { found, hint: `No volume control Block yet. device add --block VC makes it on Typical V9 (Bogen's speaker line attenuator) in the same step, or make it first with ${VOLUME_CONTROL_ADD}. Give each one the Zone of the speakers it sets.` };
        if (asksForClockBridge(words)) return { found, hint: `No clock Bluetooth bridge Block yet. device add --block CBH makes it on Typical Z12 (Primex Sync Bluetooth Bridge, PoE) in the same step, or make it first with ${CLOCK_BRIDGE_ADD}. Put one on each floor of each building.` };
        // A camera the library has a Typical for but no Block (the i-PRO U2140LA, blind test 2 job 04): name the Typical
        // and the one command that makes its Block, so the model is not swapped for the nearest one.
        const library = libraryMatches(shownLibrary(ctx.root).typicals, words, jobAlarmFamily(doc), undefined, jobCameraMakers(doc));
        if (library.length) {
          // A library camera named by its exact model wins ("P3245-LV" is the N50, not the P3245-LVE's N52).
          const asked = words.join(" ");
          const same = library.filter((one) => (one.model ?? "").toLowerCase().replace(/^\S+\s+(?=\S)/, "") === asked);
          const pick = hintTypical(same.length ? same : library);
          const name = pick.model || words.join(" ");
          // The job has that camera's Block already (the Axis P3245-LV, for N51 on a pendant): place it with the Typical.
          const own = pick.model ? doc.stencil.blocks.find((b) => b.name.trim().toLowerCase() === pick.model.toLowerCase()) : undefined;
          if (own) return { found, library: shownMatches(library), hint: `The ${own.name} Block takes ${library.filter((one) => one.model === pick.model).map((one) => one.code).join(", ")} too. Place it with device add --block "${own.name}" --typical ${pick.code}.` };
          // A speaker goes on the job's own speaker Block (SPK, HRN), with that Typical: no second Block for one kind.
          const sounderBlock = pick.figure === "speaker" ? doc.stencil.blocks.find((b) => b.figure === "speaker" && b.name.trim().toUpperCase() === pick.prefix) : undefined;
          if (sounderBlock && (same.length || library.length <= 5)) return { found, library: shownMatches(library), hint: `No Block is named for it, but the library has ${library.map((one) => one.code).join(", ")}. Place it on the ${sounderBlock.name} Block with device add --block ${sounderBlock.name} --typical ${pick.code}.` };
          // A maker's whole line (16 Axis Typicals) has no one Block to make: say to pick one.
          if (!same.length && library.length > 5) return { found, library: shownMatches(library), hint: `No Block matches, but the library has ${library.length} Typicals that do: ${codeList(library)}. Pick one and make its Block, as plot block add <job> --name "${blockName(pick)}" --figure ${pick.figure} --category ${categoryArg(pick.category)} --prefix ${pick.prefix} --typical ${pick.code} does for ${pick.code}, then place it with device add --block "${blockName(pick)}".` };
          return { found, library: shownMatches(library), hint: `No Block matches, but the library has ${library.map((one) => one.code).join(", ")}. Make its Block with plot block add <job> --name "${name}" --figure ${pick.figure} --category ${categoryArg(pick.category)} --prefix ${pick.prefix} --typical ${pick.code}, then place it with device add --block "${name}".` };
        }
        // The GC's hand-hole is no Block a new job ships (a test pins the default list), but Plot draws it: name the one command.
        if (words.every((w) => FIGURE_WORDS.handhole.includes(w))) return { found, hint: `No Block matches. Make the GC's hand-hole Block with ${HANDHOLE_ADD}, then place one at each pole with device add --block "Hand-hole (by GC)".` };
        return { found, hint: 'No Block matches. Add one with plot block add <job> --name PA --figure equipment --category Paging' };
      }),
  },
  {
    name: "block add",
    usage: `plot block add <job> --name PA --figure ${FIGURE_IDS.join("|")} [--prefix PA] [--category Paging] [--typical V11]`,
    summary: "Add a Block for a device kind the job has none for. Its tag prefix (default: the name) numbers its Devices, like PA-1-01. --typical is the Typical its Devices take; a library code the job lacks (M4) comes in from the library.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const want = flag(args, "typical");
        const copy = libraryCopySteps(ctx.root, doc, want);
        const block = (typicalId?: string): PlotAction => ({
          type: "addBlock",
          name: need(args, "name", "the Block's name, like PA"),
          figure: need(args, "figure", FIGURE_IDS.join(", ")),
          ...(flag(args, "prefix") ? { prefix: flag(args, "prefix") } : {}),
          ...(flag(args, "category") ? { category: flag(args, "category") } : {}),
          ...(typicalId ? { typicalId } : {}),
        });
        if (!want) return [block()];
        // A library code the job lacks (M4) comes in first, as device set --typical does.
        return [...copy, (next: PlotDocument) => [block(typicalByCode(next, want).id)]];
      }),
  },
  {
    name: "block edit",
    usage: `plot block edit <job> <block> [--name "Existing ACP"] [--symbol ACP|none] [--figure ${FIGURE_IDS.join("|")}] [--category Network]`,
    summary: "Rename a Block, move it to another Category (--category: found by name, else made; its Devices keep their tags), set the 2 to 4 capitals its head-end box prints on the plan (--symbol ACP; none goes back to the name's, or the figure's own word), or change its figure (a radio made a clock repeater becomes equipment); its Devices keep their tags. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const blockId = findBlockRef(doc, arg(args, 1, "the Block")).id;
        const name = flag(args, "name");
        const symbol = flag(args, "symbol");
        const figure = flag(args, "figure");
        const category = flag(args, "category");
        if (name === undefined && symbol === undefined && figure === undefined && category === undefined) throw new ArgsError("Give --name, --symbol, --figure or --category");
        return [{ type: "editBlock", blockId, ...(name !== undefined ? { name } : {}), ...(symbol !== undefined ? { symbol: /^none$/i.test(symbol) ? null : symbol } : {}), ...(figure !== undefined ? { figure } : {}), ...(category !== undefined ? { category } : {}) }];
      }),
  },
  {
    name: "block delete",
    usage: "plot block delete <job> <block>",
    summary: "Take a Block no Device uses out of the job's Blocks. Move its Devices first with plot device block.",
    run: (ctx, args) => write(ctx, args, (doc) => [{ type: "deleteBlock", blockId: findBlockRef(doc, arg(args, 1, "the Block")).id }]),
  },
  {
    name: "device block",
    usage: "plot device block <job> <tag>[,<tag>...] --block <block>",
    summary: "Move placed Devices to another Block. They keep their tags and places and take the new Block's default Typical, unless you gave them another; a camera Model typed for the old camera gives way. A clock takes the new Block's tag and, on the wire guard Block (CWG), the guarded Typical, as a new one does. The reply names what was kept. One undo step.",
    run: (ctx, args) => {
      const kept: string[] = [];
      const cleared: { tag: string; was: string; now: string }[] = [];
      const clocks: string[] = [];
      const typed = new Set<string>();
      let deviceIds: string[] = [];
      let was = new Map<string, ClockSnap>();
      const written = write(ctx, args, (doc) => {
        const tags = arg(args, 1, "the Device tags, like ACP-1-01").split(",").map((tag) => tag.trim()).filter(Boolean);
        deviceIds = tags.map((tag) => findDeviceRef(doc, tag).id);
        was = deviceSnapshot(doc, deviceIds);
        const target = findBlockRef(doc, need(args, "block", "the Block to move them to"));
        return [
          (now) => [{ type: "setDeviceBlock", deviceIds, blockId: target.id }, ...blockTypicalActions(now, deviceIds, target.id, arg(args, 0, "the job"), kept)],
          typicalCameraStep(() => deviceIds, cleared),
          retypedClockTypicalStep(ctx.root, () => new Set(deviceIds)),
          (now) => clockTagActions(now, deviceIds, target.seriesId),
          (now) => (clockMoveLines(was, deviceSnapshot(now, deviceIds), clocks, typed), []),
        ] satisfies Step[];
      });
      const models = [...new Map(cleared.map((one) => [one.tag, one] as const)).values()].map((one) => `${one.tag} takes its Typical's camera, ${one.now}, in place of the Model ${one.was}. To keep ${one.was}, type it again with plot device set --model.`);
      // A clock the guard step moved to its guarded Typical no longer "keeps" the old one.
      const stillKept = kept.filter((line) => ![...typed].some((tag) => line.startsWith(`${tag} keeps`)));
      return { ...written, ...(stillKept.length ? { kept: stillKept } : {}), ...(models.length ? { models } : {}), ...(clocks.length ? { clocks } : {}) };
    },
  },
];

/** Each clock's tag and Typical code, to say afterwards what `device block` changed. */
type ClockSnap = { name: string; typical: string; guarded: boolean };
function deviceSnapshot(doc: PlotDocument, deviceIds: readonly string[]): Map<string, ClockSnap> {
  return new Map(deviceIds.flatMap((id) => {
    const device = doc.devices.find((one) => one.id === id);
    if (!device || !clockRole(doc as never, device)) return [];
    const own = device.typical?.kind === "ref" ? doc.typicals.find((t) => t.id === (device.typical as { typicalId: string }).typicalId) : undefined;
    return [[id, { name: device.name, typical: own ? typicalCode(own) : "", guarded: GUARDED_CODES.has(typicalCodeOf(doc as never, device)) }] as const];
  }));
}

/**
 * A clock moved to another clock Block takes that Block's tag: a clock's tag letters say what it is (CW, CWG with its
 * wire guard, CP; docs/reference/clock-design.md 4a), so CW-1-08 moved onto CWG printed as a plain clock (Baxter ES,
 * blind test set 9 job 02 round 4 bug 1, fixed by hand with device renumber --block CWG). It takes the next free number.
 */
function clockTagActions(doc: PlotDocument, deviceIds: readonly string[], seriesId: string): PlotAction[] {
  const move = doc.devices.filter((device) => deviceIds.includes(device.id) && device.seriesId !== seriesId && clockRole(doc as never, device) !== null).map((device) => device.id);
  return move.length ? [{ type: "renumberDevices", deviceIds: move, toSeries: seriesId }] : [];
}

/** The reply's lines for clocks whose tag or Typical changed, and the tags whose Typical the guard step set. */
function clockMoveLines(was: ReadonlyMap<string, ClockSnap>, now: ReadonlyMap<string, ClockSnap>, out: string[], typed: Set<string>): void {
  out.length = 0;
  typed.clear();
  for (const [id, before] of was) {
    const after = now.get(id);
    if (!after || (after.name === before.name && after.typical === before.typical)) continue;
    const parts = [after.name !== before.name ? `is now ${after.name}` : "", after.typical !== before.typical ? `takes ${after.typical}${after.guarded ? ", the wire guard clock's Typical" : ""}` : ""].filter(Boolean);
    if (after.typical !== before.typical) typed.add(before.name);
    out.push(`${before.name} ${parts.join(" and ")}.`);
  }
}

/**
 * A Device moved to another Block takes that Block's default Typical when the one it holds is the old Block's default:
 * C-1-04 moved from the dome Block to the dual head Block kept the dome's N60, so the BOM and Camera Schedule printed a
 * dome under a dual head Block, with no word (blind test set 7, job 04 round 3 bug 3; job 03 bug 5). A Typical he gave it
 * that is not the old Block's default stays, and the reply says so with the line that changes it.
 */
function blockTypicalActions(doc: PlotDocument, deviceIds: readonly string[], blockId: string, job: string, kept: string[]): PlotAction[] {
  const target = doc.stencil.blocks.find((block) => block.id === blockId);
  const fresh = target?.defaultTypicalId ? doc.typicals.find((typical) => typical.id === target.defaultTypicalId) : undefined;
  const follow: string[] = [];
  for (const id of deviceIds) {
    const device = doc.devices.find((one) => one.id === id);
    if (!device || device.blockId === blockId || device.typical?.kind !== "ref") continue;
    const own = doc.typicals.find((typical) => typical.id === (device.typical as { typicalId: string }).typicalId);
    if (!own || own.id === fresh?.id) continue;
    const oldDefault = doc.stencil.blocks.find((block) => block.id === device.blockId)?.defaultTypicalId;
    if (fresh && own.id === oldDefault) follow.push(id);
    else {
      const quoted = /\s/.test(job) ? `"${job}"` : job;
      kept.push(fresh
        ? `${device.name} keeps its Typical ${typicalCode(own)}, not ${target!.name}'s ${typicalCode(fresh)}. To use ${typicalCode(fresh)}: plot device set ${quoted} ${device.name} --typical ${typicalCode(fresh)}.`
        : `${device.name} keeps its Typical ${typicalCode(own)}: ${target!.name} has no Typical of its own. To change it: plot device set ${quoted} ${device.name} --typical <code>.`);
    }
  }
  return follow.length ? [{ type: "setDeviceTypical", deviceIds: follow, value: "default" } as PlotAction] : [];
}

/**
 * Library Typicals that buy the maker or model the words name, past the ones the found Blocks already take (by the
 * job's copy's library code, or the library id a Block's default still names).
 */
function moreByMakerOrModel(root: string, doc: PlotDocument, blockIds: readonly string[], words: readonly string[], byFigure = false): ReturnType<typeof libraryMatches> {
  const library = shownLibrary(root).typicals;
  const makers = makerWords(library);
  // When the Blocks matched only by their figure's words, a Typical of another kind whose heading names what was asked,
  // word for word ("beacon" is V45's "Loudspeaker with Beacon Light"), is listed too: the job's LENS strobes matched
  // "beacon" by their figure and hid the paging V45 (blind test set 11 job 03 gap 2, fixes 181).
  const kinds = new Set(doc.stencil.blocks.filter((b) => blockIds.includes(b.id)).flatMap((b) => (doc.typicals.find((t) => t.id === b.defaultTypicalId) ?? library.find((t) => t.id === b.defaultTypicalId))?.kind ?? []));
  const titled = (t: Typical): boolean => byFigure && !kinds.has(t.kind) && words.every((w) => tokensOf(`${t.title} ${t.subtitle ?? ""}`).includes(w));
  const named = library.filter((t) => namesMakerOrModel(t, words, makers) || titled(t));
  if (!named.length) return [];
  const taken = new Set<string>();
  for (const block of doc.stencil.blocks.filter((b) => blockIds.includes(b.id))) {
    const own = doc.typicals.find((t) => t.id === block.defaultTypicalId);
    if (own) taken.add(libraryCodeOf(own));
    const source = library.find((t) => t.id === block.defaultTypicalId);
    if (source) taken.add(typicalCode(source));
  }
  return libraryMatches(named, words, null, makers).filter((one) => !taken.has(one.code));
}

/**
 * The model its default Typical holds, so `block find` finds a Block by the camera or part it buys: the job's CM4 Block on
 * R41 (Avigilon 10.0C-H5DH-DO1-IR) was "No Block matches", and the hint made a second Block for the same camera (blind
 * test set 7, job 04 round 3 bug 4; job 03 gap 8). The Typical's camera, else its first keyed row, with its maker.
 */
/** The makers of the cameras the job has placed, lowercase, read off each camera Typical's first part. */
function jobCameraMakers(doc: PlotDocument): Set<string> {
  const makers = new Set<string>();
  for (const device of doc.devices) {
    const typical = deviceTypical(doc, device);
    const maker = typical?.kind === "camera" ? typical.parts.find((row) => row.partNumber.trim())?.maker.trim().toLowerCase() : undefined;
    if (maker) makers.add(maker);
  }
  return makers;
}

function typicalModelWords(doc: PlotDocument, typicalId: string | null | undefined): string[] {
  const typical = typicalId ? doc.typicals.find((one) => one.id === typicalId) : undefined;
  if (!typical) return [];
  const camera = typicalCamera(typical)?.product ?? "";
  const lead = typical.parts.find((part) => part.key === 1);
  return [camera, lead ? `${lead.maker} ${lead.partNumber}` : ""].filter((words) => words.trim());
}
