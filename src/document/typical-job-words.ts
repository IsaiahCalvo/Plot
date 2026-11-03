import type { Device, Stencil } from "./device.ts";
import { statusOf } from "./device-status.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * Paging Typicals' words as this job prints them (bughunt 28, made by Claude, Isaiah may overrule).
 * EDC's paging default is a Nyquist head end (V17) on a school's existing 70 V wire, so the
 * library's speaker (V11) and amplifier (V18) details speak of existing wire and of V17's cabinet.
 * On a job with neither, a new store with an amplifier on its own, those words are wrong:
 *
 * - The existing-wire words print only when the wire is existing: the job has a V17 head end, or a
 *   paging Device marked Existing, Relocate or Remove. Else V11 reads as new speaker cable.
 * - V18 names V17 and its TL-SG1016PE switch only when the job has a V17. Else its CAT6 goes to
 *   the closet's network switch, as Land all lands it.
 *
 * Only the library's own words change; words he typed print as he typed them.
 */

type Host = { readonly typicals?: readonly Typical[]; readonly devices: readonly Device[]; readonly stencil?: Stencil };

const V11 = "lib-av-v11";
const V17 = "lib-av-v17";
const V18 = "lib-av-v18";

function libraryOf(host: Host, device: Device): string | undefined {
  if (!host.stencil) return undefined;
  return deviceTypical({ typicals: host.typicals ?? [], stencil: host.stencil } as never, device)?.library?.id;
}

/** What the job holds: a V17 head end, and whether any paging wire is existing. */
function facts(host: Host): { head: boolean; existing: boolean } {
  let head = false;
  let existing = false;
  for (const device of host.devices) {
    const library = libraryOf(host, device);
    if (!library?.startsWith("lib-av-")) continue;
    if (library === V17 && statusOf(device) !== "remove" && statusOf(device) !== "future") head = true;
    if (statusOf(device) !== "new" && statusOf(device) !== "future") existing = true;
  }
  return { head, existing: existing || head };
}

const NEW_WIRE_NOTE = "Loop the speaker line in and out on each speaker's terminals.";

function noteWords(note: string, library: string, job: { head: boolean; existing: boolean }): string {
  let out = note;
  if (!job.existing && library === V11) out = out.replace(/^(\d+\.\s*)Head-end swap on existing wire: .*$/, `$1${NEW_WIRE_NOTE}`);
  if (!job.existing && library === V18) out = out.replace("one channel per existing 70 V zone", "one channel per 70 V zone");
  if (!job.head && library === V18) {
    out = out
      .replace(/The Nyquist system controller \(Type V\d+\) finds/, "The Nyquist system controller finds")
      .replace("to the TL-SG1016PE switch in the head end cabinet", "to the network switch in the closet");
  }
  return out;
}

function wiringWords(spec: TypicalSpec, library: string, job: { head: boolean; existing: boolean }): TypicalSpec {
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

/** The Typical with this job's paging words; the same object when nothing changes. */
export function withJobWords(host: Host, typical: Typical): Typical {
  const library = typical.library?.id;
  // With no Stencil the job's Devices cannot be read: the library's words stand.
  if ((library !== V11 && library !== V18) || !host.stencil) return typical;
  const job = facts(host);
  const notes = typical.notes.map((note) => noteWords(note, library, job));
  const wiring = typical.wiring ? wiringWords(typical.wiring, library, job) : undefined;
  if (wiring === typical.wiring && notes.every((note, at) => note === typical.notes[at])) return typical;
  // The same words give the same object, so the drawing's cache (typical-drawing.ts) still holds.
  const key = `${job.head}|${job.existing}|${notes.join("\n")}`;
  const was = seen.get(typical);
  if (was?.key === key) return was.out;
  const out = { ...typical, notes, ...(wiring ? { wiring } : {}) };
  seen.set(typical, { key, out });
  return out;
}
