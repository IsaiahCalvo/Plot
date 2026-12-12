/**
 * Camera models their maker no longer sells, with the model it names in their place. Drinq Linq (blind test 2, job 04
 * gap 5): the run placed CD52-E cameras and nothing said they were an older model, where EDC's calculator (v3.7) sells
 * the CD53-E. Each row is from the maker's own end-of-sale notice:
 * - CD42, CD42-E, CD52, CD52-E: final orders July 31, 2025; Verkada recommends "our next generation CD43 and CD53 domes"
 *   (Verkada help center, "End-of-Sale Announcement for CD42 & CD52").
 * - CH52-E: final orders February 1, 2026; Verkada recommends "our next generation CH53-E multisensors" (Verkada help
 *   center, "End-of-Sale Announcement for CH52-E").
 * - CB52-E (and CB52-TE, left out: Plot has no CB53-TE to name): final orders August 5, 2026; "The following products will replace the above products": CB53-E and
 *   CB53-TE (Verkada help center, end-of-sale notice "CB52", announced May 7, 2026).
 * - CB62-E, CB62-TE: final orders August 5, 2026; replaced by the CB63-E and CB63-TE (Verkada help center, end-of-sale
 *   notice "CB62", announced May 7, 2026). Kuhl Corporation (blind test 4 job 03 gap 2): the run placed a CB62-TE where
 *   EDC's design sells the CB63-TE, and nothing said so.
 * The CD53-E, CH53-E and CY53-E have no end-of-sale notice (Verkada's end-of-sale list, read 2026-11-25), so Plot says
 * nothing of them: the 63 series is Verkada's 4K line beside them, not in their place.
 */
/** `blockless`: a new job has no Block for `next`, so the reply points at `block find`, which names its Typical. */
export type EndOfSale = { readonly model: string; readonly lastOrder: string; readonly next: string; readonly blockless?: true };

const ROWS: readonly EndOfSale[] = [
  { model: "CD42", lastOrder: "July 31, 2025", next: "CD43" },
  { model: "CD42-E", lastOrder: "July 31, 2025", next: "CD43-E" },
  { model: "CD52", lastOrder: "July 31, 2025", next: "CD53" },
  { model: "CD52-E", lastOrder: "July 31, 2025", next: "CD53-E" },
  { model: "CH52-E", lastOrder: "February 1, 2026", next: "CH53-E" },
  { model: "CB52-E", lastOrder: "August 5, 2026", next: "CB53-E" },
  { model: "CB62-E", lastOrder: "August 5, 2026", next: "CB63-E" },
  { model: "CB62-TE", lastOrder: "August 5, 2026", next: "CB63-TE", blockless: true },
];

/** The end-of-sale row for a Block or model name ("CD52-E", "Verkada CD52-E"), or null for a model still sold. */
export function endOfSale(name: string): EndOfSale | null {
  const want = name.trim().toUpperCase().replace(/^VERKADA\s+/, "");
  return ROWS.find((row) => row.model === want) ?? null;
}

/** The words a reply gives for it. */
export function endOfSaleText(row: EndOfSale): string {
  const how = row.blockless ? `block find <job> ${row.next} names its Typical and the Block to make` : `device add --block ${row.next}`;
  return `Verkada stopped selling the ${row.model} (last orders ${row.lastOrder}) and names the ${row.next} in its place. To place the ${row.next}: ${how}.`;
}

/**
 * A PTZ records only where it points. Verkada's own comparison says a PTZ can "fail to capture an event or incident
 * because it is out of the field of view", and that "remotely controlled cameras are prone to error by human operators"
 * (info.verkada.com, "PTZ vs. Fisheye vs. Multi-Sensor Cameras"). Lehmann School (blind test 2, job 03 gap 2): the run
 * put four CP52-E PTZs where the quote had multisensors; EDC sold fixed domes, as nobody steers the cameras there.
 */
export const PTZ_HINT = "A PTZ records only where it points, so it misses what happens outside that view (Verkada, \"PTZ vs. Fisheye vs. Multi-Sensor Cameras\"). Where nobody steers it, fixed domes or a multisensor cover every view all the time.";
