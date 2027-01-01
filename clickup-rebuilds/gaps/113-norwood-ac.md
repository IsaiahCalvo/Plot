# Job 113: Norwood Public School access control and lockdown redesign, Verkada (ClickUp 86ajzwhp7)

- Job: jobs/Norwood AC/ ("Access Control and Lockdown Updates.pdf"). Built Nov 14 on 3f22cebe from EDC's one-page Verkada design (rev A, 8-17-2026) and the AC calculator V2.0 (27 doors). Plan = the architect's ground floor picture (stored upside down, flipped, cropped, colour marks whitened; work/clean.py), scale from its 1"=20' note. 40 Devices, 17 Pages, job check passes.
- Built: 14 existing AC doors (EXT-1..14) on job Typical A1 (existing reader, contact, lock and wiring reused; cable types XL1/XL3/XL4 added as existing), GTa ADA-operator door A2 (AD34, existing strike, 2 GRI 4460A, operator signal through the AC42), MPR 051a A3 (AD34, HES 1500C rim strike, 2 x 4460A), 8 NDEB doors C1, gym 017a/017b AD-400-993S C2, cafeteria 101a AD-400-993M C3, 4 ENGAGE hubs M1 and 2 PIM hubs M2 (Verkada ACCX hubs on L6 RS-485). Panels: Mail Room 2 x AC42 + AC12 (GWE bus), Server Room 2 x AC42, near Room 44 AC42 + AC12 (PIM bus). Door IDs from the photo captions.
- Calculator compare: AC42 5, AC12 2, ACCX-HUB-GWE 4, ACCX-HUB-PIM 2, LIC-AC-3Y-CAP 27, AD34 2, 4460A 4, NDEB 8, AD-400-993S 2, AD-400-993M 1, AL175UL 2 (by bom add) all match. Plot buys 5 ACC-BAT-4AH (one per AC42) where the calc has 4. L6 hub cable 1,065 ft vs the calc's 4 x 250 ft. The design legend says (4) AC42 while its notes and the calc say 5.

1. PARTLY FIXED (lead thread, Nov 14: a part whose words name no maker or model takes them from its product, so a hub drawn as "Verkada ACCX-HUB-GWE" prints Verkada / ACCX-HUB-GWE. The hub Typicals and Blocks are still open) No library Typical for Verkada's own wireless hubs (ACCX-HUB-GWE, ACCX-HUB-PIM on an AC12 RS-485 bus), and no Block for a hub or gateway: `block add` GWE and PIM first, specs adapted from job 20's Schlage GWE / PIM400. The hub Device row printed TBD maker and part until patched; a productId like "Verkada ACCX-HUB-GWE" should fill them.
2. GAP Hub power is not budgeted: the AC12 has no supply slot (`panel supply` says none to change), so the 12 VDC for 4 GWEs or 2 PIMs has no source; EDC buys an AL175UL per hub closet. Added by `bom add`.
3. GAP Wireless doors are not tied to their hub or panel: NDEB / AD-400 doors carry no hub, so the riser and panel pages cannot show "8 doors on GWE-1..4 via AC12 ACP-1-03" or check the AC12's wireless door count (Verkada: 16 per hub bus).
4. GAP Existing doors rehomed to a new panel need a whole set of existing cable types: a per-Device "reuse wiring" choice (or per-Typical cable existing) would do it. The A1 Device row prints "owner furnished, EDC installs", which reads wrong for reused hardware.
5. FIXED (lead thread, Nov 14: the by-others UPS, PDU, patch panel and cable manager in a closet on the owner's network no longer list; with rack none the drawn patch panel is not bought either) Closets with network by others and rack none still buy patch panels and list a by-others Aruba switch and UPS (same as 111 gap 3); the AC job has no network gear.
6. FIXED (lead thread, Nov 14: a part's qty in a wiring file keys its row's count on `typical new`, and `typical wiring` now carries a count the file changed onto a row typed over too. The lock's built-in DPS row is now keyed but not bought, Nov 14) A part `qty` in a wiring spec is ignored (two contacts per pair door needed `--patch` qty 2), and a lock's built-in DPS from a copied spec prints as its own TBD row.
7. GAP ADA operator intercept has no part or cable: the operator is a by-others part on an L3 pair to an aux relay (L3 is the contact cable type). No relay-output cable code or operator Typical.
8. GAP Battery rule: one ACC-BAT-4AH per AC42 (5) vs EDC's 4; worth a rule check (which AC42 runs on the closet UPS).
9. NOTE Plot's L1/L3/L4 cut lengths (105/145/105 ft) for the two wired doors vs EDC's one 250 ft AC composite; Plot has the L composite code but library A8 uses separate cables.
10. NOTE Design gives Server Room "7 doors" and the 14 EXT doors split 4/7/4 = 15; I split 4/6/4 by location (EXT-13 to the Server Room).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 17 Pages, check passes.
- Still warns "No back box" for GWE-1-01..04, PIM-1-01 and one more.
- 2, 3 still: hubs have no power budget and no door-to-hub tie.
- 4, 7, 8 not re-tested.

## Lead thread, Nov 15 (f0f0759d, 44cdbc82)
- 1 FIXED: library M17 (Verkada ACCX-HUB-GWE) and M18 (Verkada ACCX-HUB-PIM), keyed on a single gang box / surface NEMA 4, so no "No back box". Plot reads both as their own gateways (5 locks / 30 ft and 16 locks / 200 ft). To clear this job's warning, retype the hubs: `typical new <job> --kind misc --from-library M17` (and M18), then `block typical` / `device set --typical`.
- 2 FIXED: two or more Verkada hubs on one panel (Panel field, else home closet) buy an Altronix AL175ULX for the hubs past the first, one per 1.75 A (Verkada: never daisy-chain power from a door port). A typed AL175 line stands instead, so this job's `bom add` AL175UL rows still win.
- 3 FIXED: the wireless doors already name their hub in Access Control Board (GWE-1-01..04, PIM-1-01/02) and the panel. The AC12s read as "at the door" (Termination Location "Mail Room"); a placed AC12 he sent to a closet by hand with no door in its Location now hangs in that closet, so the hub doors terminate in "IDF ACS 1 (Mail Room)".

## Re-check Nov 15 on lead b52bfc5c (rebuild thread)
- Hubs retyped: GWE-1-01..04 to library M17, PIM-1-01/02 to library M18 (blocks too), old M1/M2 deleted, renumbered (now M1 = ACCX-HUB-GWE, M2 = ACCX-HUB-PIM). "No back box" gone. 16 Pages, check passes; only warning is the existing-closet-walls note.
- 2 FIXED and confirmed: with the hand AL175UL row (bi1) removed, Plot buys 2 Altronix AL175ULX ("hubs past the first on each panel's bus"), matching the calc's 2 (calc names AL175UL). bi1 left removed.
- 3 FIXED and confirmed: both AC12s (ACP-1-03, ACP-1-07) and their hubs home to IDF ACS 1 / IDF ACS 3; hub doors terminate in "IDF ACS 1 (Mail Room)".
- 4, 7, 8 not re-tested.
