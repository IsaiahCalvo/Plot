import type { Device, Stencil } from "./device.ts";
import { isWork } from "./device-status.ts";
import { zoneFeeds } from "./systems/paging-zones.ts";
import { isAnalogOwnersHead } from "./systems/paging-analog.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import type { Typical } from "./typicals.ts";
import { cableTypeByCode, isExistingCable, type CableType } from "./cable-types.ts";
import { cableCodesOf } from "./systems/host.ts";

/**
 * A speaker or volume control detail whose every Device hangs on the owner's analog head end (isAnalogOwnersHead).
 * Fox Lane HS (blind test 8 job 01) keeps its Bogen Multicom 2000 and runs each room's new speaker line to the 66 blocks
 * by its rack (spec 27 51 16.10 3.02 G; E5.01 to E5.03). V11's detail drew "Nyquist Amplifier, 2 x 120 W at 70 V
 * (NQ-A4060-G2, Bridged)" in a wall cabinet, "One bridged channel per 70 V zone" and "Nyquist pages the zone": none of it
 * is on the job. As a tie-in detail does (paging-speaker-detail.ts), the line comes down from its home words with no
 * amplifier or cabinet drawn, and the words say the existing head end feeds it. Only the printed detail changes.
 * Made by Claude 2026-12-02; Isaiah may overrule.
 */

type Host = { readonly devices: readonly Device[]; readonly typicals?: readonly Typical[]; readonly stencil?: Stencil; readonly cableTypes?: readonly CableType[] };

export const ANALOG_HOME = "To Existing Head End";
export const ANALOG_OPERATION = "The owner's existing head end pages the zone on its own line. The speakers hang in parallel on the line; no end-of-line device.";
const LINE_NOTE = "The existing head end feeds each zone on its own line. Field verify that it has the watts for the zone's taps.";
const NEW_WIRE_NOTE = "Loop the speaker line in and out on each speaker's terminals.";

/** V11's Nyquist and head-end-swap notes, as they read on an analog head end kept. */
function analogNote(note: string): string {
  return note
    .replace(/^(\d+\.\s*)Head-end swap on existing wire: .*$/, `$1${NEW_WIRE_NOTE}`)
    .replace(/^(\d+\.\s*)One bridged channel per (?:70|25) V zone\..*$/, `$1${LINE_NOTE}`);
}

const memo = new WeakMap<Typical, { key: boolean; out: Typical }>();

export function withAnalogHeadEnd(host: Host, typical: Typical): Typical {
  if (typical.kind !== "av" || !host.typicals || !host.stencil) return typical;
  const devices = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  if (devices.length === 0) return typical;
  const feeds = zoneFeeds(host as never);
  if (!devices.every((device) => { const head = feeds.get(device.id); return !!head && isAnalogOwnersHead(host as never, head); })) return typical;
  const wiring = typicalWiring(typical);
  if (!wiring) return typical;
  // New speakers on new cable to the kept head end (Fox Lane's West Penn 25357B): V11's "existing, toned and labeled"
  // and "(Existing Zone)" are a head-end swap's words. A Device on a reused Cable Type keeps them.
  const types = host.cableTypes ?? [];
  const newWire = devices.every((device) => cableCodesOf(host as never, device).every((code) => !isExistingCable(cableTypeByCode(types, code))));
  const was = memo.get(typical);
  if (was?.key === newWire) return was.out;
  const drawn = analogWiring(wiring, newWire);
  const notes = typical.notes.map(analogNote);
  if (drawn === wiring && notes.every((note, at) => note === typical.notes[at])) return typical;
  const out: Typical = { ...typical, notes, ...(drawn !== wiring ? { wiring: drawn } : {}) };
  memo.set(typical, { key: newWire, out });
  return out;
}

/** The voltage the drawn speakers are tapped at ("Tap: 1 W @ 25 V"), for the line's home words. */
function lineVolts(spec: TypicalSpec): string | null {
  const volts = new Set(spec.parts.flatMap((part) => { const m = /@\s*(70|25)\s*V/i.exec(part.tapText ?? ""); return m ? [m[1]!] : []; }));
  return volts.size === 1 ? [...volts][0]! : null;
}

/** The wiring with no amplifier or wall cabinet, the line home to the existing head end, and its words. */
function analogWiring(spec: TypicalSpec, newWire: boolean): TypicalSpec {
  const lines = spec.avLines ?? [];
  const gone = new Set(spec.parts.filter((part) => part.kind === "amplifier" || (part.role === "enclosure" && part.slot === "backboard")).map((part) => part.id));
  const fromAmp = (part: string | undefined): boolean => !!part && gone.has(part);
  const fed = new Set(lines.filter((line) => fromAmp(line.from?.part)).map((line) => line.cable));
  const volts = lineVolts(spec);
  const home = `${ANALOG_HOME}, ${volts ? `${volts} V ` : ""}Zone Output`;
  const cables = spec.cables.map((cable) => {
    if (fed.has(cable.id)) return { ...cable, home, conductors: cable.conductors.map((c) => ({ ...c, to: c.to.filter((r) => !gone.has(r.part)) })) };
    return cable.home && /^To Amplifier\b/.test(cable.home) ? { ...cable, home: cable.home.replace(/^To Amplifier\b/, ANALOG_HOME) } : cable;
  });
  const operation = spec.operation && spec.operation.paragraphs.some((text) => /nyquist|amplifier/i.test(text)) ? { ...spec.operation, paragraphs: [ANALOG_OPERATION] } : spec.operation;
  const paragraphs = spec.notes?.paragraphs.map(analogNote);
  const notes = spec.notes && paragraphs?.some((note, at) => note !== spec.notes!.paragraphs[at]) ? { ...spec.notes, paragraphs } : spec.notes;
  const ctx = spec.context;
  const callout = ctx.kind === "av" ? ctx.cableCallout : undefined;
  const context = newWire && ctx.kind === "av"
    ? { ...ctx, views: ctx.views.map((view) => ({ ...view, caption: view.caption.replace(/ \(Existing Zone\)$/, "") })), ...(callout && callout[1] === "existing, toned and labeled" ? { cableCallout: [callout[0]!, "thru J-hooks or 3/4\" conduit"] } : {}) }
    : ctx;
  const reworded = JSON.stringify(context) !== JSON.stringify(ctx);
  const same = !reworded && gone.size === 0 && cables.every((cable, at) => cable === spec.cables[at]) && operation === spec.operation && notes === spec.notes;
  if (same) return spec;
  return {
    ...spec,
    ...(reworded ? { context: context as TypicalSpec["context"] } : {}),
    parts: spec.parts.filter((part) => !gone.has(part.id)),
    ...(spec.deviceOrder ? { deviceOrder: spec.deviceOrder.filter((id) => !gone.has(id)) } : {}),
    ...(spec.avLines ? { avLines: lines.map((line) => (fromAmp(line.from?.part) ? { cable: line.cable, drops: line.drops, ...(line.end ? { end: line.end } : {}) } : line)) } : {}),
    cables,
    ...(operation ? { operation } : {}),
    ...(notes ? { notes } : {}),
  };
}
