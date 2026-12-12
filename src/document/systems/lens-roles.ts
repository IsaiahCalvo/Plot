import { deviceField, type Device } from "../device.ts";
import { SYSTEM_PRODUCTS, type SystemProduct } from "./products.ts";
import { seriesPrefix, typicalCodeOf, type SystemHost } from "./host.ts";

/**
 * What a Device is in a LENS job. Read from its Block first (the built-in
 * LENS Blocks), then its tag prefix (EDC's LDB, ST-E, ST-I, EXP, BB, RSS,
 * ATS; LDS for a wired Stopper, so the two button kinds never share a tag
 * series), then its LENS Typical. LENS IP is the default head end: a Device
 * tagged LENS reads as LENS-2 only from the LENS-2 Block, a LENS-2 Typical
 * (X10 to X12) or "LENS-2" in its model.
 */
export type LensRole = "headIp" | "head2" | "exp" | "ldbIp" | "ldbWired" | "strobeExt" | "strobeInt" | "bb2" | "bb4" | "rss" | "ats";

const BY_BLOCK: Readonly<Record<string, LensRole>> = {
  "block-lens-ip": "headIp",
  "block-lens-2": "head2",
  // LENS-3 is the LENS-2 board with the wireless base station (lens-design.md 7): the same strobe circuits and 66 block.
  "block-lens-3": "head2",
  "block-exp": "exp",
  "block-ldb": "ldbIp",
  "block-ldb-wired": "ldbWired",
  "block-st-e": "strobeExt",
  "block-st-i": "strobeInt",
  "block-bb": "bb2",
  "block-bb4": "bb4",
  "block-rss": "rss",
  "block-ats": "ats",
};

const BY_CODE: Readonly<Record<string, LensRole>> = {
  X1: "ldbIp", X2: "ldbWired", X3: "bb2", X4: "bb4", X5: "strobeInt", X6: "strobeExt", X8: "ats", X15: "ats", X10: "ldbWired", X11: "strobeInt", X13: "strobeExt", X14: "strobeInt",
};

export function lensRole(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): LensRole | null {
  const model = deviceField(device, "model");
  const byBlock = BY_BLOCK[device.blockId];
  if (byBlock === "headIp" && /lens-?2/i.test(model)) return "head2";
  if (byBlock) return byBlock;
  const prefix = seriesPrefix(host, device).toUpperCase();
  if (prefix === "ST-E") return "strobeExt";
  if (prefix === "ST-I") return "strobeInt";
  if (prefix === "EXP") return "exp";
  if (prefix === "ATS") return "ats";
  if (prefix === "LDS") return "ldbWired";
  if (prefix === "RSS") return "rss";
  const code = typicalCodeOf(host, device);
  if (prefix === "LENS") return /lens-?[23]|lensbase[23]/i.test(model) || ["X10", "X11", "X12"].includes(code) ? "head2" : "headIp";
  if (prefix === "LDB") return code === "X2" || code === "X10" || /stopper|wired|ss2/i.test(model) ? "ldbWired" : "ldbIp";
  if (prefix === "BB") return code === "X4" || /4|lensbe3|sce-10/i.test(model) ? "bb4" : "bb2";
  return BY_CODE[code] ?? null;
}

/** A LENS-3 head end: its Block, or LENS-3 or LENSBASE3A typed for its model (Amity Orange, blind test 04). */
export function isLens3(device: Pick<Device, "blockId" | "fields">): boolean {
  return device.blockId === "block-lens-3" || /\blens-?3\b|lensbase3/i.test(deviceField(device, "model"));
}

/** The head end's own words: LENS-3 prints as itself, never as the LENS-2 board it is built on. */
export function headName(device: Pick<Device, "blockId" | "fields">, role: LensRole): string {
  return isLens3(device) ? "LENS-3" : role === "head2" ? "LENS-2" : "LENS IP";
}

export const isHead = (role: LensRole | null): role is "headIp" | "head2" => role === "headIp" || role === "head2";
export const isStrobe = (role: LensRole | null): role is "strobeExt" | "strobeInt" => role === "strobeExt" || role === "strobeInt";
export const isButton = (role: LensRole | null): role is "ldbIp" | "ldbWired" => role === "ldbIp" || role === "ldbWired";
/** Head ends and expansions: the supplies strobes land on. */
export const isSupply = (role: LensRole | null): role is "headIp" | "head2" | "exp" => isHead(role) || role === "exp";

/** The strobe part a Device is: RECT-16 when its model says so, else RECT-37 (EDC's default, blue). */
export function strobeProduct(device: Device): SystemProduct {
  return SYSTEM_PRODUCTS.get(/rect-?16/i.test(deviceField(device, "model")) ? "rect16" : "rect37")!;
}

/**
 * building: the Sheet's building, else its own site for a Sheet with its own site (job 127: two schools on
 * own-site Sheets shared one strobe pool). site: the own-site Sheet's site, "" on a Sheet of the set's site.
 * place: the words that name it, the own-site Sheet's site as typed, else the building.
 */
export type LensDevice = { readonly device: Device; readonly role: LensRole; readonly building?: string; readonly site?: string; readonly place?: string };

type LensSheet = { readonly id: string; readonly building?: string; readonly ownSite?: true; readonly titleBlock?: { readonly site?: string } };

/** Every LENS Device in the job with its role, building and site. */
export function lensDevices(host: Pick<SystemHost, "stencil" | "typicals" | "devices"> & { readonly sections?: readonly { readonly sheets: readonly LensSheet[] }[] }): LensDevice[] {
  const sheetOf = new Map<string, { building: string; site: string; place: string }>();
  for (const section of host.sections ?? []) {
    for (const sheet of section.sheets) {
      const site = sheet.ownSite ? `site:${(sheet.titleBlock?.site ?? "").trim().toLowerCase() || sheet.id}` : "";
      const place = (sheet.ownSite ? (sheet.titleBlock?.site ?? "").trim() : "") || (sheet.building ?? "").trim();
      sheetOf.set(sheet.id, { building: (sheet.building ?? "").trim() || site, site, place });
    }
  }
  const out: LensDevice[] = [];
  for (const device of host.devices) {
    const role = lensRole(host, device);
    if (!role) continue;
    const at = device.placement.kind === "placed" ? sheetOf.get(device.placement.sheetId) : undefined;
    out.push({ device, role, building: at?.building ?? "", site: at?.site ?? "", ...(at?.place ? { place: at.place } : {}) });
  }
  return out;
}

/**
 * The head end a LENS Device belongs to: the one in its own Building on its own site, else on its own site, else the
 * first. Each school on its own site has its own head end (Amity: LENS-2 at Bethany, LENS-3 at Orange; Great Meadows,
 * hub job 163), so a wired station or button box lands on, and draws from, its own school's head end.
 */
export function lensHeadFor<T extends Pick<LensDevice, "building" | "site">>(heads: readonly T[], x: Pick<LensDevice, "building" | "site">): T | undefined {
  if (heads.length <= 1) return heads[0];
  const site = x.site ?? "";
  const building = x.building ?? "";
  return heads.find((h) => (h.site ?? "") === site && (h.building ?? "") === building) ?? heads.find((h) => (h.site ?? "") === site) ?? heads[0];
}

export const LENS_ROLE_WORDS: Readonly<Record<LensRole, string>> = {
  headIp: "LENS IP Head End",
  head2: "LENS-2 Controller",
  exp: "LENS Expansion",
  ldbIp: "Lockdown Button (IP, PoE)",
  ldbWired: "Lockdown Station (Wired Stopper)",
  strobeExt: "Exterior Strobe",
  strobeInt: "Interior Strobe",
  bb2: "Button Box (Strobes On, Reset)",
  bb4: "Button Box (Evacuate, Shelter, Strobes On, Reset)",
  rss: "Remote Status and Reset Station",
  ats: "ATS Signboard",
};
