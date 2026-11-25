import type { FiberBackbone, FiberMode } from "./fiber-backbone.ts";

/**
 * What one new fiber backbone cable buys at its two ends, inside the Leviton Opt-X UHDX 1RU enclosure (5R1UD-S12) Plot
 * hangs in each closet's rack. One line per kind, with its count for the cable.
 *
 * - Connectors: one a strand at each end, every strand terminated (EDC's Fiber Optic Calculator, row 80:
 *   runs x strands terminated x 2). Leviton FASTCAM pre-polished (Leviton spec 49991): SC 49991-LSC (OM3/4) or 49991-SSC
 *   (OS2); LC 49991-LLC or 49991-SLC.
 * - Adapter panels sized to the strands, one set at each end. Six strands or fewer take a 6-fiber duplex SC plate
 *   (Leviton HDX spec 5FUHD-xxx: 5FUHD-6QC OM3/4, 5FUHD-6LC OS2; Leviton makes no 6-fiber LC HDX plate). EDC's calculators
 *   price exactly that: "6 position SC connector panel" with SC connectors (Linde Keasbey 7/31/25 rows 77 and 80, a
 *   6-strand run; Trenton McKnight 2026 row 77). More strands take 12-fiber LC plates, one per 12 strands (5FUHD-SQL OM3/4,
 *   5FUHD-SLL OS2), LC as Trenton's scope and BOM tab say (job 172 gap 2).
 * - Patch cords: one duplex cord at each end, panel to switch, 3 m (Linde calc D45:D47, two SC-SC 3 m for one run; its
 *   layout notes "6' LC to LC patch to be provided" at each IDF). The switch's optic is LC, so an SC panel takes an SC to LC
 *   cord. Leviton Economy cords: OM3 5LDCL-M03 (SC-LC), 5LDLC-M03 (LC-LC); OS2 UPDCL-S03, UPDLC-S03.
 * - Test: every strand certified from both ends (calc row 43, "Do you want strands to be Certified? Yes", both jobs).
 */

export type FiberPart = { readonly item: string; readonly maker: string; readonly model: string; readonly description: string; readonly qty: number };

/** Six strands or fewer fit one 6-fiber SC plate; more go on 12-fiber LC plates. */
export const SC_PLATE_MAX_STRANDS = 6;

const CONNECTOR: Record<"SC" | "LC", Record<FiberMode, string>> = {
  SC: { Multimode: "49991-LSC", "Single Mode": "49991-SSC" },
  LC: { Multimode: "49991-LLC", "Single Mode": "49991-SLC" },
};
const PLATE: Record<"SC" | "LC", Record<FiberMode, string>> = {
  SC: { Multimode: "5FUHD-6QC", "Single Mode": "5FUHD-6LC" },
  LC: { Multimode: "5FUHD-SQL", "Single Mode": "5FUHD-SLL" },
};
const CORD: Record<"SC" | "LC", Record<FiberMode, string>> = {
  SC: { Multimode: "5LDCL-M03", "Single Mode": "UPDCL-S03" },
  LC: { Multimode: "5LDLC-M03", "Single Mode": "UPDLC-S03" },
};

/** The connector a backbone of this many strands ends in. */
export function fiberConnector(strands: number): "SC" | "LC" {
  return strands <= SC_PLATE_MAX_STRANDS ? "SC" : "LC";
}

export function fiberEndParts(fiber: Pick<FiberBackbone, "strands" | "mode" | "count">): FiberPart[] {
  const plug = fiberConnector(fiber.strands);
  const fibersAPlate = plug === "SC" ? 6 : 12;
  const plates = Math.ceil(fiber.strands / fibersAPlate);
  const ends = 2 * fiber.count;
  const sleeve = fiber.mode === "Single Mode" ? "OS2" : "OM3/OM4";
  return [
    { item: "Fiber Connector", maker: "Leviton", model: CONNECTOR[plug][fiber.mode], description: `${plug} Connector, ${fiber.mode}`, qty: fiber.strands * ends },
    {
      item: "Fiber Adapter Panel",
      maker: "Leviton",
      model: PLATE[plug][fiber.mode],
      description: plug === "SC" ? `SC Duplex Adapter Panel, 6 Fiber, ${fiber.mode}` : `LC Duplex Adapter Panel, 12 Fiber, ${fiber.mode}`,
      qty: plates * ends,
    },
    { item: "Fiber Patch Cord", maker: "Leviton", model: CORD[plug][fiber.mode], description: `Duplex Patch Cord, ${plug} to LC, ${sleeve === "OS2" ? "OS2 Single Mode" : "OM3 Multimode"}, 3 m`, qty: ends },
    { item: "Fiber Test", maker: "Installer", model: "Service", description: `Certify each of the ${fiber.strands} strands from both ends, with printed results`, qty: fiber.count },
  ];
}
