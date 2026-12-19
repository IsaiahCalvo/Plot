import type { SystemProduct } from "./products.ts";

/**
 * Intercom parts placed as their own Devices, so a typed Model buys the maker's part by name. The IX-MV7-W is the
 * master station staff answer an Aiphone IX door station from: EDC's OWNCS design (blind test 2 job 09) puts
 * ANS-1-01, "IX-MV7-W, Main Office 102 answering station", on a CAT6A home run to the MDF switch (SEC-K01 p.8), and its
 * calculator buys "IX-MV7-W Office answering station". Aiphone IX-MV7-W Data Sheet (aiphone.com, read 2026-11-24):
 * PoE IEEE 802.3af Class 0, 4.32 W; 6-3/4 H x 8-11/16 W x 1-1/4 D in; desk stand or wall; two contact outputs.
 */
export const INTERCOM_PRODUCTS: readonly SystemProduct[] = [
  { id: "aiphone-ix-mv7-w", system: "access", maker: "Aiphone", model: "IX-MV7-W", aliases: ["IX-MV7-B", "IX-MV7-HW", "IX-MV7-HB"], description: "IX Series Video Master Station, 7 in Touchscreen, PoE", poeW: 15.4, source: "Aiphone IX-MV7-W Data Sheet (802.3af Class 0, 4.32 W); EDC OWNCS design SEC-K01 and calculator" },
];
