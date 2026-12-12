import { deviceField, findBlock, HANWHA_CAMERA_BLOCK_IDS, IPRO_CAMERA_BLOCK_IDS, VERKADA_CAMERA_BLOCK_IDS, type Device } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import { builtinTypicalsLibrary } from "./typicals-builtin.ts";
import { typicalCode } from "./typicals.ts";

/**
 * A camera of another Block whose Model names a Verkada camera ("CD53" on the
 * stock C) keeps its own Block's Typical: Plot never switches the Typical on
 * its own (decisions audit 4). It says, in one line, which Block gives that
 * camera its own Typical. Null when the Model names no Verkada camera, the
 * Device is already that Block, or it already has that Typical.
 */
export function verkadaModelHint(document: Pick<PlotDocument, "stencil" | "typicals">, device: Device): string | null {
  const model = deviceField(device, "model").trim().toUpperCase();
  if (!model) return null;
  if (findBlock(document.stencil, device.blockId)?.categoryId !== "cameras") return null;
  // "Verkada CB53", "cb53-e" and "CB53-E" all name the CB53-E (bughunt 6).
  // "Verkada CB53", "cb53-e" and "CB53-E" all name the CB53-E (bughunt 6).
  // "i-PRO WV-S8543", "WV-S8543" and "S8543" all name i-PRO's (Calvary Old Bridge).
  const exact = (words: string): string => words.toUpperCase().replace(/^(VERKADA|I-?PRO)\s+/, "").replace(/\s+/g, "").replace(/^WV-/, "");
  const bare = (words: string): string => exact(words).replace(/-E$/, "");
  const blocks = [...VERKADA_CAMERA_BLOCK_IDS, ...IPRO_CAMERA_BLOCK_IDS, ...HANWHA_CAMERA_BLOCK_IDS];
  // An exact name wins: "CD53-E" is the outdoor CD53-E, not the indoor CD53 its bare words also match.
  const match = blocks.find(([, name]) => exact(name) === exact(model)) ?? blocks.find(([, name]) => bare(name) === bare(model));
  if (!match) return null;
  const [blockId, name, libraryId] = match;
  if (device.blockId === blockId) return null;
  const own = document.typicals.find((typical) => typical.library?.id === libraryId || typical.id === libraryId);
  if (own && device.typical?.kind === "ref" && device.typical.typicalId === own.id) return null;
  const shipped = builtinTypicalsLibrary().typicals.find((typical) => (typical.library?.id ?? typical.id) === libraryId);
  const code = own ? typicalCode(own) : shipped ? typicalCode(shipped) : "";
  const block = findBlock(document.stencil, blockId)?.name ?? `${VERKADA_CAMERA_BLOCK_IDS.includes(match) ? "Verkada" : "i-PRO"} ${name}`;
  return `Use the ${block} Block to give this camera its own Typical${code ? `, ${code}` : ""}.`;
}
