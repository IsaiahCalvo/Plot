import type { Block, Category, Device } from "../device.ts";
import type { Typical } from "../typicals.ts";

/**
 * A cellular booster job's Blocks by what they are (Black Horse Pike, job 169 gaps 5 and 6): the amplifier
 * (BDA, the head end in its closet) and the three server antennas EDC draws apart, a ceiling dome, a low-profile
 * dome with its reflector and a wall panel. Read from the Block's Typical first (its amplifier or server antenna
 * part: a WilsonPro Enterprise 4330, a 304412 dome, a 314406 low-profile dome, a 311135 panel), else from a Block
 * in a Cellular Category by its name. A LENS-3 antenna or a clock repeater is none of these.
 */
export type CellularKind = "booster" | "dome" | "lowProfile" | "panel";

/** A cellular booster (BDA, DAS) by its words. */
const CELL = /cellular|cell signal|booster|\bbda\b|\bdas\b|wilson/i;
/** WilsonPro's wall panel antennas (311135 wide band, 311243, 314473), else the word. */
const PANEL = /panel|\b311135\b|\b311243\b|\b314473\b/i;
/** WilsonPro's low-profile dome (314406, with its reflector), else the words. */
const LOW_PROFILE = /low[- ]?profile|\b314406\b/i;

type PartLike = { readonly kind: string; readonly label?: string; readonly keyText?: string; readonly productId?: string; readonly byOthers?: boolean };
type Host = { readonly typicals?: readonly Typical[]; readonly stencil: { readonly blocks: readonly Block[]; readonly categories?: readonly Category[] } };

const partWords = (part: PartLike): string => `${part.label ?? ""} ${part.keyText ?? ""} ${part.productId ?? ""}`;

function antennaKind(words: string): CellularKind {
  if (LOW_PROFILE.test(words)) return "lowProfile";
  if (PANEL.test(words)) return "panel";
  return "dome";
}

/** What a Typical makes a Device: its amplifier, else its server antenna (the lead part first). Null for anything else. */
export function cellularKindOfTypical(typical: Typical | null | undefined): CellularKind | null {
  const spec = typical?.wiring;
  if (!spec) {
    // A Typical with no wiring says it in its key rows and title.
    const words = `${typical?.title ?? ""} ${typical?.subtitle ?? ""} ${(typical?.parts ?? []).map((part) => `${part.description} ${part.maker} ${part.partNumber}`).join(" ")}`;
    if (!typical || !CELL.test(words)) return null;
    if (/antenna/i.test(`${typical.title} ${typical.subtitle}`)) return antennaKind(words);
    if (/amplifier|booster|head end|\bbda\b/i.test(words)) return "booster";
    return /antenna/i.test(words) ? antennaKind(words) : null;
  }
  const parts = spec.parts.filter((part) => !part.byOthers) as readonly PartLike[];
  const lead = parts.find((part) => (part as { id?: string }).id === spec.leadPart);
  const amp = parts.find((part) => part.kind === "amplifier" && CELL.test(`${partWords(part)} ${typical!.subtitle}`));
  if (amp && (!lead || lead === amp || lead.kind !== "serverAntenna")) return "booster";
  const antenna = lead?.kind === "serverAntenna" ? lead : parts.find((part) => part.kind === "serverAntenna");
  return antenna ? antennaKind(`${partWords(antenna)} ${typical!.subtitle}`) : null;
}

/** A Block in a Cellular Category (or named for one) by its own name: "BDA", "PAN", "LPA", "ANT". */
export function cellularKindOfBlock(host: Host, block: Block): CellularKind | null {
  const category = block.categoryId ? host.stencil.categories?.find((item) => item.id === block.categoryId) : undefined;
  const words = `${category?.id ?? ""} ${category?.name ?? ""}`;
  if (!CELL.test(words) && !CELL.test(block.name)) return null;
  const name = block.name;
  if (/\bBDA\b|\bWP\b|amplifier|booster|head end/i.test(name)) return "booster";
  if (/\bLPA\b/.test(name) || LOW_PROFILE.test(name)) return "lowProfile";
  if (/\bPAN\b/.test(name) || PANEL.test(name)) return "panel";
  if (/\bANT\b|antenna|dome/i.test(name)) return "dome";
  return null;
}

function typicalOf(host: Host, device: Pick<Device, "blockId" | "typical">, block: Block | undefined): Typical | null {
  const typicals = host.typicals ?? [];
  const link = device.typical;
  if (link?.kind === "ref") return typicals.find((item) => item.id === link.typicalId) ?? null;
  if (link) return null;
  return block?.defaultTypicalId ? (typicals.find((item) => item.id === block.defaultTypicalId) ?? null) : null;
}

/** What a Device (or a Block's probe, `{ blockId }`) is on a booster job: its Typical's word first, else its Block's. */
export function cellularKind(host: Host, device: Pick<Device, "blockId" | "typical">): CellularKind | null {
  const block = host.stencil.blocks.find((item) => item.id === device.blockId);
  const typical = typicalOf(host, device, block);
  return cellularKindOfTypical(typical) ?? (block ? cellularKindOfBlock(host, block) : null);
}

/** What the Legend and the Blocks panel call each kind. */
export const CELLULAR_WORDS: Readonly<Record<CellularKind, string>> = {
  booster: "Cell signal amplifier",
  dome: "Ceiling dome antenna",
  lowProfile: "Low-profile dome antenna",
  panel: "Wall panel antenna",
};

/** A public safety BDA (ERCES, NFPA 1221 / IFC 510), by Wilson's words: "Public Safety BDA, 700/800 MHz, Class B, UL 2524". */
const PUBLIC_SAFETY = /public safety|\berces\b|\bul 2524\b|\bnfpa 1221\b/i;

/**
 * A passive DAS's splitter or branch tap Block (Demarest ERCES, hub job 174): its Typical's lead part is a splitter,
 * with no amplifier and no antenna. Wilson's RoMBoM calls them "2-Way Splitter" (781001) and "Tap".
 */
function passiveWord(typical: Typical | null): string | null {
  const spec = typical?.wiring;
  if (!spec || spec.parts.some((part) => part.kind === "amplifier" || part.kind === "serverAntenna")) return null;
  const lead = spec.parts.find((part) => part.id === spec.leadPart) ?? spec.parts[0];
  if (lead?.kind !== "splitter") return null;
  return /\btap\b|coupler/i.test(partWords(lead as PartLike)) ? "Coax tap" : "Coax splitter";
}

/** True when a booster's Typical is a public safety BDA (an ERCES head end), not a cell signal amplifier. */
function isPublicSafetyTypical(typical: Typical | null): boolean {
  const amp = typical?.wiring?.parts.find((part) => part.kind === "amplifier") as PartLike | undefined;
  return PUBLIC_SAFETY.test(`${amp ? partWords(amp) : ""} ${typical?.subtitle ?? ""}`);
}

/**
 * A job whose booster is a public safety BDA (ERCES, NFPA 1221 / IFC 510): its riser is the ERCES riser, not a
 * cellular booster's (Demarest ERCES, hub job 174 gap 11: C01 printed "Cellular Booster Riser").
 */
export function publicSafetyJob(host: Host & { readonly devices: readonly Pick<Device, "blockId" | "typical">[] }): boolean {
  return host.devices.some((device) => {
    if (cellularKind(host, device) !== "booster") return false;
    const block = host.stencil.blocks.find((item) => item.id === device.blockId);
    return isPublicSafetyTypical(typicalOf(host, device, block));
  });
}

/** The booster's Block word: by its Block's default Typical, else its name; null when it is no cellular Block. */
export function cellularBlockWord(host: Host, block: Block): string | null {
  const typical = typicalOf(host, { blockId: block.id, typical: null }, block);
  const kind = cellularKind(host, { blockId: block.id, typical: undefined } as never);
  if (!kind) {
    const category = block.categoryId ? host.stencil.categories?.find((item) => item.id === block.categoryId) : undefined;
    return CELL.test(`${category?.name ?? ""} ${block.name}`) ? passiveWord(typical) : null;
  }
  // An ERCES head end is no cell signal amplifier (hub job 174): Wilson calls it the Public Safety BDA, a bi-directional amplifier.
  if (kind === "booster" && isPublicSafetyTypical(typical)) return "Public safety bi-directional amplifier";
  return CELLULAR_WORDS[kind];
}

/** Parts that stay out in the building: a cable from the amplifier to one of these leaves the closet. */
const OUT_IN_BUILDING = new Set(["splitter", "serverAntenna"]);

/**
 * The coax a booster's head end brings into its closet (job 169 gap 6): one leg per INSIDE port its Typical
 * runs out (a 4330's IN1 to IN4, a 1300's one INSIDE, or a port cabled to a tap or a splitter out in the
 * building), and one run from each donor antenna on the roof. When the antennas are Typicals of their own, no
 * more legs than there are antennas to feed. Its antennas' own cables are the trunk out in the building: none
 * of them comes into the closet. `donorCode` is the donor runs' own coax (J3 outdoor, KAL-698), else the legs'.
 */
export function boosterRuns(typical: Typical | null | undefined, antennas: number): { legs: number; donors: number; code: string; donorCode: string } {
  const spec = typical?.wiring;
  if (!spec) return { legs: 0, donors: 0, code: "", donorCode: "" };
  const amp = spec.parts.find((part) => part.kind === "amplifier");
  const kindOf = new Map(spec.parts.map((part) => [part.id, part.kind] as const));
  const donors = new Set(spec.parts.filter((part) => part.kind === "donorAntenna").map((part) => part.id));
  const leaves = (plugTo: string | undefined): boolean => !plugTo || OUT_IN_BUILDING.has(kindOf.get(plugTo) ?? "");
  const out = spec.cables.filter((cable) => amp && cable.from === amp.id && cable.code && leaves(cable.plugTo));
  const fromDonor = spec.cables.filter((cable) => cable.from && donors.has(cable.from) && cable.code);
  const code = out[0]?.code ?? fromDonor[0]?.code ?? "";
  // A Typical that holds the whole system (amplifier, taps and domes) feeds its own antennas.
  const ownAntennas = spec.parts.some((part) => part.kind === "serverAntenna");
  const legs = ownAntennas ? out.length : Math.min(out.length, Math.max(0, antennas));
  return { legs, donors: fromDonor.length, code, donorCode: fromDonor[0]?.code ?? code };
}
