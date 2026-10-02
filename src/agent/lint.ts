import { JACK_KINDS, TERMINAL_ROLES, type PartSpec, type TypicalSpec } from "../document/typical-gen/types.ts";

/**
 * Checks on a part or a wiring spec an agent wrote, before Plot draws or
 * traces it: the fields the generator needs, and the fidelity rules
 * (docs/agents/plot-for-agents.md): every terminal named as the product
 * prints it with a role from the maker's sheet, a relay contact's set named,
 * a powered device's draw given, a product named by maker and model.
 * Plain sentences, one per problem. `errors` stop a part or wiring going in;
 * `advice` is what the fidelity rules want and the checker works without.
 */

export type Lint = { errors: string[]; advice: string[] };

const SIZE_KEYS = ["w", "h", "d"] as const;

export function lintPart(part: PartSpec, where = part.id): Lint {
  const out: string[] = [];
  const advice: string[] = [];
  const at = (text: string) => out.push(`${where}: ${text}`);
  const drawn = new Set((part.internals ?? []).flatMap((inner) => inner.terminals));
  if (!part.id || !/^[A-Za-z0-9_-]+$/.test(part.id)) at("give the part a short id of letters and numbers, like PS or ML");
  if (!part.kind) at("give the part a kind (lock, maglock, powerSupply, ...)");
  if (!part.label?.trim()) at("give the part a label, the words in its wiring box");
  if (!part.productId?.trim()) at('name the product by maker and model in productId, like "Altronix AL400ULACM"');
  if (!part.size || SIZE_KEYS.some((k) => !(typeof part.size[k] === "number" && part.size[k] > 0))) at("give its real size in inches: size { w, h, d } from the maker's sheet");
  if (!part.mount || typeof part.mount.heightIn !== "number") at("give its mounting height: mount { heightIn, ref }");
  if (!part.slot) at("give its slot (where it sits on the elevation)");
  if (!part.face) at("give its face: entry, exit or both");
  const names = new Set<string>();
  const powered = (part.terminals ?? []).some((t) => t.role === "power+" || t.role === "power~");
  for (const t of part.terminals ?? []) {
    if (names.has(t.name)) at(`two terminals are named ${t.name}; each name must be unique (use text for the printed words)`);
    names.add(t.name);
    if (!t.role) at(`terminal ${t.name} has no role; take it from the maker's sheet (${TERMINAL_ROLES.join(", ")})`);
    else if (!(TERMINAL_ROLES as readonly string[]).includes(t.role)) at(`terminal ${t.name} has role ${t.role}, which Plot does not know`);
  }
  // One unnamed contact set per part is fine (C, NO, NC); two need names to pair the right terminals.
  const loose = (part.terminals ?? []).filter((t) => t.role === "relayC" && !t.contact && !drawn.has(t.name));
  if (loose.length > 1) at(`it has ${loose.length} relay commons with no contact set; name each set, like contact: "Relay 1"`);
  const contacts = new Map<string, Set<string>>();
  for (const t of part.terminals ?? []) if (t.contact && t.role) contacts.set(t.contact, (contacts.get(t.contact) ?? new Set()).add(t.role));
  for (const [set, roles] of contacts) if (!roles.has("relayC")) at(`contact set ${set} has no common (relayC) terminal`);
  if (powered && part.drawMa === undefined && part.role !== "remote") advice.push(`${where}: it takes power; give drawMa, its most current in mA from the datasheet, so Plot can add up the supply`);
  return { errors: out, advice };
}

export function lintSpec(spec: TypicalSpec): Lint {
  const out: string[] = [];
  const advice: string[] = [];
  if (!spec.context || typeof spec.context !== "object") out.push("the wiring needs a context (door, ceiling, wall, av or net)");
  if (!Array.isArray(spec.parts) || spec.parts.length === 0) out.push("the wiring needs at least one part");
  if (!Array.isArray(spec.cables)) out.push("the wiring needs a cables list (it can be empty)");
  const ids = new Set<string>();
  for (const part of spec.parts ?? []) {
    if (ids.has(part.id)) out.push(`two parts have the id ${part.id}`);
    ids.add(part.id);
    if (part.role && part.role !== "device") continue;
    const one = lintPart(part);
    out.push(...one.errors);
    advice.push(...one.advice);
  }
  for (const cable of spec.cables ?? []) {
    // A field cable: a home run EDC pulls (not a cord in the rack, not the electrician's 120 VAC feed).
    const roleAt = (r: { part: string; terminal: string }) => spec.parts.find((p) => p.id === r.part)?.terminals.find((t) => t.name === r.terminal)?.role;
    // Landings in the conductors, or (AV wiring) in the lines that draw the cable.
    const lineEnds = (spec.avLines ?? []).filter((l) => l.cable === cable.id).flatMap((l) => [...(l.from ? [l.from] : []), ...l.drops]).flatMap((e) => e.lands.filter((t): t is string => !!t).map((terminal) => ({ part: e.part, terminal })));
    const landed = [...cable.conductors.flatMap((c) => c.to), ...lineEnds];
    const field = !!cable.home && !cable.inRack && !cable.inBox && !cable.plugTo && !cable.tickText && landed.length > 0 && !landed.some((r) => roleAt(r) === "mains");
    if (!cable.code && field) out.push(`cable ${cable.id} runs in the field but has no code; give it one from docs/spec/v2/cable-codes.md (like U4), or set inRack if it stays in the rack`);
    else if (!cable.code || (cable.code === cable.id && !/^[A-Z]\d+$/.test(cable.code))) advice.push(`cable ${cable.id} has no code from the cable legend (like L4); a patch cord or cord in a rack needs none`);
    for (const c of cable.conductors ?? []) {
      for (const ref of c.to) {
        const part = spec.parts.find((p) => p.id === ref.part);
        if (!part) out.push(`${cable.code} ${c.color} lands on part ${ref.part}, which is not in the wiring`);
        else if (!part.terminals.some((t) => t.name === ref.terminal)) out.push(`${cable.code} ${c.color} lands on ${ref.part}.${ref.terminal}, which that part does not have`);
      }
    }
    if (cable.home && !cable.homeRoles && cable.conductors.some((c) => c.to.some((r) => /power|source/.test(spec.parts.find((p) => p.id === r.part)?.terminals.find((t) => t.name === r.terminal)?.role ?? "")))) {
      out.push(`${cable.code} carries power from its home end; say what each home conductor is with homeRoles, like { "Red": "source+", "Black": "source-" }`);
    }
  }
  return { errors: out, advice };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Jack values Plot does not know, read from the part as written: reading a
 * file drops them, so without this the part would pass and draw a plain
 * screw. `raw` is one raw part or a raw wiring's parts list.
 */
export function unknownJacks(raw: unknown): string[] {
  const out: string[] = [];
  for (const part of Array.isArray(raw) ? raw : [raw]) {
    if (!isRecord(part) || !Array.isArray(part.terminals)) continue;
    for (const t of part.terminals) {
      if (!isRecord(t) || t.jack === undefined || (JACK_KINDS as readonly unknown[]).includes(t.jack)) continue;
      out.push(`${String(part.id ?? "part")}: terminal ${String(t.name)} has jack ${JSON.stringify(t.jack)}, which Plot does not know. Use one of: ${JACK_KINDS.join(", ")}`);
    }
  }
  return out;
}

/** Stop a part or wiring file with an unknown jack, naming the jacks Plot knows. */
export function rejectUnknownJacks(raw: unknown): void {
  const problems = unknownJacks(raw);
  if (problems.length) throw new Error(problems.join("\n"));
}
