// Network typicals in the review set (review.mjs), sources in
// docs/ui/build-v3/typical-gen/network-typicals.md. The wall AP (W2) is SE-011
// K2A with only the device swapped, so it stands beside that column, anchored
// on the title's middle. The rest have no Schneider page of their own and are
// reviewed whole.

/** Review job key to network typical code. Keys never look like "S1" or "V1": review.mjs's AV-only run drops those. */
export const NET_JOBS = { "lib-j1": "J1", "lib-j2": "J2", "lib-j3": "J3", "lib-w1": "W1", "lib-w2": "W2", "lib-w3": "W3", "lib-w4": "W4", "lib-u1": "U1", "lib-u2": "U2" };

export const NET_REVIEW = [
  {
    pdf: "se011", page: 78, job: "lib-w2", name: "lib-w2-ap-wall", title: "Network Type W2 (HPE Aruba AP-635 on a wall) beside Rock Center K2A",
    rect: [720, 22, 1062, 782], s: [891.0, 34.39], ours: { tag: "title", at: "anchor" },
    changed: "EDC library typical: SE-011 SEC-K02 K2A with only the device swapped. The Aiphone IX-DV substation becomes the HPE Aruba AP-635 (front and side, on its AP-MNT-E flat mount, named in the key line); its words (key, wiring box, label W-yy-zz) follow. Wall, 4\" junction box, 3/4\" conduit, telecom outlet, A1 home run and CAT6 patch cord are Schneider's. The dimension reads 10'-0\", the wall AP's default height (Isaiah, 2026-10-02), in place of his 4'-11\".",
    justified: ["The AP's art is HPE's own Visio look when the vendor art is loaded, else an outline drawn from HPE's published 8.66 x 8.66 x 2.01 in.", "The note points at the Patching Schedule, not the Intercom Schedule (SEC-K01)."],
  },
];

const NONE = "No Schneider set draws this detail; see network-typicals.md.";
export const NET_PLOT_ONLY = [
  { job: "lib-j1", name: "lib-j1-outlet-wall", title: "Network Type J1 (wall data outlet, 2 jacks)", changed: "Generated: front view at 18\" AFF, enlarged section with 4\" square box, single-gang mud ring, Leviton QuickPort plate and jacks, conduit to above the ceiling, patch cord; N1-style wiring, one A1 home run per jack to the patch panel in the IDF.", justified: [NONE] },
  { job: "lib-j2", name: "lib-j2-outlet-wall-4", title: "Network Type J2 (wall data outlet, 4 jacks)", changed: "J1 with four jacks and four home runs (DOA to DOD).", justified: [NONE] },
  { job: "lib-j3", name: "lib-j3-outlet-ceiling", title: "Network Type J3 (ceiling data outlet, 1 jack)", changed: "Generated: enlarged gypsum ceiling section, box above, mud ring through the board, plate and jack, patch cord to the ceiling device.", justified: [NONE] },
  { job: "lib-w1", name: "lib-w1-ap-ceiling", title: "Network Type W1 (HPE Aruba AP-635, ceiling grid and hard lid, CAT6)", changed: "Generated in SE-011 N1's way: slab, J-hooked cable, telecom outlet, patch cord, words on leaders. Grid: AP on the T-bar by its rail adapter, outlet box above the tile. Hard lid: AP on its flat mount over a 4\" box with a mud ring. Wiring is N1's.", justified: ["No Schneider page hangs a device under a lay-in tile; N1's recessed dome is not how an AP mounts."] },
  { job: "lib-w3", name: "lib-w3-ap-ceiling-6a", title: "Network Type W3 (W1 on CAT6A, A4)", changed: "W1 with the home run on A4 and a CAT6A patch cord.", justified: [NONE] },
  { job: "lib-w4", name: "lib-w4-ap-wall-6a", title: "Network Type W4 (W2 on CAT6A, A4)", changed: "W2 with the cable code A4 and a CAT6A patch cord (bound words on K2A).", justified: ["A4 is CAT6A (cable-codes.md)."] },
  { job: "lib-u1", name: "lib-u1-rack-2post", title: "Network Type U1 (IDF rack, two-post)", changed: "Generated in SE-014's rack style: units numbered on the rail, items as labeled bars with key bubbles, sandwiched switches, fiber enclosure, managers, PDU and UPS; current table.", justified: ["SE-014's two-post racks (SE-T-G02) hold no UPS or PDU; this follows the rack decisions doc instead of one page."] },
  { job: "lib-u2", name: "lib-u2-rack-4post", title: "Network Type U2 (IDF rack, four-post)", changed: "U1 on APC's AR203A four-post frame, no vertical managers.", justified: [NONE] },
];
