import type { Typical } from "./typicals.ts";
import { typicalCode } from "./typicals.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import { SYSTEM_PRODUCTS } from "./systems/products.ts";
import { CAMERAS } from "./typical-gen/camera-catalog.ts";
import { catalogProduct } from "./typical-gen/presets/camera-swap.ts";
import { builtinTypicalsLibrary } from "./typicals-builtin.ts";

/**
 * A parts row patched by hand (`typical edit --patch`) can name another
 * product than the wiring drawing draws: St Leos's B1 rows said Schlage
 * M420P and SCAN II while its drawing still drew the Securitron M62 and
 * Bosch DS160, with their terminals (gap 5b). The key list follows the row,
 * so only the drawing is wrong; Issue says so, and "Use a library part"
 * (plot typical swap-part) swaps the drawn part.
 */

export type DrawnPartClash = {
  readonly typical: string;
  readonly key: number;
  /** "Schlage M420P": the row. */
  readonly row: string;
  /** "Securitron M62": what the wiring draws. */
  readonly drawn: string;
};

const squash = (words: string) => words.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** The drawn part's model ("DS160", "CB53-E", "PIM400-485") squashed, or "" for a part named in plain words. */
function modelOf(drawn: string): string {
  if (/placeholder|,/i.test(drawn)) return "";
  const token = drawn.split(/\s+/).find((word) => /[A-Za-z]/.test(word) && /\d/.test(word));
  return token ? squash(token) : "";
}

const KNOWN_CAMERAS = new Set(Object.values(CAMERAS).map((camera) => squash(camera.model)));

/** One product: one code holds the other (an ordering code with options), or they share a 4-character stem with a digit (CD63-E, CD63-512E-HW). */
function sameProduct(row: string, model: string): boolean {
  // Two cameras Plot knows apart are two products, stem or not: a CB63-TE row over a drawn CB63-E (Denville gap 3).
  if (row !== model && KNOWN_CAMERAS.has(row) && KNOWN_CAMERAS.has(model)) return false;
  if (row.includes(model) || model.includes(row)) return true;
  let at = 0;
  while (at < row.length && row[at] === model[at]) at++;
  return at >= 4 && /\d/.test(row.slice(0, at));
}

/**
 * EDC sells some LENS parts under its own number: LENSLD1 is the STI SS2400LD-EN stopper station
 * (lens-products.ts). A row with EDC's number over the maker's drawn part is one product (CPC High Point,
 * Nov 9 audit: "X2 lists LENSLD1 but draws SS2400LD-EN").
 */
/** EDC's number, or its color twin: LENSRECT37R is the red LENSRECT37B (Elmwood Park, hub job 132 gap 6). */
export function sameEdcPart(edc: string, row: string): boolean {
  if (edc === row) return true;
  const stem = /^(lensrect\d+)[brawg]$/i.exec(edc)?.[1];
  return !!stem && new RegExp(`^${stem}[brawg]$`, "i").test(row);
}

function edcPartFor(row: string, model: string): boolean {
  for (const product of SYSTEM_PRODUCTS.values()) {
    if (product.edcPart && sameEdcPart(squash(product.edcPart), row) && squash(product.model) === model) return true;
  }
  return false;
}

/**
 * EDC's own order code for a maker bundle (the LENS Paging Calculator's LENSPAGHEAD2 over the drawn Bogen
 * PCMSYS3, Kuhl, hub job 114 gap 4): the row names what EDC orders, the drawing what is inside it, so the
 * two never disagree.
 */
function edcOrderCode(row: { readonly maker: string }, number: string): boolean {
  return /^LENS[A-Z0-9]+(-[A-Z0-9]+)?$/.test(number) || /^(eastern datacomm|edc)$/i.test(row.maker.trim());
}

/**
 * The drawn name is the row's maker and model with nothing else: "2N IP Verso" over a row of maker "2N", part "IP
 * Verso" (Schneider's own words on Galaxy SEC-K02-P2). A maker whose name holds a digit ("2N", "3M") read as the model,
 * so library A49 failed its own check (blind test set 6, job 03 bug 1).
 */
function namesRow(drawn: string, maker: string, number: string): boolean {
  const whole = squash(drawn);
  const model = squash(number);
  if (whole === squash(`${maker} ${number}`)) return true;
  // A drawn name that drops the maker, or one that writes it out ("2N Telekomunikace IP Verso"), still ends in the model.
  return /[A-Z]/.test(model) && model.length >= 6 && whole.endsWith(model) && !!maker.trim() && whole.startsWith(squash(maker));
}

export function drawnPartClashes(host: { readonly typicals: readonly Typical[]; readonly devices: readonly { readonly typical?: unknown }[] }): DrawnPartClash[] {
  const used = new Set(host.devices.flatMap((device) => {
    const ref = device.typical as { kind?: string; typicalId?: string } | undefined;
    return ref?.kind === "ref" && ref.typicalId ? [ref.typicalId] : [];
  }));
  const out: DrawnPartClash[] = [];
  for (const typical of host.typicals) {
    if (!used.has(typical.id)) continue;
    const wiring = typicalWiring(typical);
    if (!wiring) continue;
    const keys = keyNumbers(wiring);
    for (const part of wiring.parts) {
      const key = keys.get(part.id);
      const row = key === undefined ? undefined : typical.parts.find((item) => item.key === key);
      const number = row?.partNumber.trim() ?? "";
      const drawn = (part.productId ?? "").replace(/\s*\(by others\)\s*$/i, "").trim();
      // A row with no model, or a drawn part with no product named, has nothing to disagree about.
      if (!row || !number || !drawn) continue;
      // A stand-in or plain-words part ("Recessed door contact, closed loop (placeholder)", "Pneumatic
      // time-delay push button, form Z") draws no one maker's product; nor does a row with no model.
      const model = modelOf(drawn);
      // An owner-furnished row ("Owner furnished", OneKey Omega, hub job 85) or a TBD names no product to match.
      if (!model || /included|in the lock|built.?in|by others|existing|owner|furnished|\bOFE\b|\bOFCI\b|^TBD$/i.test(number)) continue;
      if (sameProduct(squash(number), model) || edcPartFor(squash(number), model) || edcOrderCode(row, number.toUpperCase())) continue;
      if (namesRow(drawn, row.maker, number)) continue;
      out.push({ typical: typicalCode(typical), key: key!, row: [row.maker.trim(), number].filter(Boolean).join(" "), drawn });
    }
  }
  return out;
}

/**
 * The library Typical made for the row's product, when its lead part is that product: a BP32 typed over I1's BP52
 * is library I12, wired as the BP32 is (Loki 3PL, hub job 60 gap 1: swapping the part alone kept the BP52's battery
 * and cellular wiring).
 */
function libraryTypicalFor(row: string): string {
  const number = squash(row.split(/\s+/).pop() ?? "");
  if (!number) return "";
  const hit = builtinTypicalsLibrary().typicals.find((typical) => {
    const lead = typical.parts.find((part) => part.key === 1) ?? typical.parts[0];
    const model = squash(lead?.partNumber ?? "");
    return !!model && (model === number || model.startsWith(`${number}HW`));
  });
  return hit ? typicalCode(hit) : "";
}

export function drawnPartText(clash: DrawnPartClash): string {
  // A camera or mount Plot knows draws straight from the catalog: name it, so the fix is one command (Wildwood, Lake Drive, Mountain Lakes).
  const known = catalogProduct(clash.row) ?? catalogProduct(clash.row.split(/\s+/).pop() ?? "");
  const library = known ? "" : libraryTypicalFor(clash.row);
  if (library && library !== clash.typical) return `Typical ${clash.typical} key ${clash.key} lists ${clash.row}, but its wiring drawing still draws ${clash.drawn}. Library Typical ${library} is drawn and wired for ${clash.row}: put its Blocks on it (plot device set <job> <device> --typical ${library}, which copies it in), or fix the row.`;
  const part = known ? known.model : "<library part>";
  return `Typical ${clash.typical} key ${clash.key} lists ${clash.row}, but its wiring drawing still draws ${clash.drawn}. Swap the drawn part (Use a library part, or plot typical swap-part <job> ${clash.typical} ${clash.key} --part ${part}; for a part the library lacks, --as "${clash.row}" keeps the drawing under its name), or fix the row.`;
}
