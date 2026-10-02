# Isaiah's answers, round 2: what changed

Built 2026-10-02 on `claude/gallant-brahmagupta-12ilw6`. Each ruling is also one dated line at the end of `docs/spec/v2/typicals-decisions.md`. The takeoff-derived asks (max run length, range shapes, pathway styles, annotation tools) went to another helper.

## Per ruling

1. **One paper size.** Done. The Project panel has a Paper pick: Arch D (default) or 11x17 for the whole set (`printPaper`, action `setPrintPaper`). The integration branch built the 11x17 writer in parallel (`print-paper.ts`: each Arch D page scaled to fit, 11/24, and centered; the Issue dialog's Paper choice; `plot job issue --paper`). The merge keeps that one writer: the Issue dialog and `plot job issue` start on the set's pick, and an Issue that names no paper prints on it. The title block's Drawing Size reads "11x17". The panel warns that a printed scale no longer measures true. Follow-up: whether the Issue dialog's per-issue choice should stay now that the set has one.
2. **Exit device supply (PS914).** Done as a per-door choice. A Device whose door Typical has a latch-retraction exit device (QEL) shows "Exit supply" in its panel: "Own supply at the door" (default) or "Main lock supply" (`exitSupply` field). With its own supply, the exit device's load leaves the panel's power budget; Off puts it back on the main lock supply. No built-in door Typical has a QEL exit device yet, so the PS914 is not yet drawn in any typical.
3. **Riser floors per Sheet.** Done. `riserFloorSplit` (`riser/riser-pages.ts`): all floors on one Sheet up to eight when they fit; else the fewest Sheets that fit, split evenly, lower Sheets taking the extra floor (7: one Sheet, else 4 + 3; never 6 + 1). Unit tests in `test/riser-floor-split.test.ts`.
4. **Room area.** Done. Room tags print name and number only. The desk still shows the area in the tag and the panel's Area row.
5. **Match line partner.** Done. Pointing a match line at a Sheet draws its partner there, pointing back, in the same undo step, when both Sheets show the same page of the same plan (the cut maps through the two Underlays). Plot adds nothing when the target already points back, shows another plan, or the cut falls outside its Viewport.
6. **Accepted as recommended.** Already so: white bubbles, a dragged tag stays put (a Plot-placed tag can still move when a neighbor moves), a cable with no far end only warns at Issue, the Drawing List cloud, no blank revision columns, the Legend's Typicals table, "Reflects Changes Up To", check prints replacing each other, SE-011's riser look, a blank Ceiling Type until typed. A speaker line lands on a numbered zone once amplifiers have zones (amplifiers have no zones yet). Built: **Device rotation**. A Rotation field (degrees clockwise) turns the symbol on the desk and the PDF; the tag stays upright; copies keep it.
7. **Lock power.** Already AL600ULACM by default (Verkada dry locks, Mercury, AMAG) with the Trove2M2 as Mercury's enclosure. New: a panel Model that names FPO or LifeSafety puts a Mercury panel in the LifeSafety E8M2 with FPO250 and FPO150 supplies, and gives an AMAG panel an FPO lock supply.
8. **Verkada controllers.** Done. 1 door AC12; 2 to 4 AC43; 5 to 8 two AC43s; 9 to 16 AC62. Each TD53 intercom door gets its own AC12 and lands after the shared controllers. The AC43 copies the AC42's ratings until its sheet is in the repo, so it is marked to check.
9. **Wall rack.** Done. Default Middle Atlantic EWR-12-17SD (12U, closed, lockable, 28 x 23.4 x 17.3 in); 18U when the gear needs it. The closet card's new Rack pick: Plot picks, 6U, 12U, 18U, or the existing rack, by others. A rack too small for the gear warns. Fill order was already fiber box, cable manager, patch panel and switch pairs, UPS. The EWR comes only in 8 to 16U, so the 6U and 18U picks name no part number yet.
10. **IDF uplink.** Done. Inside one building: one CAT6 (A1); the riser says "port by owner IT". Between buildings, or past 300 ft when a length is known: N1, now "6 Strand, OM3 Multimode, Armored". Single mode (N2) stays a pick. Backbones carry no length yet, so the 300 ft case waits for one.
11. **PIM cable (added).** Done. One L1 run, not G2 + E2: L1 is now "18AWG – 2C, 22AWG – 1P, Shielded", no part number, printed "18/2 + 22/2 twisted pair, shielded". G2 is gone. C2's review picture and manifest were redrawn. L1 lost its Remee 725936 part number for every L1 run, readers included (G4 still carries it).
12. **BOM maker (added).** Done. A cable with no part number leaves the maker blank, not "Any".

## Looked at

- PDFs from test jobs at 1440-class resolution: a 7-floor riser splits 4 + 3 (C01, C02) with "port by owner IT" under each IDF; the same riser on 11 x 17 sits centered; six Verkada doors land on two AC43s with their batteries; the wall field hangs the 18U Middle Atlantic rack.
- `scripts/answers-round2-look.mjs` (throwaway jobs root, 1440 wide), 6 of 6: Paper pick, title block reads 11 x 17, Rotation field turns the symbol 90°, the closet card's Rack pick.

## For Isaiah

- L1 no longer names Remee 725936 for card readers. Say if readers should keep it; the PIM then needs its own code.
- 6U and 18U racks need part numbers (EWR is 8 to 16U).
- An intercom door gets its own AC12. Say if the TD53 should need no controller at all.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`, after merging the integration branch: 195 files passed, 3 skipped (env-gated); 2321 tests passed, 3 skipped, 0 failed.
- `npm run test:walk`: 97 steps, 0 failures (throwaway jobs root).
- `scripts/answers-round2-look.mjs`: 6 of 6.
