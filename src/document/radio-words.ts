import { deviceField, findBlock, findCategory, type Device, type Stencil } from "./device.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * A point-to-point radio (a wireless bridge between two buildings or a pole) by its words: its Block, Category, Model
 * and Typical. The same test the riser's wireless links and the System Diagram use (system-page/diagram-model.ts RADIO).
 * Kept light, with no closet rules, so closet-homes.ts can ask it.
 */
export const RADIO_WORDS = /\bptp\b|point[- ]to[- ]point|wireless bridge|nanostation|\bns-5ac\b|airfiber/i;

type RadioHost = { readonly stencil: Stencil; readonly typicals?: readonly Typical[] };

export function isRadioDevice(host: RadioHost, device: Device): boolean {
  const block = findBlock(host.stencil, device.blockId);
  const category = block?.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  const typical = deviceTypical(host as Parameters<typeof deviceTypical>[0], device);
  const words = `${block?.name ?? ""} ${category?.name ?? ""} ${deviceField(device, "model")} ${typical?.title ?? ""} ${typical?.subtitle ?? ""}`;
  return RADIO_WORDS.test(words);
}

/** Where the far radio of a link has its cable end: its own PoE adapter beside it (job 151). The cable row's To. */
export const FAR_RADIO_TO = "PoE Adapter at the Radio";
