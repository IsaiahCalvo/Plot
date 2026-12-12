/**
 * How far wireless gear reaches, one vendor-neutral row per product, like the
 * camera lenses (typical-gen/camera-lens.ts). Keyed "Maker PartNumber" the way
 * a Typical's key row names it. Each row says where its number came from
 * (docs/ui/build-v4/TOOLS-2.md has the table).
 *
 * Isaiah: "I use it for wireless locks to see the range I have of the
 * gateways in the ceiling to see if they connect. Same thing for
 * point-to-point. Point-to-point usually has an arc or degree of what it can
 * reach."
 */

/** A motion sensor's pattern is drawn the same way, as a wedge (Byram Lakes, hub job 158 gap 1). */
export type RadioRole = "gateway" | "radio" | "motion";

export type RadioReach = {
  readonly role: RadioRole;
  /** A gateway reaches all round; a radio sends a narrow beam. */
  readonly kind: "circle" | "beam";
  /** Reach in a real building (gateway: through normal walls), feet. */
  readonly reachFt: number;
  /** Beam width, degrees (3 dB, side to side). Beams only. */
  readonly angleDeg?: number;
  /** Where the number came from, for the panel's hint. */
  readonly source: string;
};

const FT_PER_M = 3.28084;

export const RADIO_REACH: { readonly [product: string]: RadioReach } = {
  // Schlage PIM400-485 and PIM400-TD2 data sheets 104447, 104441: 200 ft with
  // obstructions (normal building construction), 1000 ft clear line of sight.
  "Schlage PIM400-485": { role: "gateway", kind: "circle", reachFt: 200, source: "Schlage data sheet 104447: 200 ft through normal walls" },
  "Schlage PIM400-TD2": { role: "gateway", kind: "circle", reachFt: 200, source: "Schlage data sheet 104441: 200 ft through normal walls" },
  // ENGAGE GWE Gateway data sheet 110842: 30 ft with obstructions, 100 ft line of sight.
  "Schlage GWE": { role: "gateway", kind: "circle", reachFt: 30, source: "Schlage ENGAGE GWE data sheet 110842: 30 ft through normal walls" },
  "Allegion GWE": { role: "gateway", kind: "circle", reachFt: 30, source: "Schlage ENGAGE GWE data sheet 110842: 30 ft through normal walls" },
  // Verkada's own hubs are the same Schlage radios sold under its name (Norwood, hub job 113): the ACCX-HUB-PIM a
  // PIM400-485, the ACCX-HUB-GWE a GWE. M18's own note 4 says 200 ft; `device range` gave Plot's 30 ft starting figure
  // (blind test set 4 job 01, gap 6).
  "Verkada ACCX-HUB-PIM": { role: "gateway", kind: "circle", reachFt: 200, source: "Schlage data sheet 104447 (the ACCX-HUB-PIM is a PIM400-485): 200 ft through normal walls" },
  "Verkada ACCX-HUB-GWE": { role: "gateway", kind: "circle", reachFt: 30, source: "Schlage ENGAGE GWE data sheet 110842 (the ACCX-HUB-GWE is a GWE): 30 ft through normal walls" },
  // Verkada WH32 in hub mode for AL54 locks (AL54 End-to-End Setup Guide: up to 150 ft in a typical building; Plumsted, hub job 75).
  "Verkada WH32": { role: "gateway", kind: "circle", reachFt: 150, source: "Verkada AL54 End-to-End Setup Guide: 150 ft in a typical building" },
  // Aperio AH30 communication hub: "max. 25 m" to the locks.
  "Assa Abloy AH30": { role: "gateway", kind: "circle", reachFt: Math.round(25 * FT_PER_M), source: "Assa Abloy Aperio AH30 data sheet: 25 m" },
  // airFiber 60 LR tech specs (techspecs.ui.com): 1.6° at 3 dB, 12+ km.
  "Ubiquiti AF60-LR": { role: "radio", kind: "beam", reachFt: Math.round(12_000 * FT_PER_M), angleDeg: 1.6, source: "Ubiquiti tech specs: 1.6° beam, 12 km" },
  // NanoStation AC data sheet (NS-5AC): 16 dBi, 45° beam (H and V), 15+ km. Perth Amboy Marina, hub job 79: a 1,381 ft
  // link read as past Plot's 1,000 ft starting figure. Loco5AC: 13 dBi, 45°, 10+ km.
  "Ubiquiti NS-5AC": { role: "radio", kind: "beam", reachFt: Math.round(15_000 * FT_PER_M), angleDeg: 45, source: "Ubiquiti NanoStation AC data sheet: 45° beam, 15+ km" },
  // EDC's layout draws each BR11's wedge to show the corridors are covered (Byram Lakes, hub job 158 gap 1). The top-view
  // pattern on p. 1 fans 45° each side of its aim, out to the 15 m range.
  "Verkada BR11": { role: "motion", kind: "beam", reachFt: Math.round(15 * FT_PER_M), angleDeg: 90, source: "Verkada BR11 instructions p. 1: 15 m range, a 90° fan" },
  "Ubiquiti Loco5AC": { role: "radio", kind: "beam", reachFt: Math.round(10_000 * FT_PER_M), angleDeg: 45, source: "Ubiquiti NanoStation 5AC Loco data sheet: 45° beam, 10+ km" },
};

/**
 * Starting figures when a Typical names the kind of gear but no product Plot
 * knows. Not a maker's number: the panel says so and asks for the real one.
 * The gateway figure is the low end of the makers' through-wall numbers
 * (ENGAGE 30 ft), so a lock is flagged too soon rather than too late.
 */
export const GENERIC_REACH: { readonly [role in "gateway" | "radio"]: RadioReach } = {
  gateway: { role: "gateway", kind: "circle", reachFt: 30, source: "Plot's starting figure. Type the maker's reach." },
  radio: { role: "radio", kind: "beam", reachFt: 1000, angleDeg: 10, source: "Plot's starting figure. Type the maker's beam and reach." },
};

export function reachForProduct(product: string | null | undefined): RadioReach | null {
  if (!product) return null;
  const name = product.trim();
  // A region suffix on the order code (NS-5AC-US) is the same radio.
  return RADIO_REACH[name] ?? RADIO_REACH[name.replace(/-(US|EU|CA)$/i, "")] ?? null;
}

const GATEWAY_WORDS = /\b(gateway|panel interface module|PIM|communication hub|hub)\b/i;
const RADIO_WORDS = /\b(point[- ]to[- ]point|PTP|bridge radio|wireless bridge|radio link|radio)\b/i;
// "Wireless Lock Gateway" (M4) names the gateway, not a lock. "Wireless Mortise Lock on its ENGAGE
// Gateway" (Avon C1) is a lock: a word or two may sit between "wireless" and "lock", and a lock "on its
// gateway" is still the lock (Nov 9 audit: every C1 drew a reach circle).
const LOCK_WORDS = /\bwireless\s+(?:[\w-]+\s+){0,2}lock(?!s?\s+(?:gateway|hub|communication hub)\b)|\block\b.*\bon\s+(?:its|an?|the)\s+(?:[\w-]+\s+)*(?:gateway|PIM|hub)\b/i;

/** What a key row is to coverage: a gateway, a radio, a wireless lock, or nothing. */
export function partRole(description: string): RadioRole | "lock" | null {
  if (LOCK_WORDS.test(description)) return "lock";
  // A cellular gateway (Verkada GC31-E, Q10) talks LTE to the cloud: no Device pairs with it by radio, so no reach.
  // Purvis's Dorm Remote Gateway (V48) is wired: each dorm remote lands on one of its ports, so it has no radio reach (KAL-612 fix 178).
  if (/\bdorm remote gateway\b/i.test(description)) return null;
  if (GATEWAY_WORDS.test(description)) return /\b(?:cellular|LTE)\b/i.test(description) ? null : "gateway";
  if (RADIO_WORDS.test(description)) return "radio";
  return null;
}
