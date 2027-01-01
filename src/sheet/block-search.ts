import { typicalCode } from "../document/typicals.ts";
import { categoryOfBlock, type Block, type FigureId } from "../document/device.ts";
import type { PlotDocument } from "../document/model.ts";
import { LIBRARY_SYMBOLS, type LibrarySymbol } from "../library/catalog.ts";

/**
 * One search across the Stencil's Blocks and the free Libraries (workflow
 * audit 12), the way Visio's Search for Shapes covers every stencil. It
 * matches names, series, categories and the words a field tech uses for the
 * thing ("PTZ", "dome", "REX", "access point"). Every typed word has to
 * match. Blocks rank before library symbols at the same strength, so Enter
 * on "c" arms a camera, not a chair.
 */

/** The words each Block figure answers to, beside its own name. */
export const FIGURE_WORDS: Readonly<Record<FigureId, string>> = {
  camera: "camera cctv ptz dome bullet fisheye turret video surveillance",
  cardReader: "card reader access control badge prox reader cr",
  door: "door",
  contact: "door contact position switch dps magnetic reed",
  motion: "motion detector pir sensor occupancy",
  button: "push button rex request to exit exit button pb",
  acp: "access control panel controller acp",
  intercom: "intercom call station door station entry",
  switch: "switch network poe idf mdf",
  wap: "wireless access point wap wifi ap",
  chair: "chair seat",
  table: "table desk",
  sofa: "sofa couch lounge",
  speaker: "speaker horn paging siren strobe ceiling speaker wall speaker spk",
  equipment: "equipment amplifier amp paging adapter interface head end rack box pa radio bridge ptp point to point wireless link",
  lockdown: "lockdown button panic button stopper ldb lens alyssa",
  strobe: "strobe beacon light lens lockdown blue st-e st-i exterior interior",
  buttonBox: "button box strobes on reset evacuate shelter status station bb rss lens",
  lensPanel: "lens head end cabinet controller expansion exp informacast lens ip lens-2",
  sign: "sign signboard ats everalert display message board",
  clock: "clock wireless clock analog clock sapling cw time",
  clockIp: "clock ip clock poe clock network clock cp time",
  clockWired: "clock wired clock 2-wire clock cl time",
  clockTwo: "clock two-sided double clock corridor clock pole clock",
  clockGuard: "clock guard gym clock wire guard cwg",
  clockDigital: "clock digital clock dw time display",
  clockMaster: "master clock mc bell controller sapling time server",
  repeater: "clock repeater rpt sapling",
  keypad: "keypad pin pad code reader",
  rex: "rex request to exit exit sensor",
  hub: "hub alarm hub base station",
  gateway: "gateway cellular lock gateway antenna",
  airSensor: "air quality vape sensor environmental",
  dataOutlet: "data outlet drop jack telecom network cat6 faceplate",
  alarmPanel: "alarm panel intrusion burglar expander zone verkada bp52 be32 bp be",
  siren: "siren strobe alarm sounder bell bz32 ss",
  alarmContact: "alarm door contact position dpc intrusion magnetic reed gri",
  alarmMotion: "alarm motion sensor pir intrusion burglar br11 ms",
  alarmGlass: "alarm glass break detector acoustic intrusion burglar ds1101i gb",
  deskStation: "desk station intercom answer ipad tablet guest reception front desk verkada ds",
  viewingStation: "viewing station vx52 monitor tv video wall display cameras security desk verkada vs",
  lock: "electronic lock electric strike maglock magnetic mortise electrified trim latch retraction el es em",
  handhole: "hand-hole handhole hand hole pull box pullbox junction box jb ground box vault conduit underground site gc hh",
  illuminator: "ir illuminator infrared led light emitter night t90d20",
  cameraPole: "camera pole light pole mast aluminum pole steel pole post standard site parking lot park pole base footing anchor",
};

/**
 * Blocks that share the equipment box answer to their own job's words, not
 * every box's: "wireless" found amplifiers through the radio bridge's words
 * (real-user audit, Nov 17). Keyed by tag prefix.
 */
const EQUIPMENT_WORDS: Readonly<Record<string, string>> = {
  AMP: "equipment amplifier amp paging head end rack",
  PA: "equipment paging adapter pa interface head end",
  PH: "equipment paging microphone mic station pa",
  PTP: "equipment radio bridge ptp point to point wireless link",
  WR: "equipment lens receiver rf wireless radio",
  SPC: "equipment lens solar panel charger power",
  ANT: "equipment lens antenna wireless radio",
  GW: "equipment wireless lock gateway",
  CB: "equipment clock converter box",
  SOL: "equipment solar power",
};

export type SearchHit =
  | { readonly kind: "block"; readonly id: string; readonly name: string; readonly detail: string; readonly score: number }
  | { readonly kind: "symbol"; readonly id: string; readonly name: string; readonly detail: string; readonly score: number };

const BREAKS = /[\s,()./-]+/;

/** Broken where the haystack is broken: "point-to-point" and "CB53-E", typed as they are printed, found nothing. */
export function queryWords(query: string): string[] {
  return query.toLowerCase().split(BREAKS).filter(Boolean);
}

/** A typed word matches the start of a word in the haystack: "c" finds Camera, not Access panel. */
export function hayHas(hay: string, word: string): boolean {
  return hay.split(BREAKS).some((part) => part.startsWith(word));
}

export function hayMatches(hay: string, words: readonly string[]): boolean {
  return words.every((word) => hayHas(hay, word));
}

function tileName(document: PlotDocument, block: Block): { name: string; series: string } {
  const series = document.stencil.series.find((item) => item.id === block.seriesId)?.name ?? "";
  return { name: block.name, series: series || block.name };
}

/** Everything a Block answers to, lower case. The Stencil tile carries it as `data-search`. */
export function blockHaystack(document: PlotDocument, block: Block, shownName: string): string {
  const words = tileName(document, block);
  const category = categoryOfBlock(document.stencil, block)?.name ?? "";
  const trade = block.figure === "equipment" ? (EQUIPMENT_WORDS[words.series.toUpperCase()] ?? FIGURE_WORDS.equipment) : (FIGURE_WORDS[block.figure] ?? "");
  return [block.name, shownName, words.series, category, trade].join(" ").toLowerCase();
}

/**
 * How well one thing matches: a name or tag prefix typed whole beats a name
 * that starts with it, which beats a word inside a name, which beats a
 * category or a trade word. Zero is no match.
 */
export function matchScore(words: readonly string[], names: readonly string[], hay: string): number {
  if (words.length === 0) return 1;
  if (!hayMatches(hay, words)) return 0;
  const phrase = words.join(" ");
  const lower = names.map((name) => queryWords(name).join(" "));
  if (lower.some((name) => name === phrase)) return 100;
  if (lower.some((name) => name.startsWith(phrase))) return 60;
  if (lower.some((name) => name.split(" ").some((part) => part.startsWith(words[0]!)))) return 40;
  if (hay.split(BREAKS).some((part) => part === words[0])) return 25;
  return 10;
}

export function symbolHaystack(symbol: LibrarySymbol): string {
  return `${symbol.name} ${symbol.category} ${symbol.words}`.toLowerCase();
}

/** Ranked hits across both, best first. `shownName` gives each Block its tile name. */
export function searchAll(input: {
  document: PlotDocument;
  query: string;
  shownName: (block: Block) => string;
  limit?: number;
}): SearchHit[] {
  const words = queryWords(input.query);
  if (words.length === 0) return [];
  const hits: SearchHit[] = [];
  for (const block of input.document.stencil.blocks) {
    const shown = input.shownName(block);
    const series = tileName(input.document, block).series;
    const score = matchScore(words, [block.name, shown, series], blockHaystack(input.document, block, shown));
    const category = categoryOfBlock(input.document.stencil, block)?.name;
    if (score > 0) hits.push({ kind: "block", id: block.id, name: shown, detail: [series, category].filter(Boolean).join(" · "), score: score + 5 });
  }
  for (const symbol of LIBRARY_SYMBOLS) {
    const score = matchScore(words, [symbol.name], symbolHaystack(symbol));
    if (score > 0) hits.push({ kind: "symbol", id: symbol.id, name: symbol.name, detail: `${symbol.category} · Libraries`, score });
  }
  hits.sort((a, b) => b.score - a.score);
  return input.limit ? hits.slice(0, input.limit) : hits;
}

/** What the Ctrl+K Blocks tab and the Stencil's Enter reach: set on each paint by `bindStencil`. */
export const searchHost = {
  document: null as PlotDocument | null,
  shownName: (block: Block): string => block.name,
  pickBlock: null as ((blockId: string, typicalId?: string) => void) | null,
};

export type InsertHit = Pick<SearchHit, "id" | "name" | "detail"> & { kind: SearchHit["kind"] | "typical" };

export function quickInsertHits(job: PlotDocument, query: string, shownName: (block: Block) => string, blocksOnly = false): InsertHit[] {
  const words = queryWords(query);
  const blocks = searchAll({ document: job, query, shownName });
  if (blocksOnly) {
    return words.length ? blocks.filter((hit) => hit.kind === "block").slice(0, 5)
      : job.stencil.blocks.slice(0, 5).map((block) => ({ kind: "block", id: block.id, name: shownName(block), detail: block.seriesId }));
  }
  if (!words.length) return [];
  const typicals = job.typicals.flatMap((typical): InsertHit[] => {
    const code = typicalCode(typical);
    const name = typical.subtitle || typical.title;
    const haystack = [code, name, typical.title, typical.kind, ...typical.parts.flatMap((part) => Object.values(part).filter((value) => typeof value === "string"))].join(" ").toLowerCase();
    return hayMatches(haystack, words) ? [{ kind: "typical", id: typical.id, name, detail: code }] : [];
  });
  return [...typicals.slice(0, 2), ...blocks.filter((hit) => hit.kind === "block"), ...typicals.slice(2), ...blocks.filter((hit) => hit.kind === "symbol")].slice(0, 5);
}
