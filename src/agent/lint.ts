import { TERMINAL_ROLES, type PartSpec, type TypicalSpec } from "../document/typical-gen/types.ts";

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
  out.push(...factoryWiringErrors(part, where));
  const bat = (role: string) => (part.terminals ?? []).filter((t) => t.role === role).length;
  if (bat("battery+") !== bat("battery-")) at("battery terminals come in pairs: give each battery+ terminal a battery- terminal");
  if (powered && part.drawMa === undefined && part.role !== "remote") advice.push(`${where}: it takes power; give drawMa, its most current in mA from the datasheet, so Plot can add up the supply`);
  return { errors: out, advice };
}

/** Each factory link joins two different terminals the part has. */
export function factoryWiringErrors(part: PartSpec, where = part.id): string[] {
  const out: string[] = [];
  const has = (name: unknown) => typeof name === "string" && (part.terminals ?? []).some((t) => t.name === name);
  for (const link of part.factoryWiring ?? []) {
    const what = `factory wiring from ${link?.from ?? "?"} to ${link?.to ?? "?"}`;
    for (const end of [link?.from, link?.to]) if (!has(end)) out.push(`${where}: ${what} ends at ${end ?? "nothing"}, which the part does not have; name a terminal the part has`);
    if (link?.from === link?.to && has(link?.from)) out.push(`${where}: ${what} joins a terminal to itself; name two terminals`);
  }
  return out;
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
    if (part.role && part.role !== "device") {
      out.push(...factoryWiringErrors(part));
      continue;
    }
    const one = lintPart(part);
    out.push(...one.errors);
    advice.push(...one.advice);
  }
  for (const cable of spec.cables ?? []) {
    if (!cable.code || cable.code === cable.id && !/^[A-Z]\d+$/.test(cable.code)) advice.push(`cable ${cable.id} has no code from the cable legend (like L4); a patch cord or cord in a rack needs none`);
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
