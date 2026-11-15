# Job 75: Plumsted MUA municipal building: Verkada cameras, AL54 wireless locks and a BP32 alarm (ClickUp 86ajd0tzz)

- Job: jobs/Plumsted MUA/ ("Plumsted Municipal Building.plt", "Plumsted Municipal Building Access Control, Intrusion and Video.pdf"). Built Nov 14. 15 Pages, job check passes.
- Originals: 75-plumsted-mua/originals/ (ac-layout.pdf and cam-layout.pdf: System Surveyor exports, July 16, over a phone photo of a printed plan taped to a wall; cam-calc.xlsm Oct 5 and ac-calc.xlsm Sep 28 updates). Work: bg.jpg (the photo), clean.pdf (the photo alone at its spot on the page).
- The final calcs win over the July layouts: 4 CM42 on ACC-MNT-MJBOX-1 (the two CF83-E fisheyes on the layout became CM42s), AC12, 2 AL54-CY-CC-01-26-HW, BP32-HW-NA, BK22-HW, 2 BR33-HW, JL684B#ABA switch, 5-year licenses.
- Built: 4 CM42 (N1, was N22, junction box), AC12 at the office door (ACP-1-01), 2 wireless doors on C1 patched to the AL54, BP32 (I2), BK22 on PoE (I3), 2 BR33 (I1), MDF in the office (guess, field verify) with the JL684B typed. Plan: clean.pdf at about 1" = 16' off a ~260 ft building width, marked NTS; `sheet clean-scan --photo on` took out the shade and tape well.

1. FIXED (bf4c8522, C4) No Verkada wireless lock Typical. C1 is Schlage AD-400 on a PIM400. WORKAROUND: patched the lock row to AL54, rewrote the title, ingress/egress, fire alarm and notes (AL54 setup guide: 8 AA, 915 MHz vLink to a WH32 hub on the AC12 over RS-485, 150 ft, 4 hubs / 16 locks per AC12). Still wrong: the drawing draws the AD-400 (Issue warns), and the panel check asks for a PIM400 gateway on each door's floor (two findings that can't be cleared).
2. FIXED (bf4c8522, M16) Plot has no WH32 hub Block or gateway kind, so the AC12 → WH32 RS-485 cable and the hub's 150 ft reach are not drawn or checked. WORKAROUND: one WH32 added as a hand BOM line.
3. OPEN Wireless doors on an at-door AC12 list no doors on the panel (`panel list` doors: []), because C1 doors hang on a gateway, not a panel.
4. NOTE (design finding) The final calc buys no wireless hub for the AL54s; Verkada needs a WH32 on the AC12 (or an AW33 in place of the AC12). The July layout's BH61 and WH52 receivers are gone too; the BP32 has its own radio for the BR33s and BK22, so that part holds.
5. NOTE The layout is a phone photo with perspective, not to scale. Plot handled it: place, `--nts`, clean-scan. The System Surveyor import (`device import --system-surveyor`) wants the export page itself as the plan; with a clean copy of the photo the marker spots were moved by hand (page point minus the image's offset).
6. FIXED (db07e6a2, --rack none) Plot's MDF came with a 12U rack, patch panel, PDU and cable manager (by others or EDC) for 7 drops; the calc buys only the switch, so the building's own rack is assumed. Left as Plot drew it.

- Re-issued Nov 14 on db07e6a2: `closet wall --rack none` (the calc buys only the switch): switch on the wall, patch panel and UPS hidden, no rack frame, cable manager or PDU. 15 Pages, check passes.

## Fixed in Plot (Nov 14, PR #391)
- Gaps 1 and 2: library C4 (Verkada AL54 wireless lock, no cable, on its hub by vLink) and M16 (Verkada WH32 hub, one L6 to the AC12 reader port, which powers it). The panel check pairs AL54 locks only with WH32 hubs (16 locks a hub, 4 hubs an AC12), the reach circle and lock-distance check use 150 ft, and the "No gateway" message names M16. New swap parts: verkada-al54 and verkada-wh32. On a copy: C4 on the two doors and one WH32 Device (Block GW, Typical M16) cleared the AD-400 and PIM400 warnings. The hand WH32 BOM line can come out.
- Not published, so not claimed: the WH32's terminal names (drawn A, B, +, −) and its draw at 12 VDC. The AL54 draws no trim art yet (Plot has no AL54 stencil).

- Re-issued Nov 14 on bf4c8522: both doors on C4 (AL54), one WH32 GW-1-01 on M16 by the AC12, hand WH32 BOM line removed, C1 deleted. No AD-400/PIM400 left. 16 Pages, check passes. New gap: a job made before PR #394 (and a new one) has no GW Block for the WH32: `block add --name GW --figure gateway --category "Access Control" --typical M16`.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 16 Pages, check passes, no warnings. 3 not re-tested.
