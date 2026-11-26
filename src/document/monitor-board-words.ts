import type { Typical } from "./typicals.ts";
import { panelJob, type PanelHost } from "./panel-layout/index.ts";

/**
 * The door monitor detail (library E1) as it prints where its contacts land on another make's input board. E1 says
 * "Input Monitor Module (Mercury MR16IN)" in its heading, its note and its cable's home, and the Bill of Materials row
 * repeats the heading. On an AMAG job the same contacts land on the M2150-AC8/4 and AC24/4 (panel show, the Termination
 * Schedule), so the page named a board the job never buys (blind test 6 job 04 round 3 bug 1, 550 Madison: Schneider's
 * SEC-G and J pages land the contacts on M2150-AC8/4 and AC24/4 inputs).
 *
 * - The words name the boards the panel layout really lands them on, by their maker: AMAG M2150-AC8/4 or AC24/4,
 *   LenelS2 LNL-1100, i-PRO MC-MR16IN.
 * - AMAG prints no resistor values: its datasheet gives door monitor inputs 2, 3 or 4 state supervision (M2150 US
 *   datasheet Feb 2026 p.8), so the note's Mercury "two 1K, 1%" resistors become the panel maker's own.
 *
 * Only the library's words change; words he typed print as he typed them. On Mercury MR16INs nothing changes.
 */

const INPUT_MAKERS = new Set(["AMAG", "Lenel", "i-PRO"]);
type Where = { readonly maker: string; readonly models: readonly string[] };
const cache = new WeakMap<object, Map<string, Where | null>>();

/** The boards every contact drawn with this Typical lands on, when none is a Mercury MR16IN; null otherwise. */
function inputBoards(host: PanelHost, typical: Typical): Where | null {
  const byTypical = cache.get(host) ?? new Map<string, Where | null>();
  cache.set(host, byTypical);
  if (byTypical.has(typical.id)) return byTypical.get(typical.id)!;
  let out: Where | null = null;
  try {
    const makers = new Set<string>();
    const models = new Set<string>();
    for (const build of panelJob(host).builds) {
      for (const landing of build.landings) {
        if (!landing.input || !landing.board || landing.door.typical?.id !== typical.id) continue;
        makers.add(landing.board.product.maker);
        models.add(landing.board.product.orderAs ?? landing.board.product.model);
      }
    }
    // Only the makers whose input boards stand in for the MR16IN; a Verkada controller's AUX input is E2's own detail.
    const maker = makers.size === 1 ? [...makers][0]! : "";
    if (INPUT_MAKERS.has(maker)) out = { maker, models: [...models].sort() };
  } catch {
    out = null;
  }
  byTypical.set(typical.id, out);
  return out;
}

const MAKER_WORDS: Readonly<Record<string, string>> = { Lenel: "LenelS2" };
const MERCURY_RESISTORS = "supervised with two 1K, 1% end-of-line resistors at the contact";
const printed = new WeakMap<Typical, { key: string; out: Typical }>();

/** The Typical with the boards its contacts land on in place of the MR16IN; the same object when nothing changes. */
export function withMonitorBoardWords(host: unknown, typical: Typical): Typical {
  if (typical.library?.id !== "lib-door-e1" || !typical.wiring) return typical;
  const where = inputBoards(host as PanelHost, typical);
  if (!where) return typical;
  const key = `${where.maker}|${where.models.join(",")}`;
  const was = printed.get(typical);
  if (was?.key === key) return was.out;
  const models = where.models.join(" or ");
  const maker = MAKER_WORDS[where.maker] ?? where.maker;
  const amag = where.maker === "AMAG";
  const reword = (text: string): string => {
    let next = text.replace("(Mercury MR16IN)", `(${maker} ${models})`).replace("(MR16IN)", `(${models})`);
    if (amag) next = next.replace(MERCURY_RESISTORS, "supervised with the end-of-line resistors AMAG names for the input, at the contact");
    return next;
  };
  const wiring = typical.wiring;
  const out: Typical = {
    ...typical,
    subtitle: reword(typical.subtitle),
    notes: typical.notes.map(reword),
    wiring: {
      ...wiring,
      cables: wiring.cables.map((cable) => (cable.home ? { ...cable, home: reword(cable.home) } : cable)),
      ...(wiring.notes ? { notes: { ...wiring.notes, paragraphs: wiring.notes.paragraphs.map(reword) } } : {}),
    },
  };
  printed.set(typical, { key, out });
  return out;
}
