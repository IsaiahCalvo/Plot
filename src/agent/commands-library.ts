import { writeFileSync } from "node:fs";
import { cableSpecText } from "../document/device-links.ts";
import { notWiringWords } from "./commands-typical.ts";
import path from "node:path";
import { builtinWirings } from "../document/circuit/index.ts";
import { SENSOR_PRESETS } from "../document/typical-gen/presets/sensor-vape.ts";
import { parseWiring } from "../document/typical-wiring-parse.ts";
import { notKnown } from "../document/part-ratings.ts";
import { savePartToLibrary } from "../document/typicals-library.ts";
import { partQty, typicalCode, typicalHeading, type Typical } from "../document/typicals.ts";
import { typicalWiring } from "../document/typical-gen-input.ts";
import { keyNumbers } from "../document/typical-gen/parts.ts";
import type { PartSpec, TypicalSpec } from "../document/typical-gen/types.ts";
import { arg, flag, need, readJson, type Args } from "./args.ts";
import { checkTypicalSpec } from "./check.ts";
import { wiringView } from "./describe.ts";
import { lintPart, lintSpec, rejectUnknownJacks } from "./lint.ts";
import { readSavedLibrary, shownLibrary, writeSavedLibrary } from "./library.ts";
import { findTypicalRef } from "./refs.ts";
import { renderTypical } from "./render.ts";
import { read, type Command } from "./command-types.ts";
import { readVendorArt, vendorArtDir } from "../node/vendor-art.ts";

/**
 * Shipped wirings with unique names. A repeat (A1 again, with a Wiegand reader) is told
 * apart by the first word of the part that differs from the first one's ("Door A1-Wiegand"),
 * else by a number ("Door A1-2").
 */
export function presets(): { name: string; spec: TypicalSpec; use?: string }[] {
  const all = builtinWirings();
  const first = new Map<string, TypicalSpec>();
  const taken = new Set(all.map((w) => w.name.toLowerCase()));
  const shipped = all.map((w) => {
    const base = first.get(w.name);
    if (!base) {
      first.set(w.name, w.spec);
      return { name: w.name, spec: w.spec };
    }
    const changed = w.spec.parts.find((p) => p.productId !== base.parts.find((b) => b.id === p.id)?.productId);
    const word = changed?.productId?.match(/^[A-Za-z0-9]+/)?.[0];
    let name = word ? `${w.name}-${word}` : "";
    for (let n = 2; !name || taken.has(name.toLowerCase()); n++) name = `${w.name}-${n}`;
    taken.add(name.toLowerCase());
    return { name, spec: w.spec };
  });
  return [...shipped, ...SENSOR_PRESETS];
}

/** The `plot typical new --kind` each wiring context goes in: a ceiling sensor is a misc (M) Typical. */
const TYPICAL_KIND_OF: Record<string, string> = { door: "door", ceiling: "camera", av: "av", net: "network", sensor: "misc", elev: "misc" };

/** Write JSON to --out when given, else hand it back to print. */
function emit(args: Args, value: unknown): unknown {
  const out = flag(args, "out");
  if (!out) return value;
  writeFileSync(path.resolve(out), `${JSON.stringify(value, null, 2)}\n`);
  return { wrote: path.resolve(out) };
}

function specFile(args: Args) {
  const raw = readJson(arg(args, 0, "the wiring spec JSON file"), "The wiring");
  rejectUnknownJacks((raw as { parts?: unknown } | null)?.parts ?? []);
  const spec = parseWiring(raw);
  if (!spec) throw new Error(notWiringWords(raw));
  return spec;
}

/** A cable that lands nowhere draws at no place (width NaN): say so before drawing (St John's gap 4). */
function drawable(spec: TypicalSpec): TypicalSpec {
  const nowhere = lintSpec(spec).errors.filter((error) => / lands nowhere: /.test(error));
  if (nowhere.length > 0) throw new Error(nowhere.join("\n"));
  return spec;
}

function partFile(args: Args): PartSpec {
  const raw = readJson(arg(args, 0, "the part JSON file"), "The part");
  rejectUnknownJacks(raw);
  const part = parseWiring({ context: {}, parts: [raw] })?.parts[0];
  if (!part) throw new Error("That is not a part: it needs at least an id");
  return part;
}

const PRESET_SYNONYMS: { readonly [word: string]: readonly string[] } = {
  maglock: ["magnetic lock"],
  "mag lock": ["magnetic lock"],
  rex: ["request-to-exit", "request to exit"],
  ptz: ["pan tilt zoom", "pan-tilt-zoom"],
  ap: ["access point"],
  wap: ["access point"],
  pim: ["panel interface module"],
};

/**
 * The wiring without the parts whose rows say qty 0 ("not used"), nor the cables that landed only on them, so a copy
 * made from it draws what the job's Typical buys (Our Lady Star of the Sea, hub job 138 gap 4: an A9 copy with its
 * REX patched to qty 0 kept the REX and its two cables in spec from, and was edited by hand).
 */
function withoutUnused(spec: TypicalSpec, typical: Typical): TypicalSpec {
  const keys = keyNumbers(spec);
  const gone = new Set(spec.parts.filter((part) => {
    const row = typical.parts.find((one) => one.key === keys.get(part.id));
    return row !== undefined && partQty(row) === 0;
  }).map((part) => part.id));
  if (gone.size === 0) return spec;
  const cables = spec.cables.flatMap((cable) => {
    const conductors = cable.conductors.map((k) => ({ ...k, to: k.to.filter((to) => !gone.has(to.part)) }));
    const landed = conductors.some((k) => k.to.length > 0);
    const touched = cable.conductors.some((k) => k.to.some((to) => gone.has(to.part)));
    if (touched && !landed) return [];
    return [touched ? { ...cable, conductors, ...(cable.via ? { via: cable.via.filter((id) => !gone.has(id)) } : {}) } : cable];
  });
  const kept = new Set(cables.map((cable) => cable.id));
  return {
    ...spec,
    parts: spec.parts.filter((part) => !gone.has(part.id)),
    cables,
    ...(spec.jumpers ? { jumpers: spec.jumpers.filter((j) => !gone.has(j.a.part) && !gone.has(j.b.part)) } : {}),
    ...(spec.boxSplices ? { boxSplices: spec.boxSplices.filter((splice) => splice.ends.every((end) => kept.has(end.cable))) } : {}),
    ...(spec.deviceOrder ? { deviceOrder: spec.deviceOrder.filter((id) => !gone.has(id)) } : {}),
  };
}

export const LIBRARY_COMMANDS: Command[] = [
  {
    name: "spec presets",
    usage: "plot spec presets [word]",
    summary: "Every wiring Plot ships, by name: start a new system from the closest one. A word (door, maglock, intercom) keeps only the wirings whose name, kind, use, parts or products (a maker: verkada, altronix) have it.",
    run: (_ctx, args) => {
      const word = args.positional[0]?.toLowerCase();
      const all = presets().map((w) => ({ name: w.name, kind: TYPICAL_KIND_OF[w.spec.context.kind] ?? "misc", context: w.spec.context.kind, ...(w.use ? { use: w.use } : {}), parts: w.spec.parts.map((p) => p.label) }));
      const products = new Map(presets().map((w) => [w.name, w.spec.parts.map((p) => p.productId ?? "")]));
      // The words people use for a part the wirings name in full (CLI-E2E: "maglock" found nothing).
      const words = word ? [word, ...(PRESET_SYNONYMS[word] ?? [])] : [];
      return word ? all.filter((w) => [w.name, w.context, w.use ?? "", ...w.parts, ...products.get(w.name)!].some((s) => words.some((x) => s.toLowerCase().includes(x)))) : all;
    },
  },
  {
    name: "spec preset",
    usage: 'plot spec preset "Door B4" [--out file.json]',
    summary: "A shipped wiring as JSON, to copy and change.",
    run: (_ctx, args) => {
      const name = arg(args, 0, 'the preset name, like "Door B4" (see plot spec presets)');
      const hit = presets().find((w) => w.name.toLowerCase() === name.toLowerCase());
      if (!hit) throw new Error(`There is no preset "${name}". Run plot spec presets.`);
      return emit(args, hit.spec);
    },
  },
  {
    name: "spec from",
    usage: "plot spec from <job> <code> [--out file.json]",
    summary: "A job Typical's wiring as JSON, to change and send back with plot typical wiring.",
    run: (ctx, args) =>
      emit(args, read(ctx, args, (doc) => {
        const typical = findTypicalRef(doc, arg(args, 1, "the Typical code"));
        const drawn = typicalWiring(typical);
        if (!drawn) throw new Error(`${typicalCode(typical)} has no wiring yet`);
        const spec = withoutUnused(drawn, typical);
        // The job's code and title, not the preset's it was copied from ("Door Type B4 ..." becomes "Door Type B1 ...").
        // Each keyed part says who buys it as the Typical's row does, so the file shows what prints and a change
        // made in it reads as one (Manchester Phase 3 gap 4).
        const keys = keyNumbers(spec);
        // A part's row is found by its key in the Typical as drawn, before the unused parts went: dropping a qty 0 row
        // moves the later keys down one, and each part then read the row before its own (blind test 3 job 01 bug 1:
        // the copy's key 2 named ACC-MNT-PEND-1 while it drew ACC-MNT-ARM-1).
        const drawnKeys = keyNumbers(drawn);
        const rowOf = (id: string) => typical.parts.find((one) => one.key === drawnKeys.get(id));
        const parts = spec.parts.map((part) => {
          const row = rowOf(part.id);
          return row ? { ...part, byOthers: row.byOthers && !row.existing } : part;
        });
        // Its subtitle goes with it, so a copy brought in with typical new keeps the name (hub job 136 gap 6: the copy
        // was named by its parts, "Video Intercom, Slide Gate Operator").
        // So do its cable label rule and default cable: a red strobe copied from the blue one lost both (hub job 132 gap 6).
        const cable = cableSpecText(typical.defaultCable, doc.cableTypes);
        // Its parts rows' makers and part numbers too, beside the key words each was read with: typical new keeps a
        // row whose words were not changed (hub job 130 gap 3: every copy lost its BOM part numbers).
        const rows = spec.parts.flatMap((part) => {
          const key = keys.get(part.id);
          const row = rowOf(part.id);
          return key === undefined || !row ? [] : [{ key, words: (part.keyText ?? part.label).trim(), maker: row.maker, partNumber: row.partNumber, description: row.description }];
        });
        return { ...spec, parts, code: typicalCode(typical), title: typicalHeading({ ...typical, subtitle: "" }), ...(typical.subtitle.trim() ? { subtitle: typical.subtitle.trim() } : {}), ...(typical.cableLabelRule.trim() ? { cableLabelRule: typical.cableLabelRule.trim() } : {}), ...(cable ? { defaultCable: cable } : {}), ...(rows.length ? { rows } : {}) };
      })),
  },
  {
    name: "spec check",
    usage: "plot spec check <spec.json>",
    summary: "Check a wiring file before it goes in a job: missing fields and roles, then the circuit checker and the drawing checks.",
    run: (_ctx, args) => {
      const spec = specFile(args);
      const lint = lintSpec(spec);
      const result = checkTypicalSpec(spec);
      return { ...result, pass: result.pass && lint.errors.length === 0, lint: lint.errors, advice: lint.advice, parts: wiringView(spec) };
    },
  },
  {
    name: "spec render",
    usage: "plot spec render <spec.json> --out file.svg [--png file.png]",
    summary: "Draw a wiring file's detail to SVG and PNG without putting it in a job.",
    run: (_ctx, args) => renderTypical(drawable(specFile(args)), { svg: path.resolve(need(args, "out", "the SVG file")), png: flag(args, "png") ? path.resolve(flag(args, "png")!) : undefined }),
  },
  {
    name: "library list",
    usage: "plot library list",
    summary: "The library: built-in and saved Typicals, parts and Cable Types.",
    run: (ctx) => {
      const library = shownLibrary(ctx.root);
      return {
        typicals: library.typicals.map((t) => ({ typical: typicalCode(t), id: t.id, kind: t.kind, subtitle: t.subtitle, wired: Boolean(typicalWiring(t)) })),
        parts: (library.parts ?? []).map((p) => ({ id: p.id, name: p.name, product: p.part.productId, version: p.version })),
        cableTypes: library.cableTypes.map((c) => c.code),
      };
    },
  },
  {
    name: "part show",
    usage: "plot part show <library part id or name> [--out file.json]",
    summary: "A library part's full definition (terminals with roles, factoryWiring inside the box), to copy into a wiring.",
    run: (ctx, args) => {
      const want = arg(args, 0, "the part id or name").toLowerCase();
      const hit = (shownLibrary(ctx.root).parts ?? []).find((p) => p.id === want || p.name.toLowerCase() === want);
      if (!hit) throw new Error(`The library has no part "${want}". Run plot library list.`);
      return emit(args, hit.part);
    },
  },
  {
    name: "part check",
    usage: "plot part check <part.json>",
    summary: "Check one part against the fidelity rules: real size, terminals with roles, contact sets, current draw, ratings. notKnown lists the volts, watts, ports and storage still blank.",
    run: (_ctx, args) => {
      const part = partFile(args);
      const lint = lintPart(part);
      // The links the maker wires inside the part, as the checker will trace them.
      const factory = (part.factoryWiring ?? []).map((f) => `${f.from} to ${f.to}${f.note ? ` (${f.note})` : ""}`);
      const blanks = lint.errors.length ? [] : notKnown(part);
      return { pass: lint.errors.length === 0, problems: lint.errors, advice: lint.advice, ...(blanks.length ? { notKnown: blanks } : {}), ...(factory.length ? { factoryWiring: factory } : {}) };
    },
  },
  {
    name: "part save",
    usage: 'plot part save <part.json> --name "Altronix AL400ULACM" [--force: save a part that fails part check]',
    summary: "Save a part to the library (as Save part to library does) after it passes part check.",
    run: (ctx, args) => {
      const part = partFile(args);
      const problems = lintPart(part).errors;
      if (problems.length && flag(args, "force") !== "true") throw new Error(`Fix the part first (or pass --force):\n- ${problems.join("\n- ")}`);
      const library = savePartToLibrary(readSavedLibrary(ctx.root), need(args, "name", "the part's name in the library"), part);
      writeSavedLibrary(ctx.root, library);
      const saved = library.parts?.find((p) => p.name === flag(args, "name")!.trim());
      return { saved: saved?.id, name: saved?.name, version: saved?.version };
    },
  },
  {
    name: "stencil list",
    usage: "plot stencil list [maker]",
    summary: "The makers' art Plot has loaded from its vendor-art folder (or PLOT_VENDOR_ART): each look, its models and views with sizes.",
    run: (_ctx, args) => {
      const dir = vendorArtDir();
      if (!dir) return { dir: null, looks: [], note: "No makers' art folder: PLOT_VENDOR_ART is not a folder, or Plot's vendor-art folder is missing. Plot uses its built-in looks only" };
      const { bundles, errors } = readVendorArt(dir);
      const maker = args.positional[0];
      const looks = bundles
        .filter((b) => !maker || b.maker === maker)
        .flatMap((b) => b.stencils.map((s) => ({ id: s.id, name: s.name, kind: s.kind, models: s.models.map((m) => m.model), views: Object.fromEntries(Object.entries(s.views).map(([v, view]) => [v, view.size])), art: `vendor:${s.id.split("/")[0]}/${s.models[0]?.model}:${Object.keys(s.views)[0]}` })));
      return { dir, looks, errors };
    },
  },
];
