import { JACK_KINDS, TERMINAL_ROLES, type CableSpec, type PartSpec, type TypicalSpec } from "../document/typical-gen/types.ts";
import { SCENES } from "../document/typical-gen/scenes/index.ts";
import { keyNumbers } from "../document/typical-gen/parts.ts";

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

/** The most watts a powered device may draw in each 802.3 PoE class (at the device, 802.3af/at/bt). */
export const POE_CLASS_W = [13, 3.84, 6.49, 13, 25.5, 40, 51, 62, 71.3] as const;

/** What the switch sets aside for each class (802.3af/at/bt at the PSE): the figure a PoE budget counts. */
export const POE_PSE_W = [15.4, 4, 7, 15.4, 30, 45, 60, 75, 90] as const;

/** Parts that pass a cord on and take no power: outlets, boxes, patch panels, switches. */
const PASSIVE = new Set(["telecomOutlet", "junctionBox", "patchPanel", "networkSwitch", "surgeProtector", "fiberEnclosure", "cableManager"]);

function lintPoe(part: PartSpec, at: (text: string) => void, advice: string[], where: string): void {
  const rj45 = (part.terminals ?? []).some((t) => t.jack === "rj45");
  const powered = (part.terminals ?? []).some((t) => t.role === "power+" || t.role === "power~" || t.role === "mains");
  if (part.poe) {
    const { class: c, watts } = part.poe;
    if (!Number.isInteger(c) || c < 0 || c > 8) at("poe.class is the 802.3 PoE class, a whole number from 0 to 8");
    else if (!(typeof watts === "number" && watts > 0)) at("poe.watts is the most watts it draws, from the datasheet");
    // A part may give the switch's figure for its class instead of its draw (the Algo 8301's Class 0 is 15.4 W at the
    // switch, as poe-check budgets it): that is no fault (Specialty Steel gap 5).
    else if (watts > POE_CLASS_W[c]! && watts !== POE_PSE_W[c]) at(`it draws ${watts} W, more than PoE class ${c} allows (${POE_CLASS_W[c]} W); check the class on the datasheet`);
    if (!rj45) at("it has poe but no RJ45 jack; give the jack it takes power on (jack: \"rj45\")");
  } else if (rj45 && !powered && !PASSIVE.has(part.kind) && part.role !== "inEnclosure" && part.role !== "enclosure" && part.role !== "remote") {
    advice.push(`${where}: it has an RJ45 jack and no power terminal; if it takes PoE, give poe { class, watts } from the datasheet (HALO 3C: { "class": 3, "watts": 11 })`);
  }
}

export function lintPart(part: PartSpec, where = part.id): Lint {
  const out: string[] = [];
  const advice: string[] = [];
  const at = (text: string) => out.push(`${where}: ${text}`);
  const drawn = new Set((part.internals ?? []).flatMap((inner) => inner.terminals));
  if (!part.id || !/^[A-Za-z0-9_-]+$/.test(part.id)) at("give the part a short id of letters and numbers, like PS or ML");
  if (!part.kind) at("give the part a kind (lock, maglock, powerSupply, ...)");
  if (!part.label?.trim()) at("give the part a label, the words in its wiring box");
  // A part by others whose model nobody knows yet ("furnished by the District") needs no made-up product name.
  if (!part.productId?.trim() && !part.byOthers) at('name the product by maker and model in productId, like "Altronix AL400ULACM" (a part with byOthers: true may leave it blank)');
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
  lintPoe(part, at, advice, where);
  const jacks = (part.terminals ?? []).filter((t) => t.jack && t.jack !== "cord");
  if (jacks.length === 1 && part.terminals.length > 1 && part.internals?.some((i) => i.kind === "jack") && !part.terminalBlocks && !part.showAllTerminals) {
    advice.push(`${where}: the wiring box shows only its one jack; set terminalBlocks: true (a printed screw block) or showAllTerminals: true to print every terminal`);
  }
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

const OUTSIDE = /\b(?:exterior|outdoor|weather ?proof|wet[- ]rated)\b/i;
const INSIDE = /\binterior\b|\bindoor\b/i;

/**
 * The mounting picture is the context's views, apart from the parts: swapping an interior strobe and box for exterior
 * ones left "Surface Wall Mounted - Interior" over the exterior strobe (Rutgers Prep gap 5). Say so when the
 * picture and the parts disagree.
 */
export function pictureAdvice(spec: TypicalSpec): string[] {
  const views = ((spec.context as { views?: readonly { caption?: string; mount?: string }[] } | undefined)?.views ?? []);
  if (!views.length) return [];
  const words = (spec.parts ?? []).map((part) => [part.label, ...(part.nameLines ?? []), part.keyText ?? "", part.art ?? ""].join(" "));
  // An outdoor-rated product hung indoors is common (a CM41-E mini dome in a hall): only an exterior part or a weather box counts.
  const outsidePart = words.some((text) => /\bexterior\b|\bweather ?proof\b|weatherBox/i.test(text));
  const insidePart = words.some((text) => INSIDE.test(text));
  const out: string[] = [];
  for (const view of views) {
    const caption = view.caption ?? "";
    const outsideView = OUTSIDE.test(caption) || view.mount === "outdoor";
    const insideView = INSIDE.test(caption) && !outsideView;
    if (outsideView && insidePart && !outsidePart) out.push(`the picture "${caption || view.mount}" shows an outdoor mount but the parts are interior: change context.views (caption and mount) with the parts`);
    if (insideView && outsidePart) out.push(`the picture "${caption}" says interior but a part is exterior: change context.views (caption and mount "outdoor") with the parts`);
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
  // A lifted scene's key list is drawn from its own rows, one per part it keys: `"keyed": false` on one of them
  // took the row out of the parts list and the Bill of Materials while the page still keyed it
  // (hub, Clifton Q5, 2026-11-12).
  const scene = spec.scene ? SCENES[spec.scene] : undefined;
  if (scene) {
    const rows = new Set(scene.items.flatMap((item) => (item[0] === "t" && item[8]?.bind?.[0].startsWith("key:") ? [item[8].bind[0].slice(4)] : [])));
    const keyed = keyNumbers(spec);
    const off = [...rows].filter((id) => ids.has(id) && !keyed.has(id) && !spec.parts.find((p) => p.id === id)?.keyAs);
    if (off.length) out.push(`this drawing is a fixed one (${spec.scene}) whose key list keys ${off.join(", ")}: "keyed": false there leaves the page and the parts list at odds. Keep it keyed, and mark the row by others or existing if EDC does not buy it`);
  }
  // A part copied from a library spec that marked it unkeyed (V13's existing amplifier) has no row, so the BOM buys
  // none and a leadPart naming it falls back to key 1, all without a word (Kuhl, hub job 114 gap 1).
  const keyedIds = keyNumbers(spec);
  if (spec.leadPart && ids.has(spec.leadPart) && !keyedIds.has(spec.leadPart)) {
    out.push(`leadPart ${spec.leadPart} is not keyed ("keyed": false or keyAs), so it has no parts row: the Bill of Materials would lead with key 1 instead. Key it, or name a keyed part`);
  }
  const BOUGHT_KINDS = new Set(["amplifier", "pagingInterface", "camera", "cardReader", "intercom", "networkSwitch", "speaker", "horn", "ups", "powerSupply", "controller"]);
  for (const part of spec.parts ?? []) {
    if (part.keyed !== false || part.byOthers || part.existing || !BOUGHT_KINDS.has(part.kind) || part.id === spec.leadPart) continue;
    advice.push(`${part.id} (${part.productId ?? part.label}) is "keyed": false and not by others or existing, so the Bill of Materials buys none. Drop "keyed": false if EDC buys it`);
  }
  advice.push(...pictureAdvice(spec));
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
    // A cable that reaches no part has nowhere to draw: spec render printed width NaN (St John's gap 4).
    if (landed.length === 0 && !cable.plugTo && !cable.from && (cable.conductors ?? []).length > 0) out.push(`${cable.code || cable.id} lands nowhere: every conductor's "to" list is empty. Land each conductor on a terminal, or give the cable plugTo for a jack`);
    lintPlug(spec, cable, out, advice);
    if (cable.home && !cable.homeRoles && cable.conductors.some((c) => c.to.some((r) => /power|source/.test(spec.parts.find((p) => p.id === r.part)?.terminals.find((t) => t.name === r.terminal)?.role ?? "")))) {
      out.push(`${cable.code} carries power from its home end; say what each home conductor is with homeRoles, like { "Red": "source+", "Black": "source-" }`);
    }
  }
  return { errors: out, advice };
}

/** A cord's jack must be one the part has; a PoE run's devices must fit the switch port it names. */
function lintPlug(spec: TypicalSpec, cable: CableSpec, out: string[], advice: string[]): void {
  const part = cable.plugTo ? spec.parts.find((p) => p.id === cable.plugTo) : undefined;
  if (cable.plugTo && !part) out.push(`${cable.id} plugs into part ${cable.plugTo}, which is not in the wiring`);
  if (part && cable.plugJack && !part.terminals.some((t) => t.name === cable.plugJack)) {
    out.push(`${cable.id} plugs into ${part.id}:${cable.plugJack}, but ${part.id} has no terminal named ${cable.plugJack} (it has ${part.terminals.map((t) => t.name).join(", ")})`);
  }
  const jacks = part?.terminals.filter((t) => t.jack && t.jack !== "cord") ?? [];
  if (part && !cable.plugJack && jacks.length > 1) advice.push(`${cable.id} plugs into ${part.id}, which has ${jacks.length} jacks; name the one, like plugTo: "${part.id}:${jacks[0]!.name}"`);
  if (!cable.home || cable.homePoeW === undefined) return;
  // Follow the run: into an outlet, then the cord out of it, to the device it powers.
  let at = part;
  for (let hop = 0; at && !at.poe && hop < 4; hop++) {
    const id: string | undefined = at.id;
    const next = spec.cables.find((c) => c.from === id && c.plugTo);
    at = next ? spec.parts.find((p) => p.id === next.plugTo) : undefined;
  }
  if (at?.poe && at.poe.watts > cable.homePoeW) out.push(`${at.id} draws ${at.poe.watts} W of PoE, more than the ${cable.homePoeW} W the switch port on ${cable.code} gives`);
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
