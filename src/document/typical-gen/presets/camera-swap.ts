import { CAMERAS, MOUNTS, type Product } from "../camera-catalog.ts";
import type { TypicalSpec } from "../types.ts";

/**
 * The one move every EDC library camera typical makes: take a Schneider
 * camera typical (its lifted scene) and swap only the devices. The camera,
 * and a mount where the maker sells its own, take the new product's art, key
 * words and size; everything else stays Schneider's.
 */

const product = (key: string): Product => {
  const p = CAMERAS[key] ?? MOUNTS[key];
  if (!p) throw new Error(`No camera product "${key}"`);
  return p;
};

/** `base` with its parts swapped (part id to catalog key), renamed `code` / `title`. */
export function swapDevices(base: TypicalSpec, code: string, title: string, swaps: Record<string, string>, keys: Record<string, string> = {}): TypicalSpec {
  const spec: TypicalSpec = structuredClone(base);
  spec.code = code;
  spec.title = `Camera Type ${code}: ${title}`;
  for (const [id, key] of Object.entries(swaps)) {
    const part = spec.parts.find((p) => p.id === id);
    if (!part) throw new Error(`${base.code} has no part ${id}`);
    const p = product(key);
    part.productId = `${p.maker} ${p.model}`;
    part.keyText = keys[id] ?? `${p.maker}, ${p.what}, ${p.model}`;
    part.art = p.art;
    if (part.kind === "mountKit") part.label = p.what;
    else part.size = { w: p.size.w, h: part.size.h === part.size.w ? p.size.w : p.size.h, d: part.size.d === part.size.w ? p.size.w : p.size.h };
  }
  for (const [id, words] of Object.entries(keys)) if (!(id in swaps)) spec.parts.find((p) => p.id === id)!.keyText = words;
  spec.sceneSwap = Object.keys(swaps);
  return spec;
}
