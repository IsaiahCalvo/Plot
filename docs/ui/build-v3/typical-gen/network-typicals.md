# Network typicals: data outlets, Wi-Fi access points, IDF racks (J, W, U)

Built 2026-10-02. ClickUp gap 7 (`docs/reference/edc-project-gaps.md`): every EDC job ends at an IDF PoE switch, and phone and Wi-Fi jobs need outlets and APs. Plot had no data-outlet, AP or rack typical. These are library typicals of a new kind, **Network** (section D, as 550 Madison's SEC-D01 "Network Details"; a job that already has them in T keeps them there), families J, W and U.

| Code | Library id | What | How it is built |
|---|---|---|---|
| J1 | `lib-net-j1` | Wall data outlet, 2 jacks, A1 | Generated: front view (1:24, 18" AFF to center) and enlarged section (1:4): 4" square box 2-1/8" deep, single-gang mud ring 5/8", Leviton QuickPort plate, jacks, 3/4" conduit to above the ceiling, patch cord to the user's device. Wiring: SE-011 N1's, one home run per jack (`DOA-yy-zz`, `DOB-yy-zz`) "To Patch Panel in IDF" |
| J2 | `lib-net-j2` | Wall data outlet, 4 jacks | J1 with four jacks and four home runs |
| J3 | `lib-net-j3` | Ceiling data outlet, 1 jack | Generated: enlarged gypsum ceiling section, box above, ring through the board, plate and jack facing down, patch cord to the ceiling device (by others) |
| W1 | `lib-net-w1` | HPE Aruba AP-635 on the ceiling, grid and hard lid, A1 | Generated in N1's way (slab, J-hooked cable, outlet, patch cord, words on leaders). Grid: AP on the T-bar by its rail mount (AP-MNT-B, 15/16"; AP-MNT-A for 9/16"), outlet box above the tile, cord through the tile. Hard lid: AP on its flat mount (AP-MNT-E) over a 4" box with a mud ring. Wiring: N1's |
| W2 | `lib-net-w2` | The AP on a wall, A1 | **SE-011 K2A (SEC-K02, page 78) one to one, only the device swapped**: the Aiphone IX-DV becomes the AP (front and side views, mount in its key line "w/ AP-MNT-E Mount", as SE-011 O1 writes "w/Axis TF1901 Swivel Mount") |
| W3, W4 | `lib-net-w3`, `lib-net-w4` | W1 and W2 on CAT6A | Home run code A4, "CAT6A Patch Cord" (Isaiah: Wi-Fi is sometimes on CAT6A) |
| U1 | `lib-net-u1` | IDF rack, two-post (Panduit R2P, 45U) | Generated in SE-014's rack style (SE-T-G01 to G05): units numbered on the rail, items as labeled bars with key bubbles; fiber enclosure, managers, 48-port PoE switches sandwiched between 24-port panels, a CAT6A panel for APs, PDU, UPS; vertical managers each side; current table |
| U2 | `lib-net-u2` | IDF rack, four-post (APC AR203A, 44U) | U1's contents on the four-post frame, no vertical managers |

Code: `src/document/typical-gen/presets/net-*.ts` (parts, outlets, APs, racks, index), views `net-view.ts`, `net-section.ts`, `net-wall.ts`, `net-ceiling-outlet.ts`, `net-rack.ts`, `net-current.ts`, column `net-detail.ts`, multi-jack wiring `net-wiring.ts`, art `symbols/network-art.ts`. Lifted scene `scenes/rc-k2a.ts` from `scripts/typical-gen/scene-regions/net.json`. Library rows `src/document/typicals-builtin-network.ts`. Test `test/network-typicals.test.ts`; the circuit test runs all nine (group "Network"). Review: `review/lib-*` listed in `review/manifest.json` from `scripts/typical-gen/review-network.mjs`; W2 stands beside the K2A column. App walk: `scripts/network-walk.mjs`.

## The Schneider check

Every page of the Rock Center sets was searched (PyMuPDF text) for access point, WAP, data outlet, telecom outlet, faceplate, mud ring.

- **"RCH - Guest Room Data Outlet Shop Drawings"** has no outlet detail of its own: its floor plans tag outlets `XX.YY.ZZ` and point each at the architect's room sheets (A-700 to A-720). So J1 to J3 are generated.
- **SE-011** shows a telecom outlet only inside other details: N1 (camera), K1 ("Wall Data Outlet" under a desk station), K2 and K2A (outlet in a 4" junction box behind a wall device), M4 (Zigbee gateway with a telecom outlet above the ceiling). **K2A is a network device on a wall over a box with its outlet**, so the wall AP copies it. No page hangs a device under a lay-in tile; N1's recessed dome and M4's gateway lying on the tile are not how an AP mounts, so W1 is generated with N1's construction and wiring.
- **"RCH - Telecom Rooms and Rack Elevations" (SE-014)**: SE-T-G01, G03 and G05 are 40U wall-mount racks with Schneider's sandwich note; SE-T-G02 has three 45U two-post racks (Chatsworth 46353-703, one with a UPS, none with a PDU) and a four-post headend cabinet. No single page holds a two-post or four-post rack with switches, fiber, PDU and UPS, so U1 and U2 are generated in his style and follow `docs/spec/v2/wall-fields-and-racks-decisions.md` (labeled bars, real sizes, scale None with a height dimension, by EDC or by others, current table, 24-port panels around 48-port switches).

## Vendor looks

The makers' own Visio art (`docs/ui/build-v3/stencils/vendor-import.md`) loads at run time from `PLOT_VENDOR_ART`; none of it is in the repo. A part names it as `vendor:<maker>/<model>:<view>|<fallback>` (`symbols/network-art.ts`). With the bundle loaded: the AP-635's face on W2's front view (W1's sections show the AP from the side, which HPE does not publish, so it is drawn), the Leviton 41080 plate in J1's front view, and every rack item's face in its bar (Panduit CPP24FMWBLY, NM2, PR2VD06; Leviton 5R1UD-S12; Aruba JL675A; APC AR203A), its name moving beside the rack on a leader. Without it: outlines drawn from the published sizes (AP-635 8.66 x 8.66 x 2.01 in; Leviton plate 2.78 x 4.54 in) and plain labeled bars. APC publishes no Visio art for its UPS or PDU, so those stay bars either way. The review renders are made without the bundle.

## Circuit roles

| Part | Terminal | Role |
|---|---|---|
| AP-635 | E0 (PoE), E1 | data (PoE counts as power over the A1 or A4 run) |
| Telecom outlet, jacks | Jack | data |
| User / ceiling device (by others) | RJ45 | data |
| Patch panel | Port 1, Port 24 | data |
| Fiber enclosure | LC | data |
| PoE switch (JL675A) | 1, 48, 49 (SFP+) | data |
| PoE switch | AC inlet | mains |
| PDU (AP9562) | input cord, outlets | mains |
| UPS (SMX2000LVUS) | input cord, output | mains |

All nine pass the circuit checker with no exceptions. Rack power is drawn as cords that join two named ports (UPS output to PDU input, PDU outlets to switch inlets); the checker leaves mains out of its DC tests.

## Checks

- Circuit checker: all nine pass with no exceptions (`test/network-typicals.test.ts` and the library loop in `test/circuit/builtin-circuits.test.ts`); every terminal has a role.
- Generator: no wire crossings, no height conflicts on the outlets and APs; every drawing is finite.
- App walk (`scripts/network-walk.mjs`, throwaway `PLOT_JOBS_ROOT`, vendor art loaded, 19 of 19 pass): W1, W2, J1 and U1 copied in from the library; each wiring dialog says no shorts, unpowered devices, open wires or wrong polarity. W1 on WAP-1-01, W2 on WAP-1-02, J1 on WAP-1-03, U1 on ACP-1-01: the bubbles read A1/W1, A1/W2, A1/J1 and N1,A1,A4/U1, and Plot made Network Details sheets T01 and T02 holding all four. On a 390 px phone the W2 wiring dialog fits and its check passes.
- Fixed by the audit (`audit/network-audit.md`): the app never loaded the vendor art, so rack bars stayed plain; it now loads it at boot and redraws. Known: W1's two sections make a wide column that prints small on a two-column sheet.

## Sources (fetched or read 2026-10-02, not in the repo)

- Schneider: SE-011 Rev2 p.78 (K1, K2, K2A), p.89 (M4), p.95 (N1); RCH Guest Room Data Outlet Shop Drawings Rev0 pp.3-17; RCH Telecom Rooms and Rack Elevations Rev1 pp.12-16 (SE-T-G01 to G05).
- HPE Aruba AP-635 size, PoE class and ports: `docs/reference/products/hpe-aruba.md` (HPE 630 series data sheet excerpt, Macnica sheet).
- Aruba mount kits: HPE's AP Accessories Guide (Ingram copy, read 2026-10-02): AP-MNT-A to E are "designed for the AP-5xx and future APs" (B: 15/16" T-rail, R3J16A; A: 9/16", R3J15A; E: flat surface drilled for 1- and 2-gang boxes, R3J19A); the AP-220-MNT kits are for the AP-1xx, 2xx and 3xx only. The first build used AP-220-MNT-C1 and -W1; the audit (`audit/network-audit.md`) moved W1 to W4 onto AP-MNT-B and AP-MNT-E.
- Leviton QuickPort 41080 plates, eXtreme 61110-RW6 and Atlas-X1 6AUJK-RW6 jacks; Panduit Mini-Com CPP24FMWBLY, CJ688TGBL, CJ6X88TGBL, NM2, PR2VD06, R2P; Aruba CX 6100 JL675A; Leviton 5R1UD-S12; APC AR203A, AP9562, SMX2000LVUS: the vendor art bundles' model lists and the vendor-import survey; SMX2000LVUS is Schneider's own UPS on SE-T-G01.
- Switch current: 3.5 A each, estimated from the JL675A's 370 W PoE budget plus about 50 W for the switch at 120 V; HPE's own maximum input figure was not read.

## Questions for Isaiah

1. I recommend a new Network kind with the letters J for data outlets, W for access points and U for racks, since every Schneider letter is already a door, camera, intercom or paging family.
2. I recommend the wall AP keep Schneider's K2A height of 4'-11" to its top only as the copy, and that you tell me EDC's real wall AP height so I can set it.
3. I recommend HPE Aruba's AP-635 as the default AP, and swapping the part number per job for the AP-735 or another model.
4. Settled by the audit: the AP-635 takes HPE's AP-MNT family (AP-MNT-B on a 15/16" grid, AP-MNT-A on 9/16", AP-MNT-E on a box or flat surface).
5. I recommend 18" to center as the default wall outlet height, with the architect's elevations winning when they differ.
6. I recommend Leviton QuickPort plates and jacks as the default, and swapping to Panduit Mini-Com when the job's patch panels are Panduit.
7. I recommend each jack getting its own label with a letter (DOA-yy-zz, DOB-yy-zz), so the two ends of each cable match.
8. I recommend the two-post rack as the default IDF rack, with the four-post for closets that hold servers or a deep UPS.
9. I recommend keeping Schneider's sandwich rule (48-port switch between two 24-port panels) and a separate CAT6A panel for the APs.
10. I recommend leaving the UPS and PDU as plain labeled bars, since APC publishes no Visio art for them.
11. I recommend you confirm the 3.5 A per 48-port PoE switch, or give me the number EDC uses, since I estimated it from the PoE budget.
12. I recommend W3 and W4 (CAT6A APs) as their own typicals rather than a cable switch on W1 and W2, so the bubble and the drawing always agree.
