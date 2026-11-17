import type { ElevView, PartSpec, TypicalSpec } from "./types.ts";

/**
 * Parts an elevation or building section draws outside the building: above a
 * section's roof deck, or above a wall view's ceiling (Black Horse Pike, job
 * 169 gap 14: a wall panel antenna at 15 ft on a section whose roof sat at
 * 11 ft printed outside the building, and no check said so). Gear on the roof
 * stands on a mast the view draws (a donor antenna, a radio and its surge
 * protector, M7 to M9), so a view with a mast may put outdoor parts above the
 * roof. An indoor antenna, a splitter or tap, an amplifier or a ceiling part
 * never goes there, mast or not, and an indoor antenna never sits in the
 * space over the finished ceiling either. Words for the checker, plain.
 */

/** Kinds that are inside the building whatever the view draws. */
const INDOOR = new Set(["serverAntenna", "splitter", "amplifier"]);

const feet = (inches: number): string => {
  const whole = Math.round(inches);
  const ft = Math.floor(whole / 12);
  return `${ft}'-${whole - ft * 12}"`;
};

const indoor = (part: PartSpec): boolean => INDOOR.has(part.kind) || part.slot === "ceiling" || part.slot === "aboveCeiling" || part.mount.ref === "ceiling" || part.role === "enclosure" || part.art === "backboard";
const isMast = (part: PartSpec): boolean => part.art === "mast" || part.kind === "mountKit";

function viewWarnings(view: ElevView, parts: readonly PartSpec[], aff: Readonly<Record<string, number>>): string[] {
  if (view.mount === "pole") return [];
  const own = view.parts.map((id) => parts.find((part) => part.id === id)).filter((part): part is PartSpec => !!part);
  const mast = own.some(isMast);
  const section = view.mount === "section" && view.roofIn !== undefined;
  const top = section ? view.roofIn! : view.ceilingIn;
  const out: string[] = [];
  for (const part of own) {
    if (isMast(part)) continue;
    const centre = aff[part.id] ?? part.mount.heightIn;
    const bottom = centre - part.size.h / 2;
    const where = `"${view.caption}"`;
    if (bottom >= top && (!mast || indoor(part))) {
      const line = section ? `its roof at ${feet(top)}` : `its ceiling at ${feet(top)}`;
      out.push(`${part.id} (${part.label}) is at ${feet(centre)} on ${where}, above ${line}, so it draws outside the building. Lower the part's mounting height or raise the view's ${section ? "roofIn" : "ceilingIn"}.`);
    } else if (section && bottom >= view.ceilingIn && part.kind === "serverAntenna") {
      out.push(`${part.id} (${part.label}) is at ${feet(centre)} on ${where}, above the finished ceiling at ${feet(view.ceilingIn)}. An indoor antenna hangs in the room: lower it or raise the view's ceilingIn.`);
    }
  }
  return out;
}

/** Every part drawn outside the building on the spec's elevation views, given the resolved heights. */
export function outsideBuilding(spec: TypicalSpec, aff: Readonly<Record<string, number>>): string[] {
  if (spec.context.kind !== "elev") return [];
  return spec.context.views.flatMap((view) => viewWarnings(view, spec.parts, aff));
}
