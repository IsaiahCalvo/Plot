import type { Layer } from "./layers.ts";
import { deviceSite } from "./closet-homes.ts";
import { unnamedZones } from "./systems/paging-zones.ts";
import { ownersPoeRfiWords } from "./systems/poe-check.ts";
import { abbreviationMeaning, abbreviationsInSet, orderAbbreviations } from "./abbreviations.ts";
import { blockPlainName, blockWord, isBlockCode, titleWords } from "./block-words.ts";
import { cellularBlockWord, CELLULAR_WORDS } from "./systems/cellular.ts";
import type { CableType } from "./cable-types.ts";
import { closetPlanOf, type ClosetSource } from "./closets.ts";
import { typicalSheetOf, typicalsInSet } from "./detail-sheets.ts";
import { deviceField, findBlock, spotToConfirm, type Block, type Device, type Series, type Stencil } from "./device.ts";
import { isWork, statusOf, type DeviceStatus } from "./device-status.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import { deviceSymbol, isHornDevice, parseSymbolKey, styleKey, SYMBOL_WORDS, symbolStyleOf, symbolWords, type BlockSymbolStyles, type SymbolKey, type SymbolStyle } from "./plan-symbols.ts";
import { intercomRfis } from "./intercom-rfi.ts";
import { attachmentsOf, frontOf, rfisOf, statusWord, type Abbreviation, type FrontMatter, type PendingRfi, type SetIssue } from "./front-matter.ts";
import { frontSheetOf } from "./front-sheets.ts";
import { sheetRevisions } from "./revisions.ts";
import { setPrintedWords } from "./set-printed-words.ts";
import { artGeneration } from "./typical-gen/art.ts";
import { authoredSheets, drawingNumber, setSheets, type Sheet } from "./sheet.ts";
import { bubbleTextOf, bubblesOn, countsCables, loneHalfOf } from "./tag-bubble.ts";
import { logoForFirm } from "./company-logo.ts";
import { typicalCode, TYPICAL_KIND_INFO, type Typical, type TypicalImage } from "./typicals.ts";
import { legendRowHidden, type Overrides } from "./overrides.ts";
import { legendLineWords, legendRowOrder, legendRowWords, sortLegendRows } from "./legend-overrides.ts";

/**
 * What the front Sheets print, read from the job (front-of-set decisions 3,
 * 5, 6, 11, 12). Nothing here is typed twice: the cover's project lines come
 * from the title blocks, the Legend from the placed Devices, the Drawing List
 * from the Sheets and the issue record. Change the job and these change.
 */

export type FrontHost = {
  readonly project: { readonly name: string };
  readonly sections: readonly { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] }[];
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly cableTypes?: readonly CableType[];
  readonly typicals?: readonly Typical[];
  readonly tagStyle?: "auto" | "name" | "bubble";
  readonly front?: FrontMatter;
  /** His hand changes; the Legend reads the rows he hid or added (overrides.ts). */
  readonly overrides?: Overrides;
  readonly issues?: readonly SetIssue[];
  readonly lineSymbols?: true;
  /** The job's Layers: the Legend's DORI key takes the Camera views color from them. */
  readonly layers?: readonly Layer[];
  readonly symbolStyles?: BlockSymbolStyles;
  /** The riser's backbones: their cables print on C01, so the Legend lists their codes (bughunt 20). */
  readonly riser?: ClosetSource["riser"];
  readonly closets?: ClosetSource["closets"];
};

export type CoverFacts = {
  readonly projectName: string;
  readonly site: string;
  readonly address: string;
  /**
   * Every other site address the set covers: his typed list (`front set --addresses`), then each own-site
   * Sheet's (a campus building's plan with its own address). The cover prints one per line (S21-10).
   */
  readonly moreAddresses: readonly string[];
  /**
   * The other sites of a set of several, each its name with its address (Mt Holly, KAL-699 gap 7: three schools,
   * the cover named the first and printed the other two addresses bare). From own-site Sheets with a site name.
   */
  readonly moreSites?: readonly { readonly site: string; readonly address: string }[];
  readonly submittal: string;
  readonly systems: string;
  readonly date: string;
  readonly jobNumber: string;
  readonly revision: string;
  readonly basis: string;
  readonly status: string;
  /** The firm's lines; no `name` reads as Eastern DataComm's, as every cover printed before the field. */
  readonly company: { readonly name?: string; readonly address: string; readonly phone: string; readonly site: string; /** Its own logo, when the job has one. */ readonly logo?: TypicalImage };
  /** The picture under the title stack, when he gave the cover one. */
  readonly picture?: TypicalImage;
};

/** The cover Sheet's own value first, then the first Sheet in the set that has one. */
function shared(host: FrontHost, pick: (sheet: Sheet) => string): string {
  const cover = frontSheetOf(host.sections, "cover");
  const order = cover ? [cover, ...authoredSheets(host)] : authoredSheets(host);
  return order.map(pick).find((value) => value.trim())?.trim() ?? "";
}

export function newestIssue(host: Pick<FrontHost, "issues">): SetIssue | null {
  return host.issues && host.issues.length > 0 ? host.issues[host.issues.length - 1]! : null;
}

const sameSite = (a: string, b: string): boolean => plainAddress(a) === plainAddress(b);

/** "233 Woodside Ave., Newark" and "233 woodside ave newark" are one address. */
const plainAddress = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function coverFacts(host: FrontHost): CoverFacts {
  const front = frontOf(host);
  const issue = newestIssue(host);
  // Before the first recorded issue, the newest title block row stands in.
  const cover = frontSheetOf(host.sections, "cover");
  const row = cover ? sheetRevisions(cover, host.issues).at(-1)?.row : undefined;
  const address = shared(host, (sheet) => sheet.titleBlock.address);
  const seen = new Set([plainAddress(address)]);
  const site = shared(host, (sheet) => sheet.titleBlock.site);
  const ownSheets = authoredSheets(host).filter((sheet) => sheet.ownSite);
  const own = ownSheets.map((sheet) => sheet.titleBlock.address.trim());
  const typed = (front.addresses ?? []).filter((line) => line && !seen.has(plainAddress(line)) && seen.add(plainAddress(line)));
  // An own-site Sheet that names its own site prints that name over its address; one with no name of its own prints the address alone.
  const named = new Map(ownSheets.flatMap((sheet) => {
    const name = sheet.titleBlock.site.trim();
    return name && !sameSite(name, site) ? [[plainAddress(sheet.titleBlock.address), name] as const] : [];
  }));
  const rest = own.filter((line) => line && !seen.has(plainAddress(line)) && seen.add(plainAddress(line)));
  const moreSites = rest.filter((line) => named.has(plainAddress(line))).map((line) => ({ site: named.get(plainAddress(line))!, address: line }));
  const moreAddresses = [...typed, ...rest.filter((line) => !named.has(plainAddress(line)))];
  const logo = logoForFirm(front.companyLogo, shared(host, (sheet) => sheet.titleBlock.companyName));
  return {
    projectName: shared(host, (sheet) => sheet.titleBlock.projectName) || host.project.name,
    site,
    address,
    moreAddresses,
    ...(moreSites.length > 0 ? { moreSites } : {}),
    submittal: front.submittalNumber.trim(),
    systems: shared(host, (sheet) => sheet.titleBlock.systemsDescription),
    date: issue?.date ?? row?.date ?? "",
    jobNumber: front.jobNumber.trim(),
    revision: issue?.number ?? row?.number ?? "",
    basis: front.basisLine.trim() || issue?.basis || "",
    status: statusWord(front),
    company: {
      name: shared(host, (sheet) => sheet.titleBlock.companyName),
      address: shared(host, (sheet) => sheet.titleBlock.companyAddress),
      phone: shared(host, (sheet) => sheet.titleBlock.companyPhone),
      site: shared(host, (sheet) => sheet.titleBlock.companySite),
      ...(logo ? { logo } : {}),
    },
    ...(front.coverPicture ? { picture: front.coverPicture } : {}),
  };
}

export type LegendSymbol = {
  readonly customArt?: import("./custom-symbol.ts").CustomArt;
  readonly blockId: string;
  readonly figure: SymbolKey;
  /** The set this row draws in: the Block's own choice, else the job's. */
  readonly style?: SymbolStyle;
  readonly code: string;
  /** What the row prints: his words when he typed some, else Plot's. */
  readonly name: string;
  /** Plot's own words for the row, for "Use Plot's value". */
  readonly plotName: string;
  /** True when the name is his (legend-overrides.ts). */
  readonly reworded: boolean;
  /** His sort key when he moved the row. */
  readonly order?: number;
  readonly hidden: boolean;
  readonly placed: number;
  /** The symbol in full, its model too, whichever set the row prints in. */
  readonly symbol?: SymbolKey;
  /** How many rows its Block prints: his words go on this one row when it is one of several. */
  readonly lines?: number;
  /** How many of `placed` are not New, by status: the Legend counts and draws them apart (existing in gray). */
  readonly byStatus?: StatusCounts;
  /** `placed` split by the Building of the Sheet each Device is on, with its own status counts ("" for none). */
  readonly byBuilding?: BuildingCounts;
};

export type BuildingCounts = { readonly [building: string]: { readonly placed: number; readonly byStatus?: StatusCounts } };

function addBuildings(a: BuildingCounts | undefined, b: BuildingCounts | undefined): BuildingCounts | undefined {
  if (!a || !b) return a ?? b;
  const out: { [building: string]: { placed: number; byStatus?: StatusCounts } } = { ...a };
  for (const [building, count] of Object.entries(b)) {
    const was = out[building];
    const byStatus = addStatus(was?.byStatus, count.byStatus);
    out[building] = { placed: (was?.placed ?? 0) + count.placed, ...(byStatus ? { byStatus } : {}) };
  }
  return out;
}

/** The Building a Device on a Sheet counts in: its Sheet's Building as typed, "" for none or unplaced. */
function sheetBuildingOf(host: FrontHost, device: Device): string {
  if (device.placement.kind !== "placed") return "";
  // A part of the plan that shows another Building (floor-areas.ts) names it on the Device.
  if (device.building?.trim()) return device.building.trim().replace(/\s+/g, " ");
  const sheetId = device.placement.sheetId;
  for (const section of host.sections) {
    const sheet = section.sheets.find((item) => item.id === sheetId);
    if (sheet) return (sheet.building ?? "").trim().replace(/\s+/g, " ");
  }
  return "";
}

/**
 * The Buildings the Legend counts apart, in the order their Sheets come in the set: two or more, or none. EDC prints
 * each school's own counts (Amity, blind test 04: Bethany's LENS legend "Indoor Strobe, Quantity: 6", Orange's
 * exterior page "Outdoor Strobe, Quantity: 2"), so a job of several Buildings gets a Qty column for each.
 */
export function legendBuildings(host: FrontHost, rows: readonly LegendSymbol[]): string[] {
  const counted = new Set(rows.flatMap((row) => Object.entries(row.byBuilding ?? {}).filter(([, count]) => count.placed > 0).map(([building]) => building)));
  const named = [...counted].filter(Boolean);
  if (named.length < 2) return [];
  const order = authoredSheets(host).flatMap((sheet) => [sheet.building ?? "", ...(sheet.floorAreas ?? []).map((area) => area.building ?? "")]).map((name) => name.trim().replace(/\s+/g, " "));
  const at = (building: string) => { const index = order.indexOf(building); return index < 0 ? order.length : index; };
  const out = named.sort((a, b) => at(a) - at(b));
  // Devices on a Sheet with no Building still count, under a column of their own at the end.
  return counted.has("") ? [...out, ""] : out;
}

export type StatusCounts = { readonly [Key in Exclude<DeviceStatus, "new">]?: number };

function addStatus(a: StatusCounts | undefined, b: StatusCounts | undefined): StatusCounts | undefined {
  if (!a || !b) return a ?? b;
  const out: { [key: string]: number } = { ...a };
  for (const [key, count] of Object.entries(b)) out[key] = (out[key] ?? 0) + count;
  return out as StatusCounts;
}

/**
 * What the Legend counts, per Block: the Devices on the set's Sheets. A job with nothing placed on a plan keeps
 * its Devices on the schedules, and the Legend counts those, so its one camera's row prints "1", not a blank
 * Qty (Cape May Public Works, look pass 6).
 */
export function legendCounts(host: FrontHost): Map<string, number> {
  const counts = placedCounts(host);
  if (counts.size > 0) return counts;
  for (const device of host.devices) counts.set(device.blockId, (counts.get(device.blockId) ?? 0) + 1);
  return counts;
}

/** Devices on Sheets of the set, per Block. */
export function placedCounts(host: FrontHost): Map<string, number> {
  const ids = new Set(authoredSheets(host).map((sheet) => sheet.id));
  const counts = new Map<string, number>();
  for (const device of host.devices) {
    if (device.placement.kind === "placed" && ids.has(device.placement.sheetId)) counts.set(device.blockId, (counts.get(device.blockId) ?? 0) + 1);
  }
  return counts;
}

// "ST-I", "CW-2" and "CP-2" are codes too.

/**
 * Every Block of the Stencil as a Legend row, in Stencil order. `hidden` rows
 * are the ones the Legend leaves out: never placed and not added, or hidden by
 * hand. The panel lists all of them so he can add or hide a row.
 */
export function legendRows(host: FrontHost): LegendSymbol[] {
  const counts = legendCounts(host);
  const index = new Map(host.stencil.blocks.map((block, at) => [block.id, at]));
  const rows = host.stencil.blocks.map((block): LegendSymbol => {
    const placed = counts.get(block.id) ?? 0;
    const shown = !(legendRowHidden(host, block.id) ?? placed === 0);
    const code = isBlockCode(block.name) ? block.name.trim() : "";
    const series = host.stencil.series.find((item) => item.id === block.seriesId)?.name ?? "";
    // A booster's amplifier and antennas read by what they are, never "LENS-3 Antenna" or "Clock Repeater" (job 169 gap 5).
    const cell = cellularBlockWord(host, block);
    const name = series === "PA" && paHeadEnds(host) ? "Paging head end" : cell ? titleWords(cell) : blockPlainName(block, series);
    const words = legendRowWords(host, block.id);
    const order = legendRowOrder(host, block.id);
    return { ...(block.customArt ? { customArt: block.customArt } : {}), blockId: block.id, figure: block.figure, code, name: words ?? name, plotName: name, reworded: words !== undefined, ...(order !== undefined ? { order } : {}), hidden: !shown, placed };
  });
  // His order first (a sort key per moved row), else the Stencil's.
  return sortLegendRows(host, rows, (id) => index.get(id) ?? 0);
}

export function legendSymbols(host: FrontHost): LegendSymbol[] {
  return legendRows(host).filter((row) => !row.hidden);
}

/**
 * The Legend as it prints: each shown Block once per symbol its Devices draw
 * in the job's set, so a fixed camera inside and a PTZ outside get a row each
 * (plan-symbols.ts). A Block added by hand with nothing placed keeps one row.
 */
/**
 * One plan Sheet's own rows, for a legend on that plan (plan-legend.ts): only
 * the symbols placed on it, each with its count there.
 */
export function sheetSymbolRows(host: FrontHost, sheetId: string): { rows: LegendSymbol[]; style: SymbolStyle } {
  return symbolRowsOf(host, true, sheetId);
}

export function legendSymbolRows(host: FrontHost, options: { readonly merge?: boolean } = {}): { rows: LegendSymbol[]; style: SymbolStyle } {
  // A job is never changed in place, so its rows are worked out once: one A02
  // paint asked three times, 3 ms each (control check 2026-10-22).
  const merge = options.merge !== false;
  const kept = symbolRowsCache.get(host)?.[merge ? 1 : 0];
  if (kept) return kept;
  const made = symbolRowsOf(host, merge);
  const pair = symbolRowsCache.get(host) ?? [undefined, undefined];
  pair[merge ? 1 : 0] = made;
  symbolRowsCache.set(host, pair);
  return made;
}

type SymbolRows = { rows: LegendSymbol[]; style: SymbolStyle };
const symbolRowsCache = new WeakMap<FrontHost, [SymbolRows | undefined, SymbolRows | undefined]>();

function symbolRowsOf(host: FrontHost, merge: boolean, onlySheet?: string): SymbolRows {
  const style = symbolStyleOf(host);
  const sheets = new Set(onlySheet ? [onlySheet] : authoredSheets(host).map((sheet) => sheet.id));
  const rows = legendSymbols(host).flatMap((row) => {
    const block = host.stencil.blocks.find((item) => item.id === row.blockId);
    if (!block) return [row];
    const keys = new Map<string, number>();
    // The symbol in full (its model too) for each printed key, so the panel can show it in either set.
    const full = new Map<string, SymbolKey>();
    // The models each printed key stands for. The Line set draws every model alike, but its row still
    // names them, "Fixed camera, interior (CD53)", as the colored set does (Isaiah, 2026-10-21).
    const models = new Map<string, string[]>();
    // One printed symbol that stands for two models is two rows, each with its own count: 17 CD53 and one CM42 never
    // read "Fixed camera, interior (CM42) 18" (week-two walk L1). A row's key is its printed symbol, then that model.
    const figureOf = (rowKey: string): SymbolKey => rowKey.split("\u0000")[0] as SymbolKey;
    const words = (rowKey: string): string => {
      const key = figureOf(rowKey);
      const named = models.get(rowKey) ?? [];
      const said = horns.get(rowKey) ? symbolWords(key).replace(/^Speaker\b/, "Horn") : symbolWords(key);
      return parseSymbolKey(key).model || named.length === 0 ? said : `${said} (${named.join(", ")})`;
    };
    // Whether each printed key's Devices are all horns (Fort Lee gap 6, Specialty Steel gap 9): "Horn", not "Speaker".
    const horns = new Map<string, boolean>();
    const statuses = new Map<string, { [key: string]: number }>();
    const buildings = new Map<string, { [building: string]: { placed: number; byStatus?: { [key: string]: number } } }>();
    const take = (device: Device): void => {
      const raw = deviceSymbol(host, device, block);
      const printed = styleKey(raw, symbolStyleOf(host, block.id));
      const rawModel = parseSymbolKey(raw).model;
      const key = rawModel && !parseSymbolKey(printed).model ? `${printed}\u0000${rawModel}` : printed;
      keys.set(key, (keys.get(key) ?? 0) + 1);
      const status = statusOf(device);
      if (status !== "new") {
        const counts = statuses.get(key) ?? {};
        counts[status] = (counts[status] ?? 0) + 1;
        statuses.set(key, counts);
      }
      if (!onlySheet) {
        const split = buildings.get(key) ?? {};
        const building = sheetBuildingOf(host, device);
        const one = (split[building] ??= { placed: 0 });
        one.placed += 1;
        if (status !== "new") (one.byStatus ??= {})[status] = (one.byStatus[status] ?? 0) + 1;
        buildings.set(key, split);
      }
      if (parseSymbolKey(printed).id === "speaker") horns.set(key, (horns.get(key) ?? true) && isHornDevice(host, device));
      if (!full.has(key)) full.set(key, raw);
      const model = rawModel;
      if (model) models.set(key, [...new Set([...(models.get(key) ?? []), model])]);
    };
    for (const device of host.devices) {
      if (device.blockId === block.id && device.placement.kind === "placed" && sheets.has(device.placement.sheetId)) take(device);
    }
    // A row he shows for a Block with nothing on a plan (a job with no plan Sheet: Cape May's satellites) reads its
    // Devices off the Schedule, so it still names each kind and model and counts them (look pass 3).
    if (keys.size === 0 && !onlySheet) {
      for (const device of host.devices) if (device.blockId === block.id) take(device);
    }
    if (keys.size === 0) {
      // A plan's own legend lists only what is on that plan.
      if (onlySheet) return [];
      const raw = blockSymbol(host, block);
      const printed = styleKey(raw, symbolStyleOf(host, block.id));
      // A camera says its kind, side and model here too, as a placed one does: a job with no plan (Cape May's
      // satellites) listed three look-alike marks named "Verkada CD63-E" (look pass 3). His own words stay.
      if (/^camera/.test(parseSymbolKey(printed).id) && !row.reworded) {
        const model = parseSymbolKey(raw).model;
        const said = parseSymbolKey(printed).model || !model ? symbolWords(printed) : `${symbolWords(printed)} (${model})`;
        return [{ ...row, name: said, plotName: said, figure: printed, symbol: raw, lines: 1, style: symbolStyleOf(host, block.id) }];
      }
      return [{ ...row, figure: printed, symbol: raw, lines: 1, style: symbolStyleOf(host, block.id) }];
    }
    // Plot's words for one printed row. One plain kind keeps the Block's own name, unless that is only a bare code ("ST"): then the symbol says what it is.
    const plotNamed = (key: string): string => {
      if (row.customArt) return row.plotName;
      const parts = parseSymbolKey(figureOf(key));
      // "Exterior Strobe" already says it is outside: not "Strobe, exterior" beside "Interior Strobe".
      // A camera always says its kind, side and model, as Schneider names a symbol by what it is: "Fixed camera,
      // interior (CD53)" beside "Bullet camera, exterior (CB53-E)", never a Block's "Verkada CD53" (UI audit 19).
      if (/^camera/.test(parts.id)) return words(key);
      // A public safety BDA draws the booster's symbol but is no cell signal amplifier (Demarest ERCES, hub job 174).
      const cell = parts.id === "booster" ? cellularBlockWord(host, block) : null;
      if (cell && cell !== CELLULAR_WORDS.booster) return cell;
      const plain = keys.size === 1 && parts.id === block.figure && (!parts.exterior || /exterior/i.test(row.plotName)) && !horns.get(key);
      if (!plain) return words(key);
      return row.code && row.plotName === row.code ? SYMBOL_WORDS[parts.id] : row.plotName;
    };
    // His words for this printed row; else his words for the Block name its own symbol (a second kind it
    // draws, a PTZ beside a dome, keeps Plot's words).
    const named = (key: string): string => {
      const own = legendLineWords(host, block.id, figureOf(key));
      if (own !== undefined) return own;
      const parts = parseSymbolKey(figureOf(key));
      if (row.reworded && (keys.size === 1 || (parts.id === block.figure && !parts.exterior))) return row.name;
      return plotNamed(key);
    };
    return [...keys].map(([key, placed]) => {
      const name = named(key);
      const plotName = plotNamed(key);
      return { ...row, figure: figureOf(key), symbol: full.get(key) ?? figureOf(key), placed, name, plotName, reworded: name !== plotName, lines: keys.size, style: symbolStyleOf(host, block.id), ...(statuses.has(key) ? { byStatus: statuses.get(key) as StatusCounts } : {}), ...(buildings.has(key) ? { byBuilding: buildings.get(key) as BuildingCounts } : {}) };
    });
  });
  // The panel lists each Block's own rows (merge: false), so a twin he drags or rewords is still his to find.
  return { rows: merge ? sameSymbolOnce(rows) : rows, style };
}

/** Whether the job's PA Devices are paging head ends (their Typical leads with a controller, as V17's NQ-SYSCTRL), not adapters. */
function paHeadEnds(host: FrontHost): boolean {
  const pa = new Set(host.stencil.series.filter((item) => item.name === "PA").map((item) => item.id));
  const typicals = host.typicals ?? [];
  const devices = host.devices.filter((device) => pa.has(device.seriesId));
  return devices.length > 0 && devices.every((device) => {
    const typical = device.typical?.kind === "ref" ? typicals.find((item) => item.id === (device.typical as { typicalId: string }).typicalId) : undefined;
    return !!typical && (!!typical.wiring?.leadPart || /head end/i.test(`${typical.title} ${typical.subtitle}`));
  });
}

/** The symbol a Block draws before any of its Devices is placed: its default Typical's, as a new Device would. */
export function blockSymbol(host: FrontHost, block: Stencil["blocks"][number]): SymbolKey {
  const probe = { blockId: block.id } as unknown as Device;
  return deviceSymbol(host, probe, block);
}

/**
 * Two Blocks that draw the same symbol with the same words print one Legend row (UI audit 19): a Verkada
 * CB53 and a plain camera on the CB53 bullet Typical both read "Bullet camera, exterior (CB53-E)".
 */
function sameSymbolOnce(rows: readonly LegendSymbol[]): LegendSymbol[] {
  const out: LegendSymbol[] = [];
  for (const row of rows) {
    // A row with nothing counted that says what a counted row says is that row: a camera Block shown by hand beside
    // the Block the one camera is on printed two "Fixed camera, exterior (CR63-E)" lines, one with no Qty (look pass 6).
    const twin = row.customArt ? -1 : out.findIndex((kept) => !kept.customArt && kept.name === row.name && (kept.figure === row.figure || kept.placed === 0 || row.placed === 0));
    if (twin < 0) {
      // Rows of one symbol sit together, under the first of them: "Fixed camera, interior (CD53)" then "(CM42)",
      // though their Blocks lie apart in the Stencil. A row he moved himself stays where he put it.
      let last = -1;
      if (row.order === undefined) out.forEach((kept, index) => { if (kept.figure === row.figure) last = index; });
      if (last < 0) out.push(row);
      else out.splice(last + 1, 0, row);
    } else {
      const byStatus = addStatus(out[twin]!.byStatus, row.byStatus);
      const byBuilding = addBuildings(out[twin]!.byBuilding, row.byBuilding);
      // The counted row's symbol is the one on the drawings.
      const base = out[twin]!.placed === 0 && row.placed > 0 ? { ...row, ...(out[twin]!.order !== undefined ? { order: out[twin]!.order } : {}) } : out[twin]!;
      out[twin] = { ...base, placed: out[twin]!.placed + row.placed, ...(byStatus ? { byStatus } : {}), ...(byBuilding ? { byBuilding } : {}) };
    }
  }
  return out;
}

/** Cable codes the set uses: on its Devices and its printed Typicals, with a composite's members. */
export function cablesInSet(host: FrontHost): CableType[] {
  const types = host.cableTypes ?? [];
  const ids = new Set<string>();
  const add = (spec: Device["cable"] | Typical["defaultCable"] | null | undefined): void => {
    if (spec?.kind === "list") spec.items.forEach((item) => ids.add(item.cableTypeId));
  };
  const placed = new Set(authoredSheets(host).map((sheet) => sheet.id));
  host.devices.filter((device) => device.placement.kind !== "placed" || placed.has(device.placement.sheetId)).forEach((device) => add(device.cable));
  const printed = typicalsInSet({ typicals: host.typicals ?? [], devices: host.devices });
  printed.forEach((typical) => add(typical.defaultCable));
  // A new panel with no cable typed still runs its own network cable, and the Cable Schedule and the BOM list it
  // (bubbleCable, set-schedules/table.ts): Manchester's Legend read L6 alone beside an A1 row (look pass 11).
  const network = types.find((type) => type.code.toUpperCase() === "A1");
  const byId = new Map(printed.map((typical) => [typical.id, typical]));
  if (network && host.devices.some((device) => !device.cable && isWork(device) && findBlock(host.stencil, device.blockId)?.figure === "acp" && !(device.typical?.kind === "ref" && byId.get(device.typical.typicalId)?.defaultCable))) ids.add(network.id);
  // A cable a printed Typical's wiring draws is on the drawings, whether or not a Device runs it: Mountainside's
  // I1 drew "E2" and Somerset's A2 "D1" with no Legend row to say what they are.
  const drawn = new Set(printed.flatMap((typical) => typicalWiring(typical)?.cables.map((cable) => cable.code) ?? []));
  types.filter((type) => drawn.has(type.code)).forEach((type) => ids.add(type.id));
  if (host.closets?.length) closetPlanOf(host as ClosetSource).backbones.forEach((line) => line.cables.forEach((item) => ids.add(item.cableTypeId)));
  const used = types.filter((type) => ids.has(type.id));
  // A composite (L = L1, L2, L3, L4) brings the cables it names.
  const named = new Set(used.flatMap((type) => [...type.description.matchAll(/\b[A-Z]{1,2}\d\b/g)].map((match) => match[0])));
  return types.filter((type) => ids.has(type.id) || named.has(type.code));
}

export type TypicalIndexRow = { readonly code: string; readonly title: string; readonly sheet: string };

/**
 * A Typical's line in the Legend: "Interior Fixed Mini-Dome", not "Detail,
 * Interior Fixed Mini-Dome". The kind's stock title ("Detail", "Layout and
 * Wiring") is the column's word, not part of what the Typical is; a title he
 * typed still leads (first-use ruling 2026-10-03). The library's own detail
 * headings count as stock too, whatever the kind: a W1's "Installation and
 * Wiring Detail", a U1's "Elevation Detail", an M4's "Detail" (bughunt 24).
 */
const STOCK_TITLES = new Set(["detail", "elevation detail", "installation and wiring detail", "layout and wiring"]);

export function typicalIndexTitle(typical: Pick<Typical, "kind" | "title" | "subtitle">): string {
  const stock = TYPICAL_KIND_INFO[typical.kind]?.titleWord ?? "";
  const title = typical.title.trim();
  const subtitle = typical.subtitle.trim();
  if (subtitle && (title.toLowerCase() === stock.toLowerCase() || STOCK_TITLES.has(title.toLowerCase()))) return subtitle;
  return [title, subtitle].filter(Boolean).join(", ");
}

export function typicalIndex(host: FrontHost): TypicalIndexRow[] {
  const typicals = host.typicals ?? [];
  return typicalsInSet({ typicals, devices: host.devices }).map((typical) => ({
    code: typicalCode(typical),
    title: typicalIndexTitle(typical),
    sheet: typicalSheetOf({ typicals, devices: host.devices, sections: host.sections }, typical.id) ?? "",
  }));
}

/** The tag grammar the Legend's Device Labeling box spells out. */
export type Labeling = { readonly pattern: string; readonly types: readonly Abbreviation[]; readonly floor: boolean; readonly bubble: boolean; readonly lone?: "cable" | "typical"; readonly counted?: true };

function patternOf(series: Series): string {
  return series.pieces.map((piece) => (piece.kind === "text" ? "XX" : piece.kind === "floor" ? "YY" : "ZZ")).join("-");
}

export function labeling(host: FrontHost): Labeling | null {
  const rows = legendSymbols(host);
  const blocks = new Set(rows.map((row) => row.blockId));
  // The Legend row's plain name ("Speaker"), not the Block's bare code ("SPK SPK", bughunt 2).
  const rowName = new Map(rows.map((row) => [row.blockId, row.name]));
  const used = host.stencil.blocks.filter((block) => blocks.has(block.id));
  const series = [...new Map(used.map((block) => [block.seriesId, host.stencil.series.find((item) => item.id === block.seriesId)])).values()].filter((item): item is Series => Boolean(item));
  if (series.length === 0) return null;
  const types = new Map<string, string>();
  const under = new Map<string, Block[]>();
  for (const block of used) {
    const prefix = host.stencil.series.find((item) => item.id === block.seriesId)?.pieces.find((piece) => piece.kind === "text");
    if (prefix?.kind !== "text") continue;
    under.set(prefix.value, [...(under.get(prefix.value) ?? []), block]);
    if (!types.has(prefix.value)) types.set(prefix.value, abbreviationMeaning(prefix.value) || rowName.get(block.id) || block.name);
  }
  // Two Blocks under one prefix name it by what they share: LENS-2 and LENS-3 both tag LENS, and the key read
  // "LENS LENS-2" on a job whose other school has a LENS-3 (Amity, blind test round 3 gap 4).
  for (const [code, blocks] of under) {
    if (abbreviationMeaning(code)) continue;
    const meanings = [...new Set(blocks.map((block) => rowName.get(block.id) || block.name))];
    if (meanings.length < 2) continue;
    const figures = new Set(blocks.map((block) => block.figure));
    const shared = figures.size === 1 ? blockWord({ name: code, figure: blocks[0]!.figure }, code) : "";
    types.set(code, shared && shared !== code ? shared : meanings.join(", "));
  }
  const bubbleHost = { devices: host.devices, typicals: host.typicals, cableTypes: host.cableTypes, tagStyle: host.tagStyle };
  const bubble = bubblesOn(bubbleHost);
  const lone = bubble ? loneHalfOf(bubbleHost) : null;
  return {
    pattern: patternOf(series[0]!),
    types: [...types].map(([code, meaning]) => ({ code, meaning })),
    floor: series.some((item) => item.pieces.some((piece) => piece.kind === "floor")),
    bubble,
    ...(lone ? { lone } : {}),
    ...(bubble && host.devices.some((device) => countsCables(bubbleTextOf(bubbleHost, device).cable)) ? { counted: true as const } : {}),
  };
}

/** The words the set prints, to find the abbreviations it uses. */
function setTexts(host: FrontHost): string[] {
  const sheets = authoredSheets(host);
  return [
    ...host.devices.map((device) => device.name),
    // Every schedule's Location and the riser name the closets: MDF, IDF 1 (UI audit 28).
    ...(host.closets ?? []).map((closet) => closet.name),
    ...legendSymbols(host).map((row) => row.code),
    ...sheets.flatMap((sheet) => [sheet.titleBlock.drawingTitle, sheet.titleBlock.systemsDescription, ...(sheet.notes?.notes.map((note) => note.text) ?? [])]),
    ...cablesInSet(host).flatMap((type) => [type.application, type.description]),
    ...typicalIndex(host).map((row) => row.title),
  ];
}

/** Once per job and drawing art (setPrintedWords reads the art): a Legend paint asked three times, 6 ms each. */
const abbreviationsCache = new WeakMap<FrontHost, { art: number; list: Abbreviation[] }>();

export function abbreviationsFor(host: FrontHost): Abbreviation[] {
  const art = artGeneration();
  const kept = abbreviationsCache.get(host);
  if (kept && kept.art === art) return kept.list;
  const list = abbreviationsOf(host);
  abbreviationsCache.set(host, { art, list });
  return list;
}

/** A figure's own code: the kinds `abbreviationsInSet` lists a device code for. */
const FIGURE_CODE: Partial<Record<string, string>> = { camera: "C", cardReader: "CR", door: "D" };

/** The kinds of Device the job has (abbreviations.ts DeviceKinds): each figure's code and each tag's letters. */
function deviceKinds(host: FrontHost): Set<string> {
  const kinds = new Set<string>();
  for (const device of host.devices) {
    const code = FIGURE_CODE[findBlock(host.stencil, device.blockId)?.figure ?? ""];
    if (code) kinds.add(code);
    const prefix = host.stencil.series.find((item) => item.id === device.seriesId)?.pieces.find((piece) => piece.kind === "text");
    if (prefix?.kind === "text") kinds.add(prefix.value.toUpperCase());
  }
  return kinds;
}

/**
 * The printed words less the room names the schedules print: "ESL 208" is a room, not an Electric Strike Lock
 * (Rahway, job 29 gap 10). A closet's name (MDF, IDF 1) stays, since the set names it as one.
 */
function withoutRooms(host: FrontHost, words: readonly string[]): string[] {
  const closets = new Set((host.closets ?? []).map((closet) => closet.name.trim().toUpperCase()));
  const rooms = [...new Set(host.devices.map((device) => device.fields?.location?.trim() ?? ""))].filter((room) => /[A-Z]{2}/.test(room) && !closets.has(room.toUpperCase()));
  if (rooms.length === 0) return [...words];
  return words.map((word) => rooms.reduce((text, room) => text.split(room).join(" "), word));
}

function abbreviationsOf(host: FrontHost): Abbreviation[] {
  const listed = abbreviationsInSet(frontOf(host), setTexts(host), withoutRooms(host, setPrintedWords(host)), deviceKinds(host));
  // A Legend row's code the master list lacks (SPK, ST-I, CW) is spelled out
  // here too, so every tag prefix on the plans has a meaning (bughunt 1).
  const front = frontOf(host);
  const hidden = new Set(front.abbreviationsHidden.map((code) => code.toUpperCase()));
  const have = new Set(listed.map((item) => item.code.toUpperCase()));
  const rows = legendSymbols(host);
  const extra = rows
    .filter((row) => row.code && row.name !== row.code && !have.has(row.code) && !hidden.has(row.code))
    .map((row) => ({ code: row.code, meaning: row.name }));
  // A booster Block's tags carry their own letters (BDA tags WP-1-01): those letters mean the amplifier too (job 169 gap 5).
  for (const row of rows) {
    const block = host.stencil.blocks.find((item) => item.id === row.blockId);
    if (!block || !cellularBlockWord(host, block)) continue;
    const prefix = host.stencil.series.find((item) => item.id === block.seriesId)?.pieces.find((piece) => piece.kind === "text");
    const code = prefix?.kind === "text" ? prefix.value.trim().toUpperCase() : "";
    if (code && /^[A-Z]{2,6}$/.test(code) && code !== row.code && !have.has(code) && !hidden.has(code) && !abbreviationMeaning(code)) extra.push({ code, meaning: row.name });
  }
  const unique = extra.filter((item, i) => extra.findIndex((other) => other.code === item.code) === i);
  // A PA that is the paging head end (V17) is no paging adapter (Fort Lee gap 6, Watchung gap 8). His own words stay.
  const head = paHeadEnds(host);
  const worded = listed.map((item) => (head && item.code.toUpperCase() === "PA" && /paging adapter/i.test(item.meaning) ? { ...item, meaning: "Paging Head End" } : item));
  return orderAbbreviations([...worded, ...unique], front.abbreviationOrder);
}

/** One Drawing List row: a Sheet, or an outside document marked Attached (`attached`), which has no Drawing Number and no X. */
export type ListRow = { readonly number: string; readonly title: string; readonly marks: readonly boolean[]; readonly attached?: true };

/** What an Attached row's number column prints. */
export const ATTACHED_WORD = "Attached";
export type DrawingList = { readonly issues: readonly SetIssue[]; readonly rows: readonly ListRow[]; readonly jobNumber?: string; readonly descIn?: number; readonly rfis?: readonly PendingRfi[] };

/**
 * One row per Sheet of the set in order, one X column per issue (decision 6),
 * then the outside documents he listed, each marked Attached: on the list,
 * off the Sheet count (slice 19).
 */
export function drawingList(host: FrontHost): DrawingList {
  const issues = host.issues ?? [];
  const rows = setSheets(host).map((sheet) => ({
    number: drawingNumber(sheet.id),
    title: sheet.titleBlock.drawingTitle || sheet.name,
    marks: issues.map((issue) => issue.sheetIds.includes(sheet.id)),
  }));
  const attached = attachmentsOf(frontOf(host)).map((item): ListRow => ({ number: ATTACHED_WORD, title: item.title, marks: issues.map(() => false), attached: true }));
  // The few zone and closet questions go ahead of the many spot rows, which can run past the page (blind test 04: 39 spots).
  const typed = rfisOf(frontOf(host));
  const rfis = [...typed, ...zoneRfis(host), ...poeRfis(host, typed), ...closetRfis(host.closets ?? []), ...intercomRfis(host), ...spotRfis(host.devices)];
  return { issues, rows: [...rows, ...attached], jobNumber: frontOf(host).jobNumber.trim(), ...(rfis.length ? { rfis } : {}) };
}

/** The owner's switches whose PoE budget nobody gave (systems/poe-check.ts): one row each, unless a typed RFI asks. */
function poeRfis(host: FrontHost, typed: readonly PendingRfi[]): PendingRfi[] {
  if (!host.typicals) return [];
  return ownersPoeRfiWords(host as never, typed.map((rfi) => rfi.description)).map((description) => ({ gc: "", se: "", description }));
}

/**
 * The Pending RFI Log's rows for paging zones an amplifier lists by number with no name yet (KAL-694): Amity sells three
 * zones a school and EDC asks "What are the 3 zones?" on its notes page (PAGING Bethany p3). Naming the zone takes the
 * row off.
 */
export function zoneRfis(host: FrontHost): PendingRfi[] {
  if (!host.typicals) return [];
  const zones = unnamedZones(host as never);
  const many = new Set(zones.map((zone) => zone.site)).size > 1;
  return zones.map((zone) => {
    const site = many ? deviceSite(host as never, zone.amp) : "";
    return { gc: "", se: "", description: `Name paging zone ${zone.number} (${zone.amp.name}, Ch ${zone.channel})${site ? ` at ${site}` : ""}: the zone has no name yet.`.slice(0, 200) };
  });
}

/**
 * The Pending RFI Log's rows for closets whose room nobody has confirmed (KAL-714, Amity, blind test 04). EDC's LENS
 * layouts mark "MDF/IDF (Assumption Per Seo) Rm: Tel/Data" at Bethany and "MDF/IDF (Location Unknown) Not on Map"
 * at Orange, and the Orange notes ask "Where is the location of the MDF or IDF where the Head-end and UPS will be
 * installed?". One row per closet marked assumed or verify in field, before the Devices' rows.
 */
export function closetRfis(closets: NonNullable<FrontHost["closets"]>): PendingRfi[] {
  return closets.flatMap((closet): PendingRfi[] => {
    const name = [closet.name, closet.building?.trim()].filter(Boolean).join(", ");
    const room = closet.room.trim();
    if (closet.verify) return [{ gc: "", se: "", description: `Name the room for ${name}: the room is not known yet.`.slice(0, 200) }];
    if (closet.assumed) return [{ gc: "", se: "", description: `Confirm the room of ${name}${room ? ` (${room})` : ""}: it is placed on a guess.`.slice(0, 200) }];
    return [];
  });
}

/**
 * The Pending RFI Log's own rows for spots nobody has confirmed (device.ts `spot`; blind tests 01 and 04): EDC's
 * layouts print "Assumption Per Seo" and "Location Unknown, Not on Map" and ask on a notes page. One row per
 * Device, after the RFIs he typed; clearing the Spot takes the row off.
 */
export function spotRfis(devices: readonly Device[]): PendingRfi[] {
  return devices.flatMap((device): PendingRfi[] => {
    const spot = spotToConfirm(device);
    if (!spot || statusOf(device) === "remove") return [];
    const room = deviceField(device, "location").trim();
    const where = room ? ` (${room})` : "";
    const description = spot === "Assumed" ? `Confirm the spot of ${device.name}${where}: it is placed on a guess.` : `Name the room for ${device.name}${where}: the room is not known yet.`;
    return [{ gc: "", se: "", description: description.slice(0, 200) }];
  });
}
