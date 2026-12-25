import { insideRing } from "../document/camera-area.ts";
import { deckLevel, garageSheet, roomKind } from "../document/camera-room-rules.ts";
import type { PlotDocument } from "../document/model.ts";
import { namedAreas } from "../document/sheet-named-areas.ts";
import { flag, type Args } from "./args.ts";
import { findBlockRef, findSheetRef } from "./refs.ts";

/**
 * A multi-sensor whose Block draws it on a pole hangs from the slab when it is dropped over a covered parking deck: the
 * engineer's garage design hangs its WV-S8544LGs from the concrete deck between the beams on a pipe cut to length (MTA
 * Battery Parking Garage, detail C-1, p14; fixes 110, blind test 6 job 01: the deck rule named the WV-S8544L and `device
 * add` gave each one its Block's pole Typical, whose 20 ft climb ran five CAT 6 runs past 295 ft on decks with no pole).
 *
 * The Block's own library Typical, by library id, and the library code of its pendant.
 */
export const DECK_PENDANTS: Readonly<Record<string, { readonly ownId: string; readonly code: string }>> = {
  "block-ip-s8544": { ownId: "lib-camera-ip-r3", code: "R29" },
};

/** A Location that names another mount keeps the Block's Typical: a pole, a wall, a column, a corner. */
const OTHER_MOUNT = /\b(poles?|walls?|columns?|corners?|parapets?)\b/i;

/** The library code of the pendant a new camera of this Block takes at this spot, else null. */
export function deckPendantCode(doc: PlotDocument, blockId: string, sheetId: string, at: { x: number; y: number }, location: string): string | null {
  const twin = DECK_PENDANTS[blockId];
  if (!twin || OTHER_MOUNT.test(location)) return null;
  const block = doc.stencil.blocks.find((one) => one.id === blockId);
  const id = block?.defaultTypicalId;
  const own = id === twin.ownId || doc.typicals.some((t) => t.id === id && t.library?.id === twin.ownId);
  if (!own) return null;
  const sheet = (() => { try { return findSheetRef(doc, sheetId); } catch { return null; } })();
  if (!sheet || !garageSheet(sheet, doc.project?.name ?? "")) return null;
  const spot = { xIn: at.x, yIn: at.y };
  const onDeck = namedAreas(sheet).some((area) => roomKind(area.name, true) === "parking deck" && deckLevel(sheet, area.name) === "covered" && insideRing(spot, area.ring));
  return onDeck ? twin.code : null;
}

/** `device add` rows of such a Block with no --typical, dropped inside a covered deck you outlined, take its pendant. */
export function withDeckPendants(doc: PlotDocument, rows: Args[]): Args[] {
  return rows.map((row) => {
    if (flag(row, "typical") !== undefined || !flag(row, "sheet") || !flag(row, "at") || !flag(row, "block")) return row;
    const block = (() => { try { return findBlockRef(doc, flag(row, "block")!); } catch { return undefined; } })();
    if (!block || !DECK_PENDANTS[block.id]) return row;
    const [x, y] = flag(row, "at")!.split(",").map((part) => Number(part.trim()));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return row;
    const code = deckPendantCode(doc, block.id, flag(row, "sheet")!, { x: x!, y: y! }, flag(row, "location") ?? "");
    if (!code) return row;
    const flags = new Map(row.flags);
    flags.set("typical", [`library:${code}`]);
    return { ...row, flags };
  });
}
