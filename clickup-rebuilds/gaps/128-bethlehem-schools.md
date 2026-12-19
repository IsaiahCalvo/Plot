# Job 128: Bethlehem Township School District, Ethel Hoppock MS + Conley School, Brivo access control and Aiphone JP intercoms (ClickUp 86ajf5duc)

- Job: jobs/Bethlehem Township Schools/. Built Nov 14 on 3f22cebe plan-less from the only file on the task: the district's scope-of-work email (4 scanned pages, turned sideways, with a pen note that the old Vanderbilt controllers all get changed out). No plans, calculator or photos. 16 Pages, job check passes.
- Built: two office closets (one per school, network by others). Hoppock: new vestibule exterior door (A1: Brivo reader, electric latch retraction panic + harness + supply by the door vendor), existing vestibule interior pair (A2: HES 9400 strike, mullion connector by bom add), 2 existing maglock doors moved to Brivo (B1: new reader, existing maglock/REX/button), Aiphone JP-DVF door station + JP-4MED master (A3, from library A12 relay-to-panel). Conley: 3 new vestibule doors on A1, staff door to office on A2 with HES 5200C, 4 existing doors on B1 (guess: the scope's "8 total doors, new and existing"), JP intercom, 2 office release buttons. Brivo kits, door board, cloud subscription (12 doors) by bom add. Lengths typed (guesses).
- No calculator on the task to compare against.

1. FIXED (Nov 14: Brivo ACS6100 panel family. `panel set --model "Brivo ACS6100"` draws and buys the B-ACS6000-MBE main board, a B-ACS6100-DB per two more readers, the regular or large chassis by board count, its B-ACS6100-PSB supply and 14 Ah battery, an Altronix AL600 beside it for locks, with Brivo port words on the terminations. Terminal names and board draw are unconfirmed) GAP No Brivo panel. `panel set --model` takes only Verkada/Mercury/MonitorCast/LENS; "Brivo ACS6100" warns "Model unknown" and Plot draws and BUYS a Mercury LP1502 + MR52 in a Trove2M2 with an AL400ULPD8 board supply. `gear set` refuses the ACP box ("a Device on the plan"). Brivo ACS6100 main board + door boards (2 readers each, kit with enclosure and supply) needs a catalog family.
2. GAP No Brivo reader part (tri-technology Smart Reader) or Brivo cloud subscription license rule; typed by hand (part numbers guessed: BRV-SR-TRI, BAC-STD-DOOR).
3. WARNING FIXED (d635e3f9: `typical swap-part <job> <code> <key> --as "<maker> <part>"` keeps the drawn part's art and terminals under the typed name, so the row and drawing agree and Issue stops warning; the warning now names this fix.) JP 2-wire cabling still not modelled. GAP No Aiphone JP library parts. Patching library A12's rows to JP-DVF / JP-4MED / PS-2420UL leaves the wiring drawing on the ButterflyMX intercom (Issue warns). JP is 2-wire to its master (871802), not CAT6 to a switch: Plot still runs A1 CAT6 + F1 power to each door station.
4. FIXED (488cc13e: I01 Lock Type, H02 NC/NO and the Issue check read the Typical's rows, so a lock row patched to "Electric Latch Retraction Panic, fail-secure" makes the door Fail Secure). GAP Electric latch retraction panic by the door vendor: patching A1's mortise row to a fail-secure EL panic keeps the Typical "Fail Safe", so L01 prints "fail-safe lock allows free ingress" beside wording that says fail-secure (Issue warns). An EL panic / electrified trim lock kind would fix it.
5. FIXED (already on the current build: a by-others network buys no patch panel; this job was built on an older commit) GAP A closet with network by others (`--contents "SW (By Others)"`) still buys a patch panel and cable manager and draws a rack, PDU and UPS; hid them by hand for an office-wall panel.
6. GAP No mullion connector / electrified mullion part for a pair with a center post; bom add.
7. NOTE Plan-less, two schools on one Floor 1 (no Sheet per site without a plan). Door names had to carry the school ("Hoppock Existing Door 1") to keep the schedules apart.

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (16 Pages). Open items tested again:
- 2 still (Brivo boards exist since 85adaf4e, but no Brivo reader part or door subscription rule).
- 3 still: issue still warns A3 draws the ButterflyMX intercom.
- 4 still: issue still warns A1 says fail secure while the Typical is fail safe.
- 6 still (no mullion part).

## Lead thread, Nov 15 (b186e717)
- 2 PARTLY FIXED: the Brivo tri-technology Smart Readers are library parts, B-BSPS-V2-B (single gang) and B-BSPM-V2-B (mullion), 100-190 mA at 5-24 VDC, OSDP (Brivo Smart Readers data sheet). On this job: `typical swap-part <job> A1 <reader key> --part brivo-bsps-v2`. The guessed BRV-SR-TRI is not a Brivo number. Still open: the Brivo door subscription rule (no published SKU found).
- 6 still open (no mullion part).


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 2 FIXED and applied: A1, A2, B1 reader rows swapped to brivo-bsps-v2 (BOM B-BSPS-V2-B x4, x2, x6).
- 3 FIXED and applied: A3 key 1 --as "Aiphone JP-DVF"; warning gone.
- 4 still (design finding): fail-secure ELR panic doors with Unlock on FA Yes warn. 6 still. 16 Pages, check passes.

128-6 LEFT AS A BOM ROW (Polish thread, Nov 15): a removable or electrified mullion is Div 08 door hardware from the door vendor, and no source on the task names a model, so no catalog part was guessed. `bom add` stays the way to list it.

FIXED 128-2 in part (Polish thread, Nov 15): a Brivo ACS6100 panel's reader doors each buy one "Brivo Access Door" line (maker Brivo, "Brivo Access Cloud Subscription, per Door (term and tier per Brivo quote)") in the BOM's Licenses. Brivo publishes no dealer part number, so the row names it in words (guess; replace with the quote's SKU via `schedule licenses --part "Brivo Access Door=<SKU>"`). A typed Brivo subscription row under Other Items (this job's BAC-STD-DOOR) stands and Plot adds none, so this job does not double. Brivo reader part: still open, no published SKU found to trust; the typed BRV-SR-TRI rows stay.
- Correction (Polish thread, Nov 15): the line above saying the Brivo reader part is still open is wrong. B-BSPS-V2-B and B-BSPM-V2-B are library parts since b186e717 (see above). With the door subscription line, 128-2 is FIXED; only the subscription's dealer SKU stays a guess.
