import type { Device, Stencil } from "./device.ts";
import { statusOf } from "./device-status.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import type { Typical } from "./typicals.ts";
import { cableTypeByCode, isExistingCable, type CableType } from "./cable-types.ts";
import { cableCodesOf } from "./systems/host.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import { libraryCodeOf } from "./typical-numbers.ts";
import { RADIO_NOTE } from "./typical-gen/presets/radio-note.ts";
import { HEAD_SWITCH_MODEL, headSwitchOf } from "./systems/paging-head-switch.ts";
import { headSwitchSkipped } from "./systems/paging-owner-gear.ts";

/**
 * Paging Typicals' words as this job prints them (bughunt 28, made by Claude, Isaiah may overrule).
 * EDC's paging default is a Nyquist head end (V17) on a school's existing 70 V wire, so the
 * library's speaker (V11) and amplifier (V18) details speak of existing wire and of V17's cabinet.
 * On a job with neither, a new store with an amplifier on its own, those words are wrong:
 *
 * - The existing-wire words print only when the job says the wire is existing: a paging Device marked Existing,
 *   Relocate, Replace or Remove, or one on a reused cable. Else V11 reads as speaker cable you run. A V17 head end
 *   alone does not say which (Plot places one on a new building too, KAL-1016), so its note 1 covers both.
 * - V18 names V17 and its switch (TL-SG1016PE, or the one its row buys) only when the job has a V17. Else its CAT6 goes to
 *   the closet's network switch, as Land all lands it.
 *
 * Only the library's own words change; words he typed print as he typed them.
 */

type Host = { readonly cableTypes?: readonly CableType[]; readonly typicals?: readonly Typical[]; readonly devices: readonly Device[]; readonly stencil?: Stencil; readonly closets?: readonly { readonly name: string }[] };

const V11 = "lib-av-v11";
const V17 = "lib-av-v17";
const V18 = "lib-av-v18";

function libraryOf(host: Host, device: Device): string | undefined {
  if (!host.stencil) return undefined;
  return deviceTypical({ typicals: host.typicals ?? [], stencil: host.stencil } as never, device)?.library?.id;
}

type Facts = { head: boolean; existing: boolean; switchModel: string; ownersNetwork: boolean };

/** What the job holds: a V17 head end and the switch its row buys, and whether any paging wire is existing. */
function facts(host: Host): Facts {
  let head = false;
  let existing = false;
  let switchModel = HEAD_SWITCH_MODEL;
  let ownersNetwork = false;
  for (const device of host.devices) {
    const library = libraryOf(host, device);
    if (!library?.startsWith("lib-av-")) continue;
    if (library === V17 && statusOf(device) !== "remove" && statusOf(device) !== "future" && !head) {
      head = true;
      switchModel = headSwitchOf(deviceTypical({ typicals: host.typicals ?? [], stencil: host.stencil! } as never, device)).model;
      ownersNetwork = headSwitchSkipped(host as never, device);
    }
    if (statusOf(device) !== "new" && statusOf(device) !== "future" && statusOf(device) !== "owner") existing = true;
    else if (!existing && cableCodesOf(host as never, device).some((code) => isExistingCable(cableTypeByCode(host.cableTypes ?? [], code)))) existing = true;
  }
  return { head, existing, switchModel, ownersNetwork };
}

const NEW_WIRE_NOTE = "Loop the speaker line in and out on each speaker's terminals.";
/** With a head end and no word on the wire: a swap on old wire and a new building both read right. */
const EITHER_WIRE_NOTE = `${NEW_WIRE_NOTE} Where a zone's wire is existing, tone and label its pair, and check its watts before you land it.`;

function noteWords(note: string, library: string, job: Facts): string {
  let out = note;
  if (!job.existing && library === V11) out = out.replace(/^(\d+\.\s*)Head-end swap on existing wire: .*$/, `$1${job.head ? EITHER_WIRE_NOTE : NEW_WIRE_NOTE}`);
  if (!job.existing && library === V18) out = out.replace("one channel per existing 70 V zone", "one channel per 70 V zone");
  if (!job.head && library === V18) {
    out = out
      .replace(/The Nyquist system controller \(Type V\d+\) finds/, "The Nyquist system controller finds")
      .replace(`to the ${HEAD_SWITCH_MODEL} switch in the head end cabinet`, "to the network switch in the closet");
  }
  // A head end whose row buys the sale's own switch (Amity's ADT1531) names that switch (blind test round 4 gap 2).
  // A head end on the owner's network buys no switch: the amplifiers patch to the closet's switch, as Land all lands them
  // (Eastern Regional HS, blind test set 2 job 05).
  if (job.head && library === V18 && job.ownersNetwork) out = out.replace(`to the ${job.switchModel} switch in the head end cabinet`, "to the network switch in the closet");
  if (job.head && library === V18 && job.switchModel !== HEAD_SWITCH_MODEL) out = out.replace(`to the ${HEAD_SWITCH_MODEL} switch in the head end cabinet`, `to the ${job.switchModel} switch in the head end cabinet`);
  return out;
}

function wiringWords(spec: TypicalSpec, library: string, job: Facts): TypicalSpec {
  const paragraphs = spec.notes?.paragraphs.map((note) => noteWords(note, library, job));
  let out = spec.notes && paragraphs?.some((note, at) => note !== spec.notes!.paragraphs[at]) ? { ...spec, notes: { ...spec.notes, paragraphs } } : spec;
  const ctx = spec.context;
  if (!job.existing && library === V11 && ctx.kind === "av") {
    const callout = ctx.cableCallout;
    out = {
      ...out,
      context: {
        ...ctx,
        views: ctx.views.map((view) => ({ ...view, caption: view.caption.replace(/ \(Existing Zone\)$/, "") })),
        ...(callout && callout[1] === "existing, toned and labeled" ? { cableCallout: [callout[0]!, "thru J-hooks or 3/4\" conduit"] } : {}),
      },
    };
  }
  if (!job.head && library === V18) {
    out = { ...out, cables: out.cables.map((cable) => (cable.home && /^To Paging Switch in Head End Cabinet \(Type V\d+\)$/.test(cable.home) ? { ...cable, home: "To Network Switch in Closet" } : cable)) };
  }
  return out;
}

const seen = new WeakMap<Typical, { key: string; out: Typical }>();

/** "(Type V15)" with the space before it: how the library's words name another Typical in passing. */
const TYPE_IN_PARENS = / ?\(((?:[A-Z][a-z]+ )?(?:Type|Typical)) ([A-Z]{1,3}\d{1,3})\)/g;
/** The same test, for words that may name none. "(Paging Type V15)" counts (lens-2.ts, X6 note 3). */
const NAMES_A_TYPE = /\((?:[A-Z][a-z]+ )?Typ|, Type [A-Z]{1,3}\d/;
/** "(Schlage LE ENGAGE, Type M10)": a code last in other words in parentheses (Somers Point, hub job 148 gap 2). */
const TYPE_LAST_IN_PARENS = /, (Type|Typical) ([A-Z]{1,3}\d{1,3})\)/g;
/** Library words written before the rule that a named Typical reads "(Type N13)": the bare code is one too (look pass 11, Englewood O03). */
const OLD_BARE = /NetWay pole switch \((N\d{1,3})\)/g;
const OLD_RADIO_NOTE = "This detail names no radio. Type the maker's radio, its mount and its PoE injector, and its beam and reach on the Device.";


type CodeBook = { readonly codes: ReadonlySet<string>; readonly byLibrary: ReadonlyMap<string, string>; readonly key: string };
const books = new WeakMap<readonly Typical[], CodeBook>();

/** The job's Typical codes, and each library Typical's code on this job by the code the library gave it. */
function codeBook(typicals: readonly Typical[]): CodeBook {
  const known = books.get(typicals);
  if (known) return known;
  const codes = new Set<string>();
  const byLibrary = new Map<string, string>();
  for (const typical of typicals) {
    const code = `${typical.family}${typical.number}`;
    codes.add(code);
    if (typical.library && !byLibrary.has(libraryCodeOf(typical))) byLibrary.set(libraryCodeOf(typical), code);
  }
  const book = { codes, byLibrary, key: [...byLibrary].map(([from, to]) => `${from}>${to}`).join(",") + "|" + [...codes].join(",") };
  books.set(typicals, book);
  return book;
}

/**
 * Library words with each "(Type V17)" naming the Typical as this job numbers it (look pass 11: Saddle
 * River's head end is V2 and its speakers V1, and the wall key said "(Type V17)", the head end's detail
 * "(Type V15)" and "(Type V11)"). The library's number moves to the job's code for that library Typical;
 * a Typical the job does not hold is not named at all, since no page of the set shows it. `trust` keeps
 * a code the job has as it stands: a job Typical's words were renumbered with it (typical-numbers.ts,
 * `withTypeRefs`), so only a code no Typical of the job has is the library's own.
 */
export function jobTypeWords(host: { readonly typicals?: readonly Typical[] }, text: string, trust: "job codes" | "library codes"): string {
  if (!host.typicals) return text;
  if (trust === "job codes") text = text.replace(OLD_BARE, "NetWay pole switch (Type $1)").replace(OLD_RADIO_NOTE, RADIO_NOTE);
  if (!NAMES_A_TYPE.test(text)) return text;
  const book = codeBook(host.typicals);
  return text
    .replace(TYPE_IN_PARENS, (whole: string, word: string, code: string) => {
      if (trust === "job codes" && book.codes.has(code)) return whole;
      const mine = book.byLibrary.get(code);
      return mine ? `${whole.startsWith(" ") ? " " : ""}(${word} ${mine})` : "";
    })
    .replace(TYPE_LAST_IN_PARENS, (whole: string, word: string, code: string) => {
      if (trust === "job codes" && book.codes.has(code)) return whole;
      const mine = book.byLibrary.get(code);
      return mine ? `, ${word} ${mine})` : ")";
    });
}

const typed = new WeakMap<Typical, { key: string; out: Typical }>();

/** A library Typical's own words with the Typicals they name as this job numbers them (`jobTypeWords`). */
function withJobTypes(host: Host, typical: Typical): Typical {
  if (!typical.library || !host.typicals) return typical;
  const { title, subtitle, notes, operation, wiring } = typical;
  const before = JSON.stringify({ title, subtitle, notes, operation, wiring });
  if (!NAMES_A_TYPE.test(before) && !before.includes("pole switch (N") && !before.includes(OLD_RADIO_NOTE)) return typical;
  const key = codeBook(host.typicals).key;
  const was = typed.get(typical);
  if (was?.key === key) return was.out;
  const after = jobTypeWords(host, before, "job codes");
  const out = after === before ? typical : { ...typical, ...(JSON.parse(after) as Pick<Typical, "title" | "subtitle" | "notes" | "operation" | "wiring">) };
  typed.set(typical, { key, out });
  return out;
}

/** The Typical with this job's words: paging's wire words, and the Typicals it names as the job numbers them. The same object when nothing changes. */
export function withJobWords(host: Host, typical: Typical): Typical {
  return withClosetName(host, withSwitchHome(withJobTypes(host, withPagingWords(host, typical))));
}

const IDF_WORDS = /\b(in|in the|to) IDF\b/g;
const closeted = new WeakMap<Typical, { key: string; out: Typical }>();

/**
 * The library's network details say the cable runs "to Patch Panel in IDF" and "thru J-hooks to IDF".
 * On a job whose closets name no IDF (Rahway Roosevelt and Franklin have one MDF each, look pass 18)
 * the page names a room the job does not have. With one closet the words take its name; with several,
 * none an IDF, they say "Telecom Room". A job with no closets yet, or with an IDF, keeps the words.
 * Made by Claude; Isaiah may overrule.
 */
function withClosetName(host: Host, typical: Typical): Typical {
  // A network Typical made from the library (`typical new --from-library J4`) carries the same sentences with no
  // library link: the J4 note still said "in the IDF" on Franklin (hub, 2026-11-12).
  if (!typical.library?.id.startsWith("lib-net-") && typical.kind !== "network") return typical;
  const closets = host.closets ?? [];
  if (closets.length === 0 || closets.some((closet) => /\bIDF\b/i.test(closet.name))) return typical;
  const name = closets.length === 1 ? closets[0]!.name.trim() : "Telecom Room";
  if (!name) return typical;
  const was = closeted.get(typical);
  if (was?.key === name) return was.out;
  const { notes, wiring } = typical;
  const before = JSON.stringify({ notes, wiring });
  const after = before.replace(IDF_WORDS, (_whole, lead: string) => `${lead} ${JSON.stringify(name).slice(1, -1)}`);
  const out = after === before ? typical : { ...typical, ...(JSON.parse(after) as Pick<Typical, "notes" | "wiring">) };
  closeted.set(typical, { key: name, out });
  return out;
}

const SURGE_HOME = /^To Ditek Surge Protector(?: in IT Room)?$/;
const switched = new WeakMap<Typical, Typical>();

/**
 * A camera's home run that says "To Ditek Surge Protector in IT Room" when its own wiring draws no surge
 * protector. The words came with Rock Center's outdoor details, whose cameras landed on a Ditek in the IT
 * room; EDC's jobs buy none, so they named a part no wall layout or Bill of Materials has (Noor-Ul-Iman
 * gap 10 fixed the library's mount Typicals; look pass 11 found the words still on Noor, Saint James and
 * YMCA, in Typicals saved before that and in the wall arm details). A Typical that draws its Ditek keeps it.
 */
function withSwitchHome(typical: Typical): Typical {
  const wiring = typical.wiring;
  if (!wiring?.cables.some((cable) => cable.home && SURGE_HOME.test(cable.home))) return typical;
  if (wiring.parts.some((part) => /ditek|surge/i.test(`${part.productId ?? ""} ${part.label ?? ""}`))) return typical;
  const was = switched.get(typical);
  if (was) return was;
  const out = { ...typical, wiring: { ...wiring, cables: wiring.cables.map((cable) => (cable.home && SURGE_HOME.test(cable.home) ? { ...cable, home: "To PoE Network Switch" } : cable)) } };
  switched.set(typical, out);
  return out;
}

function withPagingWords(host: Host, typical: Typical): Typical {
  const library = typical.library?.id;
  // With no Stencil the job's Devices cannot be read: the library's words stand.
  if ((library !== V11 && library !== V18) || !host.stencil) return typical;
  const job = facts(host);
  const notes = typical.notes.map((note) => noteWords(note, library, job));
  const wiring = typical.wiring ? wiringWords(typical.wiring, library, job) : undefined;
  if (wiring === typical.wiring && notes.every((note, at) => note === typical.notes[at])) return typical;
  // The same words give the same object, so the drawing's cache (typical-drawing.ts) still holds.
  const key = `${job.head}|${job.existing}|${job.switchModel}|${notes.join("\n")}`;
  const was = seen.get(typical);
  if (was?.key === key) return was.out;
  const out = { ...typical, notes, ...(wiring ? { wiring } : {}) };
  seen.set(typical, { key, out });
  return out;
}
