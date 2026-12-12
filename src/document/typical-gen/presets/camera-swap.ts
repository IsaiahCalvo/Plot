import { sceneWordsOf } from "../scene-words.ts";
import { CAMERAS, ILLUMINATORS, MOUNTS, type Product } from "../camera-catalog.ts";
import type { PartSpec, TypicalSpec } from "../types.ts";

/**
 * The one move every EDC library camera typical makes: take a Schneider
 * camera typical (its lifted scene) and swap only the devices. The camera,
 * and a mount where the maker sells its own, take the new product's art, key
 * words and size; everything else stays Schneider's.
 */

const product = (key: string): Product => {
  const p = CAMERAS[key] ?? MOUNTS[key] ?? ILLUMINATORS[key];
  if (!p) throw new Error(`No camera product "${key}"`);
  return p;
};

/** `base` with its parts swapped (part id to catalog key), renamed `code` / `title`. */
export function swapDevices(base: TypicalSpec, code: string, title: string, swaps: Record<string, string>, keys: Record<string, string> = {}): TypicalSpec {
  const spec: TypicalSpec = structuredClone(base);
  spec.code = code;
  spec.title = `Camera Type ${code}: ${title}`;
  for (const [id, key] of Object.entries(swaps)) {
    const at = spec.parts.findIndex((p) => p.id === id);
    if (at < 0) throw new Error(`${base.code} has no part ${id}`);
    spec.parts[at] = withProduct(spec.parts[at]!, product(key), keys[id]);
  }
  for (const [id, words] of Object.entries(keys)) if (!(id in swaps)) spec.parts.find((p) => p.id === id)!.keyText = words;
  spec.sceneSwap = Object.keys(swaps);
  return withEdcWords(spec);
}

/** An EDC swap's mounting views say what its drawing says (scene-words.ts), so `typical show` and the schedules read the same words. */
function withEdcWords(spec: TypicalSpec): TypicalSpec {
  const words = sceneWordsOf(spec);
  if (!words) return spec;
  const context = spec.context;
  if (context?.kind === "ceiling") {
    const say = (value: string | undefined) => (value === undefined ? value : words[value] ?? value);
    spec.context = { ...context, caption: say(context.caption), ...(context.views ? { views: context.views.map((view) => ({ ...view, caption: say(view.caption)!, ...(view.surfaceLabel ? { surfaceLabel: say(view.surfaceLabel) } : {}) })) } : {}) } as typeof context;
  }
  return spec;
}

/** `part` drawn as catalog product `p`: its art, key words and size; the part's place and terminals stay. */
export function withProduct(part: PartSpec, p: Product, keyText?: string): PartSpec {
  const next: PartSpec = { ...part, productId: `${p.maker} ${p.model}`, keyText: keyText ?? `${p.maker}, ${p.what}, ${p.model}`, art: p.art };
  if (part.kind === "mountKit") return { ...next, label: p.what };
  return { ...next, size: { w: p.size.w, h: part.size.h === part.size.w ? p.size.w : p.size.h, d: part.size.d === part.size.w ? p.size.w : p.size.h } };
}

/**
 * A camera or mount from the catalog by its model, with or without the maker ("WV-S8544L", "i-PRO WV-S8544L"), so a
 * Typical can be swapped to any product Plot knows, not only the ones a library part was made for (Wildwood, hub job 71).
 */
export function catalogProduct(name: string): Product | undefined {
  const want = name.trim().toLowerCase().replace(/\s+/g, " ");
  if (!want) return undefined;
  const all = [...Object.values(CAMERAS), ...Object.values(MOUNTS), ...Object.values(ILLUMINATORS)];
  return all.find((p) => p.model.toLowerCase() === want || `${p.maker} ${p.model}`.toLowerCase() === want);
}
