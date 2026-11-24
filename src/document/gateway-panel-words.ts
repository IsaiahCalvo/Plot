import type { CableSpec } from "./typical-gen/types.ts";
import type { Typical } from "./typicals.ts";
import { panelJob, type PanelHost } from "./panel-layout/index.ts";
import { gatewayProductOf } from "./panel-layout/wireless.ts";

/**
 * The PIM gateway detail (library M4) as it prints on a Mercury panel (blind test 3 job 02, gap 10: East Rockaway's
 * M4 on an LP1502 still said "Verkada Controller Terminations (AC12 Reader 1 or AC42 Door 1 ...)" and "Up to 4 PIMs
 * share one panel's RS-485 bus", so the agent typed the notes again by hand). When every gateway drawn with the
 * Typical lands on a Mercury reader port, note 1 names the panel's reader port words and note 5 the Mercury bus:
 *
 * - Mercury LP1502 data sheet: reader port terminals VO, GND, TR+/D1, TR−/D0; up to 8 PIMs on one RS-485 port.
 * - The cable's own home terminals take the same words (wireless.ts `gatewayOnFamily`, as the panel layout lands it).
 *
 * Only the library's words change; a note he typed prints as he typed it.
 */

const NOTE_WORDS: Readonly<Record<string, string>> = { A: "TR−", B: "TR+", "+": "VO", "-": "GND" };
const PORT_WORDS: Readonly<Record<string, string>> = { A: "D0/DAT/TR-", B: "D1/CLK/TR+", "+": "VO", "-": "GND" };
const VERKADA_TERMINATIONS = /^(\d+\.\s*)Verkada Controller Terminations \(AC12 Reader 1 or AC42 Door 1[^)]*\): .*$/;
const VERKADA_BUS = "Up to 4 PIMs share one panel's RS-485 bus, each with its own power.";
const MERCURY_BUS = "Up to 8 PIMs share one reader port's RS-485 bus (Mercury LP1502 data sheet).";

type Where = { readonly models: readonly string[]; readonly ports: readonly number[] };
const cache = new WeakMap<object, Map<string, Where | null>>();

/** The Mercury panels and reader ports every gateway drawn with this Typical lands on; null when any lands elsewhere. */
function mercuryPorts(host: PanelHost, typical: Typical): Where | null {
  // Keyed on the job itself: a port picked by hand changes the job, not its Devices.
  const byTypical = cache.get(host) ?? new Map<string, Where | null>();
  cache.set(host, byTypical);
  if (byTypical.has(typical.id)) return byTypical.get(typical.id)!;
  let out: Where | null = null;
  try {
    const models = new Set<string>();
    const ports = new Set<number>();
    let other = false;
    for (const build of panelJob(host).builds) {
      for (const landing of build.landings) {
        if (landing.pimBus === undefined || landing.door.typical?.id !== typical.id) continue;
        if (build.family !== "mercury" && build.family !== "ipro") other = true;
        models.add(build.panel.model?.trim() || "Mercury");
        ports.add(landing.port);
      }
    }
    if (!other && models.size > 0) out = { models: [...models].sort(), ports: [...ports].sort((a, b) => a - b) };
  } catch {
    out = null;
  }
  byTypical.set(typical.id, out);
  return out;
}

function terminationsNote(lead: string, cables: readonly CableSpec[], where: Where): string {
  const runs = cables.filter((c) => c.homeTerminals).map((c) => `${c.code} ${c.conductors.filter((k) => !k.spare && c.homeTerminals![k.color]).map((k) => `${k.color} ${NOTE_WORDS[c.homeTerminals![k.color]!] ?? c.homeTerminals![k.color]}`).join(", ")}`);
  const ports = where.ports.map((port) => `Reader ${port}`).join(" or ");
  return `${lead}${where.models.join(" and ")} Controller Terminations (${ports} RS-485 port): ${runs.join(". ")}.`;
}

const printed = new WeakMap<Typical, { key: string; out: Typical }>();

/** The Typical with the Mercury words when its gateways land on a Mercury panel; the same object when nothing changes. */
export function withGatewayPanelWords(host: unknown, typical: Typical): Typical {
  const wiring = typical.wiring;
  if (!wiring || gatewayProductOf(wiring)?.model !== "PIM400-485") return typical;
  if (!typical.notes.some((note) => VERKADA_TERMINATIONS.test(note) || note.includes(VERKADA_BUS))) return typical;
  const where = mercuryPorts(host as PanelHost, typical);
  if (!where) return typical;
  const key = `${where.models.join(",")}|${where.ports.join(",")}`;
  const was = printed.get(typical);
  if (was?.key === key) return was.out;
  const reword = (note: string): string => {
    const head = VERKADA_TERMINATIONS.exec(note);
    return head ? terminationsNote(head[1]!, wiring.cables, where) : note.replace(VERKADA_BUS, MERCURY_BUS);
  };
  const cables = wiring.cables.map((c): CableSpec => (c.homeTerminals ? { ...c, homeTerminals: Object.fromEntries(Object.entries(c.homeTerminals).map(([color, at]) => [color, PORT_WORDS[at] ?? at])) } : c));
  const paragraphs = wiring.notes?.paragraphs.map(reword);
  const out: Typical = {
    ...typical,
    notes: typical.notes.map(reword),
    wiring: { ...wiring, cables, ...(wiring.notes && paragraphs ? { notes: { ...wiring.notes, paragraphs } } : {}) },
  };
  printed.set(typical, { key, out });
  return out;
}
