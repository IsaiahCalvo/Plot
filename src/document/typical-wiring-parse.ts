import { parseRatings } from "./part-ratings-edit.ts";
import { JACK_KINDS, TERMINAL_KINDS, TERMINAL_ROLES, type CableSpec, type Conductor, type PartSpec, type TermRef, type Terminal, type TypicalSpec } from "./typical-gen/types.ts";

/**
 * Reading a Typical's wiring (its parts, their terminals, and where each
 * cable's conductors land) from a PLT or the library file. This is also the
 * migration: older files wrote a terminal as a bare string ("1"), could repeat
 * a terminal name, and wrote a spare conductor as a bare empty landing; all
 * come back in today's shape. Anything
 * that cannot be wiring is dropped (null), never guessed.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

/** A name no other terminal on the part has: "Relay 1", then "Relay 1 (2)". */
export function uniqueName(wanted: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(wanted)) return wanted;
  let n = 2;
  while (used.has(`${wanted} (${n})`)) n += 1;
  return `${wanted} (${n})`;
}

function parseTerminal(value: unknown, taken: string[]): Terminal | null {
  if (typeof value === "string" || typeof value === "number") {
    const name = uniqueName(String(value), taken);
    return name === String(value) ? { name } : { name, text: String(value) };
  }
  if (!isRecord(value)) return null;
  const raw = str(value.name) ?? (typeof value.name === "number" ? String(value.name) : undefined);
  if (!raw) return null;
  const name = uniqueName(raw, taken);
  // An empty text is a deliberate blank: the screw prints no words (Bogen's two
  // unmarked MUSIC MUTE screws under their strip name).
  const blank = typeof value.text === "string" && value.text.trim() === "";
  const text = blank ? "" : (str(value.text) ?? (name !== raw ? raw : undefined));
  const kind = TERMINAL_KINDS.find((k) => k === value.kind);
  // The circuit checker's role (document/circuit): kept only when it is one Plot knows.
  const role = TERMINAL_ROLES.find((r) => r === value.role);
  // A supervised loop (alarm zone, bell output) and a jack keep their meaning through the file.
  const z = isRecord(value.zone) ? value.zone : null;
  const zone = z && str(z.loop) && (z.end === "hi" || z.end === "lo") && typeof z.eolOhms === "number" && z.eolOhms > 0 ? { loop: String(z.loop), end: z.end as "hi" | "lo", eolOhms: z.eolOhms } : undefined;
  const jack = JACK_KINDS.find((j) => j === value.jack);
  return {
    ...(zone ? { zone } : {}),
    ...(jack ? { jack } : {}),
    ...(value.blockStart === true ? { blockStart: true } : {}),
    ...(str(value.strip) ? { strip: String(value.strip) } : {}),
    name,
    ...(text !== undefined && text !== name ? { text } : {}),
    ...(kind ? { kind } : {}),
    ...(str(value.pin) ? { pin: String(value.pin) } : {}),
    ...(str(value.lead) ? { lead: String(value.lead) } : {}),
    ...(role ? { role } : {}),
    ...(role && str(value.contact) ? { contact: String(value.contact) } : {}),
  };
}

function parsePart(value: unknown): PartSpec | null {
  if (!isRecord(value) || !str(value.id)) return null;
  const terminals: Terminal[] = [];
  for (const item of Array.isArray(value.terminals) ? value.terminals : []) {
    const terminal = parseTerminal(item, terminals.map((t) => t.name));
    if (terminal) terminals.push(terminal);
  }
  const { ratings: raw, ...rest } = value;
  const ratings = parseRatings(raw);
  return { ...(rest as unknown as PartSpec), label: str(value.label) ?? String(value.id), terminals, ...(ratings ? { ratings } : {}) };
}

function parseRef(value: unknown): TermRef | null {
  if (!isRecord(value) || !str(value.part)) return null;
  const terminal = str(value.terminal) ?? (typeof value.terminal === "number" ? String(value.terminal) : undefined);
  return terminal ? { part: String(value.part), terminal } : null;
}

function parseConductor(value: unknown): Conductor | null {
  if (!isRecord(value) || !str(value.color)) return null;
  const to = (Array.isArray(value.to) ? value.to : []).map(parseRef).filter((ref): ref is TermRef => ref !== null);
  const { spare: _spare, ...rest } = { ...(value as unknown as Conductor), color: String(value.color), to };
  if (to.length > 0) return rest;
  // Before the terminal editor an empty landing always meant a spare (SE-011's
  // red and black in L2). Since then a conductor not landed yet says spare: false.
  return { ...rest, spare: value.spare === undefined ? true : value.spare === true };
}

function parseCable(value: unknown): CableSpec | null {
  if (!isRecord(value) || !str(value.id)) return null;
  const conductors = (Array.isArray(value.conductors) ? value.conductors : []).map(parseConductor).filter((c): c is Conductor => c !== null);
  // An empty code is a cable with none (a cord in a rack): it stays empty, so no tick prints the id.
  // A file with no code at all is an old one, whose code was its id.
  const code = typeof value.code === "string" && value.code.trim() === "" ? "" : (str(value.code) ?? String(value.id));
  return { ...(value as unknown as CableSpec), code, conductors, ...plugOf(value) };
}

/**
 * A cord's plug end: `plugTo: "SNS"` (the part's first jack), `"SNS:IN"` or
 * `{ part: "SNS", terminal: "IN" }` (that jack), or `plugTo` and `plugJack` apart.
 */
function plugOf(value: Record<string, unknown>): Partial<CableSpec> {
  const raw = value.plugTo;
  const jack = str(value.plugJack);
  if (isRecord(raw) && str(raw.part)) return { plugTo: String(raw.part), ...(str(raw.terminal) ?? jack ? { plugJack: str(raw.terminal) ?? jack } : {}) };
  if (typeof raw !== "string") return {};
  const at = /^([A-Za-z0-9_-]+):(.+)$/.exec(raw);
  if (at) return { plugTo: at[1]!, plugJack: at[2]!.trim() };
  return jack ? { plugTo: raw, plugJack: jack } : { plugTo: raw };
}

/** A Typical's wiring from a file, in today's shape; null when it is not wiring at all. */
export function parseWiring(value: unknown): TypicalSpec | null {
  if (!isRecord(value) || !isRecord(value.context) || !Array.isArray(value.parts)) return null;
  const parts = value.parts.map(parsePart).filter((p): p is PartSpec => p !== null);
  const ids = new Set<string>();
  const unique = parts.filter((p) => (ids.has(p.id) ? false : (ids.add(p.id), true)));
  const cables = (Array.isArray(value.cables) ? value.cables : []).map(parseCable).filter((c): c is CableSpec => c !== null);
  const notes = parseNotes(value.notes);
  const { notes: _raw, ...rest } = value as Record<string, unknown>;
  void _raw;
  return { ...(rest as unknown as TypicalSpec), code: str(value.code) ?? "", title: str(value.title) ?? "", parts: unique, cables, ...(notes ? { notes } : {}) };
}

/**
 * The detail's notes: { heading, paragraphs }. A plain list of lines or one line of words is taken as the
 * paragraphs under "Notes": `typical new --wiring` crashed on a list, though `spec check` passed it (St John's gap 3).
 */
function parseNotes(value: unknown): TypicalSpec["notes"] | undefined {
  const lines = (list: unknown[]): string[] => list.filter((line): line is string => typeof line === "string" && line.trim() !== "");
  if (typeof value === "string") return value.trim() ? { heading: "Notes", paragraphs: [value] } : undefined;
  if (Array.isArray(value)) return lines(value).length > 0 ? { heading: "Notes", paragraphs: lines(value) } : undefined;
  if (!isRecord(value)) return undefined;
  // A record keeps its shape; only paragraphs given as one string or left out are mended.
  return Array.isArray(value.paragraphs) ? (value as unknown as TypicalSpec["notes"]) : { ...(value as unknown as NonNullable<TypicalSpec["notes"]>), paragraphs: typeof value.paragraphs === "string" ? [value.paragraphs] : [] };
}
