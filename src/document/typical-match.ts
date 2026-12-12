import type { PartKind } from "./typical-gen/types.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import { typicalCode, TYPICAL_KIND_INFO, type Typical, type TypicalKind, type TypicalPart } from "./typicals.ts";

/**
 * Finds the library Typical closest to what he wants, from his picks ("card
 * reader, strike, REX"), words he types, or the words in a file he drops (a
 * cut sheet, an old detail, a Visio page). Plot never draws a Typical from a
 * picture (typicals-decisions.md 3): it reads the makers and model numbers
 * and the device words, scores every library Typical by the parts its wiring
 * really draws, and copies the best one in. Securitron's Door Control Wizard
 * works the same way: answer what the door has, get the wiring that fits.
 */

/** A product the library knows: maker and model as its rows print them. */
export type KnownProduct = { readonly maker: string; readonly model: string; readonly key: string };

/** A model the text names that the library has under a neighbouring number (CD62-E beside CD63-E). */
export type NearProduct = { readonly said: string; readonly maker: string; readonly near: KnownProduct };

export type WantedTypical = {
  readonly kind?: TypicalKind;
  /** Device parts he wants drawn (cardReader, strike, rex...). */
  readonly partKinds?: readonly PartKind[];
  /** Device parts he said it must not have ("no REX"). */
  readonly notKinds?: readonly PartKind[];
  readonly products?: readonly KnownProduct[];
  readonly near?: readonly NearProduct[];
  /** Makers he named ("Verkada"): a Typical of theirs ranks over a plain one. */
  readonly makers?: readonly string[];
  /** Mounting and form words he used that a subtitle may share ("ceiling", "pole", "outdoor"). */
  readonly words?: readonly string[];
  /** Door shape: a pair of leaves, a roll-up, a gate. */
  readonly door?: "single" | "double" | "rollup" | "gate";
};

export type RankedTypical = {
  readonly typical: Typical;
  readonly score: number;
  /** What it has that he asked for, in words: "Verkada AD34", "electric strike". */
  readonly has: readonly string[];
  /** What he asked for that it lacks. */
  readonly lacks: readonly string[];
};

/** Parts that every Typical of a kind carries (boxes, outlets, hinges): they never score. */
const PASSIVE = new Set<PartKind>(["junctionBox", "telecomOutlet", "mountKit", "powerTransfer", "other", "battery"]);

/** Plain words for a part kind, in the results' "has" line. */
export const PART_WORDS: Partial<Record<PartKind, string>> = {
  cardReader: "card reader",
  doorContact: "door contact",
  rex: "REX motion sensor",
  lock: "electrified mortise lock",
  strike: "electric strike",
  maglock: "maglock",
  pushButton: "push button",
  exitDevice: "exit device",
  glassBreak: "glass break",
  intercom: "intercom",
  doorOperator: "door operator",
  camera: "camera",
  speaker: "speaker",
  horn: "horn",
  strobe: "strobe",
  siren: "siren",
  callSwitch: "call switch",
  amplifier: "amplifier",
  accessPoint: "access point",
  surgeProtector: "surge protector",
  powerSupply: "power supply",
  turnstile: "turnstile",
  mediaConverter: "media converter",
};

/**
 * Device words to part kinds. Order matters only for reading: every cue that
 * appears counts. Whole words, so "lock" in "clock" does not count.
 */
const CUES: readonly { readonly re: RegExp; readonly kind: PartKind }[] = [
  { re: /\bcard ?readers?\b|\breaders?\b|\bprox\b|\bosdp\b|\bwiegand\b/, kind: "cardReader" },
  { re: /\bdoor (?:position|status|contacts?)\b|\bdps\b|\bcontacts?\b/, kind: "doorContact" },
  { re: /\brequest[- ]to[- ]exit\b|\brex\b|\bmotion sensors?\b|\bpir\b/, kind: "rex" },
  { re: /\b(?:electric |electrified )?strikes?\b/, kind: "strike" },
  { re: /\bmortise\b|\belectrified (?:mortise )?locks?\b|\belectrified lever\b/, kind: "lock" },
  { re: /\bmag ?locks?\b|\bmagnalocks?\b|\bmagnetic locks?\b|\belectromagnetic\b/, kind: "maglock" },
  { re: /\bpush ?buttons?\b|\bexit buttons?\b|\bemergency release\b/, kind: "pushButton" },
  { re: /\bexit devices?\b|\bpanic (?:bar|hardware|device)s?\b|\bcrash ?bars?\b|\blatch retraction\b/, kind: "exitDevice" },
  { re: /\bintercoms?\b|\bdoor ?(?:bell|station)s?\b/, kind: "intercom" },
  { re: /\b(?:door|gate) operators?\b|\bopeners?\b/, kind: "doorOperator" },
  { re: /\bglass ?breaks?\b/, kind: "glassBreak" },
  { re: /\bcameras?\b|\bdomes?\b|\bbullets?\b|\bfisheye\b|\bptz\b|\bmulti-?sensor\b|\bdual-?sensor\b|\blpr\b|\blicen[cs]e plate\b/, kind: "camera" },
  { re: /\bspeakers?\b/, kind: "speaker" },
  { re: /\bhorns?\b/, kind: "horn" },
  { re: /\bstrobes?\b/, kind: "strobe" },
  { re: /\bsirens?\b/, kind: "siren" },
  { re: /\bcall (?:switch|station)e?s?\b/, kind: "callSwitch" },
  { re: /\bamplifiers?\b|\bamps?\b/, kind: "amplifier" },
  { re: /\baccess points?\b|\bwi-?fi\b|\bwap\b/, kind: "accessPoint" },
  { re: /\bturnstiles?\b/, kind: "turnstile" },
];

/** "No REX", "without a REX", "no lock": part kinds he rules out. */
const NOT_CUE = /\b(?:no|without(?: an?)?)\s+([a-z -]{2,24})/g;

/** Words that set the kind outright when no part word does. */
const KIND_WORDS: readonly { readonly re: RegExp; readonly kind: TypicalKind }[] = [
  { re: /\bdoors?\b|\baccess control\b|\bgates?\b/, kind: "door" },
  { re: /\bcameras?\b|\bvideo surveillance\b|\bcctv\b/, kind: "camera" },
  { re: /\bpaging\b|\bpublic address\b|\b70 ?v\b/, kind: "av" },
  { re: /\bclocks?\b/, kind: "clock" },
  { re: /\blockdown\b|\blens\b/, kind: "lens" },
  { re: /\bintrusion\b|\balarm panel\b|\bburglar\b/, kind: "alarm" },
  { re: /\bdata outlets?\b|\baccess points?\b|\bracks?\b/, kind: "network" },
];

/** Words that tell two Typicals of one kind apart: where it mounts and what form it takes. */
const MOUNT_WORDS = ["ceiling", "wall", "pendant", "pole", "surface", "recessed", "outdoor", "interior", "corner", "soffit", "arm", "bracket", "fisheye", "bullet", "dome", "mini", "ptz", "multisensor", "dual", "fiber", "horn", "baffle", "ip", "wireless", "elevator", "pedestal", "solar", "gateway", "strobe", "clock", "hub", "rack", "grid", "junction", "plate", "turret"];
const WORD_SAME: Record<string, string> = { exterior: "outdoor", indoor: "interior", "multi-sensor": "multisensor", "dual-sensor": "dual", "l-bracket": "bracket", "mini-dome": "mini" };

/** The mounting and form words in a text, each in its one spelling. */
export function mountWords(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().split(/[^a-z-]+/)) {
    const word = WORD_SAME[raw] ?? raw;
    if (MOUNT_WORDS.includes(word)) out.add(word);
    else for (const piece of raw.split("-")) if (MOUNT_WORDS.includes(WORD_SAME[piece] ?? piece)) out.add(WORD_SAME[piece] ?? piece);
  }
  return out;
}

/** A model token as Plot compares it: upper case, letters and digits only ("CD63-E" is CD63E). */
export function modelKey(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** A token is a model when it holds both a letter and a digit and is not a cable, size or jack word. */
const NOT_MODELS = new Set(["CAT5", "CAT5E", "CAT6", "CAT6A", "RS485", "RS232", "RJ45", "RJ11", "12VDC", "24VDC", "12VAC", "24VAC", "70V", "25V", "POE", "802", "3AF", "3AT", "3BT", "UL294", "UL1076", "IP66", "IP67", "IK10", "NEMA4", "NEMA4X", "4K", "1080P", "H264", "H265", "2MP", "4MP", "5MP", "8MP", "12MP"]);

function isModelKey(key: string): boolean {
  return key.length >= 3 && key.length <= 24 && /[A-Z]/.test(key) && /\d/.test(key) && !NOT_MODELS.has(key) && !/^\d+(?:IN|INCH|INCHES|FT|FEET|MM|CM|V|VAC|VDC|A|W|MA|AH|LB|LBS|U|PORT|PORTS|MP)$/.test(key);
}

function rowsOf(typical: Typical): readonly TypicalPart[] {
  return typical.parts;
}

/** Every product the library's Typicals name: their parts rows, and the wiring's makers and models. */
export function knownProducts(typicals: readonly Typical[]): Map<string, KnownProduct & { readonly codes: readonly string[] }> {
  const makers = new Set<string>();
  for (const typical of typicals) for (const row of rowsOf(typical)) if (row.maker.trim()) makers.add(row.maker.trim());
  const out = new Map<string, KnownProduct & { codes: string[] }>();
  const add = (maker: string, model: string, code: string): void => {
    for (const piece of model.split(/[\s,/()]+/)) {
      const key = modelKey(piece);
      if (!isModelKey(key)) continue;
      const have = out.get(key);
      if (have) {
        if (!have.codes.includes(code)) have.codes.push(code);
      } else out.set(key, { maker, model: piece.replace(/[.,;:]+$/, ""), key, codes: [code] });
    }
  };
  for (const typical of typicals) {
    const code = typicalCode(typical);
    for (const row of rowsOf(typical)) if (row.maker.trim() && row.partNumber.trim()) add(row.maker.trim(), row.partNumber, code);
    const wiring = typicalWiring(typical);
    for (const part of wiring?.parts ?? []) {
      const words = part.productId.trim();
      const maker = [...makers].find((name) => words.toLowerCase().startsWith(`${name.toLowerCase()} `));
      if (maker) add(maker, words.slice(maker.length + 1), code);
    }
  }
  return out;
}

/** The text as model tokens: "CD63-E" stays one token, and so does "AD34". */
function tokens(text: string): string[] {
  return text.split(/[\s,;:()[\]{}"'|]+/).map((t) => t.replace(/^[.\-/]+|[.\-/]+$/g, "")).filter(Boolean);
}

/** Splits "CD62E" into its letters, its number and what follows: ["CD", 62, "E"]. */
function modelParts(key: string): { readonly lead: string; readonly num: number; readonly digits: number; readonly tail: string } | null {
  const hit = /^([A-Z]{1,5})(\d{2,5})([A-Z]{0,4})$/.exec(key);
  return hit ? { lead: hit[1]!, num: Number(hit[2]), digits: hit[2]!.length, tail: hit[3]! } : null;
}

/**
 * The products a text names. Exact: a model the library has. Near: a model of
 * a maker the text also names, one family step from one the library has
 * (same letters, same digit count, same suffix), so a CD62-E sheet still
 * lands on the CD63-E Typical with the model changed in its key.
 */
export function readProducts(text: string, typicals: readonly Typical[]): { readonly exact: readonly KnownProduct[]; readonly near: readonly NearProduct[]; readonly makers: readonly string[] } {
  const known = knownProducts(typicals);
  const lower = ` ${text.toLowerCase()} `;
  const makersSaid = new Set([...known.values()].map((p) => p.maker).filter((maker) => new RegExp(`\\b${maker.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(lower)));
  const exact = new Map<string, KnownProduct>();
  const near = new Map<string, NearProduct>();
  const words = tokens(text);
  for (let i = 0; i < words.length; i += 1) {
    // "CD63 -E" or "AD 34" printed with a space: try the token alone, then joined with the next one.
    for (const raw of [words[i]!, `${words[i]}${words[i + 1] ?? ""}`]) {
      const key = modelKey(raw);
      if (!isModelKey(key)) continue;
      const hit = known.get(key);
      if (hit) {
        exact.set(hit.key, hit);
        break;
      }
    }
  }
  for (const raw of words) {
    const key = modelKey(raw);
    if (!isModelKey(key) || exact.has(key) || known.has(key) || near.has(key)) continue;
    const said = modelParts(key);
    if (!said) continue;
    let best: KnownProduct | null = null;
    let gap = Infinity;
    for (const product of known.values()) {
      if (!makersSaid.has(product.maker)) continue;
      const mine = modelParts(product.key);
      if (!mine || mine.lead !== said.lead || mine.digits !== said.digits || mine.tail !== said.tail) continue;
      const d = Math.abs(mine.num - said.num);
      if (d > 0 && d < gap && d <= 20) {
        best = product;
        gap = d;
      }
    }
    if (best && !exact.has(best.key)) near.set(key, { said: raw.replace(/[.,;:]+$/, ""), maker: best.maker, near: best });
  }
  return { exact: [...exact.values()], near: [...near.values()], makers: [...makersSaid] };
}

/** The part kinds, ruled-out kinds, kind and door shape his words name. */
export function readWords(text: string): Pick<WantedTypical, "partKinds" | "notKinds" | "kind" | "door" | "words"> {
  const lower = ` ${text.toLowerCase().replace(/[_]/g, " ")} `;
  const not = new Set<PartKind>();
  for (const hit of lower.matchAll(NOT_CUE)) {
    const phrase = ` ${hit[1]} `;
    for (const cue of CUES) if (cue.re.test(phrase)) not.add(cue.kind);
  }
  // Words he ruled out do not also count as wanted.
  const cleaned = lower.replace(NOT_CUE, " ");
  const kinds = CUES.filter((cue) => cue.re.test(cleaned)).map((cue) => cue.kind).filter((kind) => !not.has(kind));
  // "Lock" alone, with no strike, maglock or exit device word, reads as the electrified mortise lock.
  if (/\blocks?\b/.test(cleaned) && !/\bclocks?\b/.test(cleaned) && !kinds.some((k) => k === "strike" || k === "maglock" || k === "exitDevice" || k === "lock")) kinds.push("lock");
  const door = /\bdouble doors?\b|\bpair of doors\b|\bdouble\b/.test(cleaned) ? "double" : /\broll-?up\b|\boverhead door\b|\bgarage door\b/.test(cleaned) ? "rollup" : /\b(?:vehicle |slide |swing )?gates?\b/.test(cleaned) ? "gate" : undefined;
  const kind = kindOfParts(kinds) ?? KIND_WORDS.find((item) => item.re.test(cleaned))?.kind;
  const words = [...mountWords(cleaned)];
  return { partKinds: [...new Set(kinds)], ...(words.length ? { words } : {}), ...(not.size ? { notKinds: [...not] } : {}), ...(kind ? { kind } : {}), ...(door ? { door } : {}) };
}

/** The Typical kind the device parts point at: a reader or lock is a door, a lens a camera. */
function kindOfParts(kinds: readonly PartKind[]): TypicalKind | undefined {
  const has = (...list: PartKind[]): boolean => list.some((k) => kinds.includes(k));
  if (has("cardReader", "strike", "lock", "maglock", "exitDevice", "pushButton", "doorOperator")) return "door";
  if (has("camera")) return "camera";
  if (has("speaker", "horn", "amplifier", "callSwitch")) return "av";
  if (has("accessPoint")) return "network";
  if (has("intercom")) return "door";
  return undefined;
}

function doorShapeOf(typical: Typical): WantedTypical["door"] {
  const context = typicalWiring(typical)?.context as { kind?: string; widthIn?: number; leaves?: number; opening?: string } | undefined;
  const words = `${typical.subtitle} ${typical.title}`.toLowerCase();
  if (/roll-?up|overhead/.test(words)) return "rollup";
  if (/\bgate\b/.test(words)) return "gate";
  if (/double|pair/.test(words) || context?.leaves === 2) return "double";
  return context?.kind === "door" ? "single" : undefined;
}

/** What a library Typical really draws: the device part kinds of its wiring, and the models of its rows and wiring. */
function factsOf(typical: Typical, known: ReturnType<typeof knownProducts>): { readonly kinds: Set<PartKind>; readonly models: Set<string>; readonly extra: number; readonly words: Set<string>; readonly makers: Set<string> } {
  const kinds = new Set<PartKind>();
  let extra = 0;
  for (const part of typicalWiring(typical)?.parts ?? []) {
    if (PASSIVE.has(part.kind)) continue;
    if (kinds.has(part.kind) && typical.kind === "door") extra += 1;
    kinds.add(part.kind);
  }
  const code = typicalCode(typical);
  const models = new Set<string>();
  for (const product of known.values()) if (product.codes.includes(code)) models.add(product.key);
  const makers = new Set<string>();
  for (const product of known.values()) if (product.codes.includes(code)) makers.add(product.maker.toLowerCase());
  const named = `${typical.subtitle} ${typical.title}`.toLowerCase();
  for (const product of known.values()) if (named.includes(product.maker.toLowerCase())) makers.add(product.maker.toLowerCase());
  return { kinds, models, extra, words: mountWords(`${typical.subtitle} ${typical.title}`), makers };
}

/**
 * Every library Typical scored against what he wants, best first. A model he
 * names counts most (it is the product he is buying), then each device part
 * he asked for; a device part he did not ask for costs a little, and one he
 * ruled out costs a lot, so "reader, strike" picks the Typical with just a
 * reader and a strike over one that also has an intercom. Typicals of
 * another kind than the one he picked are left out.
 */
export function rankTypicals(typicals: readonly Typical[], want: WantedTypical): RankedTypical[] {
  const known = knownProducts(typicals);
  const asked = new Set(want.partKinds ?? []);
  const ruled = new Set(want.notKinds ?? []);
  const products = want.products ?? [];
  const near = want.near ?? [];
  const out: RankedTypical[] = [];
  for (const typical of typicals) {
    if (want.kind && typical.kind !== want.kind) continue;
    const facts = factsOf(typical, known);
    const has: string[] = [];
    const lacks: string[] = [];
    let score = 0;
    for (const product of products) {
      if (facts.models.has(product.key)) {
        score += 6;
        has.push(`${product.maker} ${product.model}`);
      } else lacks.push(`${product.maker} ${product.model}`);
    }
    for (const item of near) {
      if (facts.models.has(item.near.key)) {
        score += 4;
        has.push(`${item.near.maker} ${item.near.model} (for ${item.said})`);
      }
    }
    for (const kind of asked) {
      // An intercom with a built-in reader answers "reader" (Verkada TD53 reads cards), at less weight.
      const answered = facts.kinds.has(kind) || (kind === "cardReader" && facts.kinds.has("intercom"));
      if (answered) {
        score += facts.kinds.has(kind) ? 3 : 1.5;
        has.push(PART_WORDS[kind] ?? kind);
      } else lacks.push(PART_WORDS[kind] ?? kind);
    }
    for (const kind of facts.kinds) {
      // An intercom stands in for the reader he asked for only where no reader is drawn beside it.
      const standsIn = kind === "intercom" && asked.has("cardReader") && !facts.kinds.has("cardReader");
      if (ruled.has(kind)) score -= 6;
      else if (asked.size && !asked.has(kind) && !standsIn) score -= 1;
    }
    // A second contact or reader he did not ask for (a man-trap's interlock contact) costs a little too.
    score -= facts.extra * 0.5;
    for (const maker of want.makers ?? []) {
      if (facts.makers.has(maker.toLowerCase())) {
        score += 2;
        if (!has.some((item) => item.toLowerCase().startsWith(`${maker.toLowerCase()} `))) has.push(maker);
      }
    }
    for (const word of want.words ?? []) {
      if (facts.words.has(word)) {
        score += 1;
        has.push(word);
      }
    }
    if (want.door) {
      const shape = doorShapeOf(typical);
      if (shape === want.door) {
        score += 2;
        has.push(want.door === "double" ? "pair of doors" : want.door === "rollup" ? "roll-up door" : want.door === "gate" ? "gate" : "single door");
      } else if (shape && shape !== "single") score -= 2;
      else if (want.door !== "single") score -= 1;
    } else if (typical.kind === "door" && doorShapeOf(typical) !== "single") score -= 0.5;
    // A Typical drawn from wiring beats a picture or a blank one, all else equal.
    if (typicalWiring(typical)) score += 0.25;
    out.push({ typical, score, has: [...new Set(has)], lacks: [...new Set(lacks)] });
  }
  return out.sort((a, b) => b.score - a.score || a.typical.family.localeCompare(b.typical.family) || a.typical.number - b.typical.number);
}

/** Everything a text says, ready for rankTypicals. */
export function wantFromText(text: string, typicals: readonly Typical[], kind?: TypicalKind): WantedTypical {
  const words = readWords(text);
  const { exact, near, makers } = readProducts(text, typicals);
  // The kind the models belong to, when the words name none (a sheet that only says "CD63-E").
  const fromModels = exact.length && !words.kind ? kindOfModels(exact, typicals) : undefined;
  const chosen = kind ?? words.kind ?? fromModels;
  return { ...words, ...(chosen ? { kind: chosen } : {}), products: exact, near, ...(makers.length ? { makers } : {}) };
}

function kindOfModels(products: readonly KnownProduct[], typicals: readonly Typical[]): TypicalKind | undefined {
  const known = knownProducts(typicals);
  const votes = new Map<TypicalKind, number>();
  for (const product of products) {
    for (const code of known.get(product.key)?.codes ?? []) {
      const typical = typicals.find((item) => typicalCode(item) === code);
      if (typical) votes.set(typical.kind, (votes.get(typical.kind) ?? 0) + 1);
    }
  }
  return [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * The copied Typical with each near model swapped into its key rows and its
 * subtitle (N15's "CD63-E" reads "CD62-E"), so the detail names the product
 * on the sheet he dropped. The drawing stays the family's: the shapes match
 * within a family step, and the panel says so.
 */
export function withNearModels(typical: Typical, near: readonly NearProduct[]): Typical {
  if (!near.length) return typical;
  let subtitle = typical.subtitle;
  let title = typical.title;
  const parts = typical.parts.map((row) => {
    let partNumber = row.partNumber;
    let description = row.description;
    for (const item of near) {
      const re = new RegExp(item.near.model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      if (modelKey(partNumber).startsWith(item.near.key)) partNumber = partNumber.replace(re, item.said);
      description = description.replace(re, item.said);
    }
    return partNumber === row.partNumber && description === row.description ? row : { ...row, partNumber, description };
  });
  for (const item of near) {
    const re = new RegExp(item.near.model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    subtitle = subtitle.replace(re, item.said);
    title = title.replace(re, item.said);
  }
  return { ...typical, subtitle, title, parts };
}

/** A library Typical a file names, with the models in the file it covers. */
export type NamedTypical = { readonly typical: Typical; readonly models: readonly string[]; readonly near: readonly NearProduct[] };

/** Parts that hang on a device (a mount, a box): a model of one never starts a Typical of its own. */
const ACCESSORY = new Set<PartKind>(["junctionBox", "telecomOutlet", "mountKit", "powerTransfer", "battery"]);

/**
 * Every library Typical a whole file names (a Visio page of a job, a spec's
 * device list): the fewest Typicals that hold every device model the file
 * names, each Typical taking as many of the models as it draws (a door's
 * reader and strike land on one door Typical, a mount rides on its camera's).
 * Ties go to the Typical the file's own words rank first. Models of mounts and
 * boxes alone never add a Typical. In the order the file first names them.
 */
export function typicalsNamedIn(text: string, typicals: readonly Typical[], limit = 16): NamedTypical[] {
  const known = knownProducts(typicals);
  const { exact, near } = readProducts(text, typicals);
  type Said = { said: string; key: string; nearOf?: NearProduct };
  const said: Said[] = [...exact.map((p): Said => ({ said: p.model, key: p.key })), ...near.map((n): Said => ({ said: n.said, key: n.near.key, nearOf: n }))];
  const at = (item: Said) => {
    const i = text.toLowerCase().indexOf(item.said.toLowerCase());
    return i < 0 ? Infinity : i;
  };
  said.sort((a, b) => at(a) - at(b));
  const byCode = new Map(typicals.map((t) => [typicalCode(t), t] as const));
  /** Whether the model is a device (not only a mount or box) in this Typical. */
  const deviceIn = (key: string, typical: Typical): boolean => {
    const parts = (typicalWiring(typical)?.parts ?? []).filter((part) => part.productId.split(/[\s,/()]+/).some((piece) => modelKey(piece) === key));
    return !parts.length || parts.some((part) => !ACCESSORY.has(part.kind));
  };
  const leads = said.filter((item) => (known.get(item.key)?.codes ?? []).some((code) => byCode.has(code) && deviceIn(item.key, byCode.get(code)!)));
  const scores = new Map<TypicalKind, Map<string, number>>();
  const scoreOf = (typical: Typical): number => {
    let map = scores.get(typical.kind);
    if (!map) {
      map = new Map(rankTypicals(typicals, wantFromText(text, typicals, typical.kind)).map((row) => [typicalCode(row.typical), row.score] as const));
      scores.set(typical.kind, map);
    }
    return map.get(typicalCode(typical)) ?? 0;
  };
  // A corner detail (N5, R13: the camera on an outside corner) answers only a file that says corner; elsewhere it
  // gives way to the plain one that holds the same models (fixes 33: the new library N5 took a pendant CD62-E from N12).
  const saysCorner = /\bcorner\b/i.test(text);
  const offMount = (typical: Typical): number => (!saysCorner && /\bcorner\b/i.test(`${typical.title} ${typical.subtitle}`) ? 1 : 0);
  const left = new Set(leads.map((item) => item.key));
  const out: NamedTypical[] = [];
  while (left.size && out.length < limit) {
    // The first model still uncovered picks among the Typicals that hold it, so the list keeps the file's order.
    const first = leads.find((item) => left.has(item.key))!;
    let best: { typical: Typical; cover: Said[]; score: number; off: number } | null = null;
    for (const code of known.get(first.key)?.codes ?? []) {
      const typical = byCode.get(code);
      if (!typical || !deviceIn(first.key, typical)) continue;
      const cover = said.filter((item) => (known.get(item.key)?.codes ?? []).includes(code));
      const fresh = cover.filter((item) => left.has(item.key)).length;
      const score = scoreOf(typical);
      const off = offMount(typical);
      const was = best ? best.cover.filter((item) => left.has(item.key)).length : -1;
      if (!best || off < best.off || (off === best.off && (fresh > was || (fresh === was && score > best.score)))) best = { typical, cover, score, off };
    }
    if (!best) {
      left.delete(first.key);
      continue;
    }
    for (const item of best.cover) left.delete(item.key);
    if (out.some((row) => row.typical === best!.typical)) continue;
    out.push({ typical: best.typical, models: best.cover.map((item) => item.said), near: best.cover.flatMap((item) => (item.nearOf ? [item.nearOf] : [])) });
  }
  return out;
}

/** "Door", "Camera": the kind as the window's chips name it. */
export function kindLabel(kind: TypicalKind): string {
  return TYPICAL_KIND_INFO[kind].label;
}
