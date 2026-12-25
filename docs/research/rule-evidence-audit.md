# Rule evidence audit

Read 2026-11-16. The owner's rule: Plot's defaults come from what Eastern DataComm or Schneider do on real jobs, or from the maker's documents.

**What I read:** the commits on `claude/gallant-brahmagupta-12ilw6` since 2026-11-01 whose message says rebuild gap, hub job or ClickUp; the KAL-621 to KAL-633 commits on `claude/kal-621-hand-fix-causes`; and the hf-* branches. hf-panel, hf-closet, hf-device and hf-riser are already merged into kal-621. hf-licence is read from its own branch. I also used the gap logs in `clickup-rebuilds/gaps/` and the code comments that cite them. Pure bug fixes, new library parts drawn from a maker's datasheet, and command-line conveniences are left out.

**Marks:**
- EVIDENCED: two or more EDC jobs or calcs, a Schneider set, or the maker's own document.
- ONE JOB ONLY: built from a single job, which may not be EDC's norm.
- NO EVIDENCE: our own pick.

## Fix or ask first

### Not backed by any job or maker document (NO EVIDENCE), or contradicted by the jobs

| Rule | What the evidence says | Plain fix or question |
| --- | --- | --- |
| Licence term defaults to 3 years (`license-years.ts`, "EDC's default is three years") | About 57 rebuilt jobs sell 5-year licences (Varisco, Cape May, Avon, Somerset, Kent Place, the Hopatcong jobs, Hardyston, Union Catholic, Haledon and more). About 8 sell 3 years (Davion, St Leo's, Norwood, Beaufort, Midland Park, Clifton, Hoboken, Whippany). Hillsdale sells 10, Woodland Park 1. | Make 5 years the default. Ask Isaiah whether a job type (schools, PDs) picks the term. |
| HPE Aruba AP buys one Central Foundation subscription, Q9Y60AAE, 5 years (Escher SRO, job 154 gap 2) | EDC's source bought none. Q9Y60AAE and the 5-year term were the rebuilder's pick. Aruba APs can also run without Central (Instant mode). | Ask Isaiah whether EDC sells Central with Aruba APs. Until he says yes, buy nothing and print a note. |
| Pinned Verkada intercom door buys a door licence too (hf-licence) | Verkada: "One door license per door on" AC62, AC42, AC41, AC12. Haledon's calc licence count is not in the repo, and no EDC calc shows this case. | Check Haledon's calc (job 98) for the LIC-AC count. If it bought 58, not 59, undo. |
| Rack picks SRW18USDP for 18U and SR18UB for the floor rack on wheels (KAL-627, KAL-622) | EDC buys Middle Atlantic EWR wall racks (Davion EWR-12, CPC and Rumson EWR-10, Elizabeth EWR-16). The 18U wall rack is now the Tripp Lite SRW18USDP that Gamers Choice (job 76) bought, in place of the DWR-18 EDC never bought. SR18UB is from one design (Rocket, job 146). | Ask which floor rack EDC orders. |
| Fiber-only closet takes a fiber enclosure, hung on the wall with no rack (Linde, job 109 gap 1) | The job was built from a phone map. The existing fiber boxes in its photos may be reused. | Ask whether EDC buys a new enclosure when the closet already has one, or reads the photos first. |

### Built from one job only (ONE JOB ONLY)

| Rule | Job | Plain fix or question |
| --- | --- | --- |
| Exterior 802.3bt Type 3 camera (CH63-E, CP63-E) takes ACC-POE-60WHS-NA, not the 90 W | GFP Haven (job 119) calc. Cape May's calc used ACC-POE-90W-NA for these. | Check two more calcs with CH63-E (Bunge, Varisco) before keeping it. |
| A relocated camera buys its mount, bracket and box rows | Sea Girt (job 120) | Fine as logic. Confirm on one more relocate job. |
| PoE++ extender is TRENDnet TI-BE200 | Monarch Marine (job 166) | The rebuilder picked the part. Ask which extender EDC stocks. |
| A 4U rack on a one-switch closet holds only the switch and patch panel | Monarch Marine (job 166: SOW says VPM-3) | Keep it; note that the SOW used a VPM-3, not a VPM-4. |
| Head end on a job with an AMP buys no amplifier | Ladacin (job 99) | Confirm on a second Bogen job (Watchung or Saddle River). |
| No auto LENS expansion below 100% of a LENS-2 base; one EXP note per head end | Lavallette (131), New Hanover (127) | Check against a LENS quote's expansion rule. |
| Brivo buys one "Brivo Access Door" subscription per reader door | Bethlehem Township (job 128). Brivo publishes no dealer SKU. | Ask for a Brivo quote to get the real SKU and how it counts. |
| ButterflyMX buys one software line per building (hf-licence) | River Edge (job 2) calc, plus ButterflyMX's pricing page ("per apartment unit per year", by quote) | Keep it. The tier still comes from the quote. |
| A camera added to an existing Video Insight server buys IPSVC-UL | Bedminster (job 141), typed "confirm part". The i-PRO NVR sheet names no camera licences. | Settled 2026-11-17 from i-PRO's own words, below: only a third-party camera buys one. |
| Coax camera buys NV-ECLK, NV-ECLK-PLS only for PoE++ | Lodi (job 125) bought NV-ECLK-PLS for all six, against the rule | Ask whether EDC always buys the PLS. |
| A pair door buys per-leaf parts twice (KAL-625) | Whippany (95), Mountainside (17) | Two jobs, borderline. Fine. |
| A door contact built into the lock is "part of the lock" (KAL-625) | Manchester phase 3 (job 32 gap 18) | Fine as logic. |
| MonitorCast boards' included door licences (MP1502 2, LP1501 1, MR52 2, MR16IN 0) | Manchester and South Amboy calcs. i-PRO publishes no per-board count. South Amboy's calc bought 80 where the rule says 78. | Ask whether EDC counts one IPMC-UL per wireless lock (South Amboy), or per door past the boards' licences (Manchester). |

## Evidenced

| Rule | Evidence |
| --- | --- |
| Library doors buy GRI 4460A contact and Bosch DS160 REX (KAL-621) | 4460A on 26 jobs' calcs; DS160 on 11 (Cape May, Somerset, St Leo's, Pinelands, Nyack, Berje and more) |
| Each AC12 buys ACC-POE-60WHS-NA (KAL-623) | Varisco, Montgomery CC, Precision Textiles and SFA East Windsor calcs. Cape May bought the 90 W for its AC12s; worth one look. |
| Tags number per building from 01 (KAL-632) | Greenwich 150, Denville 156, Great Meadows 163 |
| Riser shows Existing Devices by default (hf-riser) | Jobs 32, 30, 24, 13, and Isaiah, 2026-11-16 |
| Existing camera by others is a generic Block with no parts (hf-riser) | Isaiah, 2026-11-16; Perth Amboy Housing (job 151 gap 3) |
| 6U pick buys EWR-8-17SD (KAL-627) | EDC buys the EWR line (Davion, CPC, Rumson, Elizabeth). Middle Atlantic makes no 6U EWR (spec sheet). Rocket and Stepping Stone stacks needed 7 to 8U. |
| Closet with four drops or fewer gets an 8-port Instant On JL681A | GFP Haven calc; Loki, the Hopatcong jobs, Manasquan, Beaufort |
| A small closet on the owner's network uses the owner's rack, else a VPM-4 | Great Meadows 163, Lebanon 155, Monarch 166, Ladacin 74 |
| Each TD33 buys its angle mount | Pinelands, Paterson, Kent Place, Somerset, OLSS and more calcs |
| In and out readers at one door: one door licence | Hardyston calc (27, not 39); Haledon |
| Takeover door (reader swap) buys only the reader and licence | Pinelands 161, Hardyston 129, Gaming Labs 90 |
| A Door Block with a reader on each side is one door; the second reader reads out on its own port (KAL-686) | Lopatcong MS layout ("a reader on both sides of the door", one door); Haledon 98 and Hardyston 129 in and out pairs. Readers typed with two other door names stay apart; Issue says how to join them. |
| On separate sites each Building's first closet is its own MDF; a campus keeps one (KAL-686) | Amity reports (each school's "MDF/IDF" head-end room); Somers Point 148 and Gaming Labs 90 designs number each building's closets from 1 again |
| A classroom station homes to its own Building's head end and bridge (KAL-686) | Amity (each school its own Nyquist head end); same rule as KAL-672's homing |
| An exit reader takes its reader, reader cable and port only; its door buys one lock, contact, REX, box and license, and the Door Block owes no Typical (KAL-691) | Lopatcong MS layout (one door, "a reader on both sides"); Haledon 98 and Hardyston 129 in and out pairs (one door, one license; Plot's Haledon rebuild gives the exit reader the reader-only A13) |
| The Removed box lists only plan or issued tags, never one Plot made (KAL-691) | Bellmawr design pages 1, 2 and 4: the box lists only the old set's tags (INT-14, INT-4, EXT-11) |
| A PA tie-in on a LENS-3 head end buys LENSBASE3A (KAL-691) | Amity LENS-3 quote 2025-05-27 (LENSBASE3A, the LENS-2 board with the wireless base station) |
| A legend on one page of a PDF names the same mark's kind and color on its other pages (KAL-691) | Lopatcong MS map: the legend on page 1 keys the red Fire/Panic Door mark on page 2 |
| Two or more Verkada hubs on a panel buy an AL175ULX | Norwood calc (AL175UL per hub closet); Verkada: never daisy-chain power from a door port |
| i-PRO 802.3bt camera takes WJ-PU201P | i-PRO datasheet (Randolph, job 159) |
| Verkada licences: camera, door, intercom, desk station, viewing station, sensor, alarm site, Command Connector channel; new AX11, BZ11, GC31-E | Verkada, Manage your licenses (help.verkada.com), plus the calcs named in `licences-by-maker.md` |
| Intercom as its own controller takes no door licence | Verkada's 1-door AC page; St Leo's, Davion, Somerset, Union Catholic, OLSS calcs |
| Owner-furnished camera buys no licence | Schweid (job 101); the owner buys the unit and its seat |
| Eagle Eye PR1 per camera, term in months 1, 12, 36, 60 | Eagle Eye AN045; Brandywine and Arbor Terrace calcs |
| Backbone follows the closet's wall (existing: the owner's; new: EDC's CAT6 or fiber) | 14 existing-closet jobs and 8 new-closet jobs; tally in `licences-by-maker.md`, part 2 |
| Separate schools get no backbone between them | Hazlet, Mountainside, South Amboy, Englewood, Elmwood Park, Adelphi |
| Reused coax is the camera's data cable and lands on the coax switch | Lodi 125, Hardyston 129, Collier 135 |
| Verkada BR12/BR13 contacts bought by the 5-pack | Verkada sells them in 5-packs (Herno, job 61) |
| No closet PoE++ injector when the switch gives 802.3bt | Instant On 1960 JL809A datasheet (job 74); Verkada injector guidance |

## Schneider

None of the rules above comes from a Schneider set. Where Schneider shows the same thing, it agrees: cable letter codes (SE-011, 550 Madison), the riser drawing every IDF's backbone to the MDF, "SW (By Others)" as a closet's default switch, and P1/P2 floor names. Schneider's sets carry no licence lines and no rack or injector parts, so the BOM rules rest on EDC's calcs and the makers.

## Settled 2026-11-16 (KAL-647)

Read again against the gap logs, the calcs they quote, and the makers' words. Changed where the jobs say so; kept where two or more jobs or the maker back the rule.

| Rule | Call | Why |
| --- | --- | --- |
| Licence term default | Done: 5 years (PR 405) | 57 jobs at 5 years, 8 at 3. Schools and police jobs are in both groups, so no job type picks the term. |
| Aruba AP buys a Central subscription | **Changed: buys none** | The one EDC Aruba design (Escher SRO, 154) bought none; Rahway Franklin and Roosevelt's APs are the District's. A job that sells Central types its Q9Y..AAE line. |
| Pinned Verkada intercom door buys a door licence | Kept | Verkada's own words ("one door license per door on" the AC controllers). The maker's document is enough under the owner's rule. |
| Floor rack on wheels is Tripp Lite SR | Kept | Two jobs: Rocket (146) SR18UB, St John's Tenafly (38) SR25UB. |
| Fiber enclosure in a fiber-only closet | Kept | Existing closets on the owner's network already put the enclosure "by others" (Hillsdale, St Leo's, Watchung). Linde's photos may show boxes to reuse; that is a field check per job, not a rule change. |
| Relocated camera buys its mount rows | Kept | Two jobs: Sea Girt (120) calc and East Brunswick MCVTS (41) survey. |
| Head end with AMP Devices buys no amplifier | Kept | Ladacin (99), Saddle River (14) and Watchung (19) all draw the amps as their own Devices. |
| Coax camera takes NV-ECLK; PLS for PoE++ or on an EC10 head end | Kept | Hardyston calc (23 plain), Lodi calc (six PLS, all on EC10 head ends). |
| MonitorCast door licences net of the boards' included ones | Kept | Fits Manchester's calc exactly (17 doors, 15 licences). South Amboy's calc is 2 over; it keeps its typed line. |
| Brivo "Access Door" line per reader door | Kept | Brivo prices per door; the SKU comes from the Brivo quote. |
| ButterflyMX one line per building | Kept | River Edge calc and ButterflyMX's pricing page. |
| 4U rack on a one-switch closet | Kept | Monarch (166) SOW. |

### Still needs the owner's word

| Question | What the jobs show |
| --- | --- |
| Exterior CH63-E / CP63-E injector: 90 W (ACC-POE-90W-NA) or 60 W high surge (ACC-POE-60WHS-NA)? | Split. 90 W: Varisco, Cape May, Fuel One calcs. 60 W HS: GFP Haven, Lodi calcs. Plot keeps the 60 W HS for now. Verkada's CH63-E datasheet (read 2026-11-17) does not settle it: the camera's input is "IEEE 802.3bt Type 3 PoE++" and it draws at most 51.0 W (below 14 °F, IR on), so a 60 W Type 3 injector powers it; the same sheet lists only the 90 W injectors as its recommended accessory, and those are marked "Indoor". Both work, so the pick is EDC's (cost, stock, surge). |
| A reader run past 250 ft: add a small controller near the door, or heavier reader wire? (KAL-686) | Split. Lopatcong MS: EDC put an AC12 in C125 by the far gym door. Hillsdale 12: EDC's design ran the gym-wing doors 365 to 375 ft to IDF 1 with no flag; the rebuilder chose 18 AWG reader wire (Verkada: 500 ft). South Amboy 20: far takeover doors keep their existing wiring. Plot keeps the warning ("land it on a panel nearer the door") and buys nothing. |
| Which PoE++ extender does EDC stock? | No EDC calc buys one. Plot uses TRENDnet TPE-P521ES (PoE+) and TI-BE200 (PoE++), both picked by rebuilders. |

### Settled from the makers' documents (KAL-606 round 3, 2026-11-17)

| Question | Call | Why |
| --- | --- | --- |
| Does a new Video Insight server include its camera licences? | **Settled: an i-PRO or ADVIDIA camera takes no IPSVC-UL, on a new server or an old one; a third-party camera takes one each.** | i-PRO: "With VideoInsight VMS, there are no camera license fees when using i-PRO and Advidia cameras" (i-pro.com, VMS Solution); IPSVC-UL is the Video Insight single camera licence a dealer sells for the rest. So the question was never the server: it is the camera's maker. Bedminster's 16 hand-typed licences (job 141) were for i-PRO cameras and were not needed. Plot reads the typed Model first (WV-, i-PRO, Panasonic, ADVIDIA), else the Typical's camera part. Test: test/rebuild-gaps-141.test.ts. |
| Can the intercom or door licences take a term apart from the cameras? | **Settled: yes.** `schedule licenses <job> 3 --intercom 5 --door 3`. | Verkada: "Command licenses are available in 1, 3, 5, and 10-year terms", one SKU per kind and term, co-termed to one date (help.verkada.com, Manage your licenses). Paterson (164 gap 3) and Precision Textiles (91 gap 6) buy mixed terms. Test: test/rebuild-gaps-164-term.test.ts. |

The PoE++ extender EDC stocks is EDC's own pick, so no maker document can settle it.

## Settled 2026-11-16 (KAL-677, blind tests 01 to 05)

| Rule | Call | Why |
| --- | --- | --- |
| Recorder for new non-Verkada cameras | **Changed: EDC's, and warns until it has a model** | Every new non-Verkada system EDC sold bought its recorder: Del Campo (blind 03, NVR-RL-1-36TB-V5), Calvary (18), Covenant House (70), jobs 73, 80, 85, 102, 133, 160. Replace-only swaps stay the owner's (Greenwich, 150). Cameras added to an existing server (Bedminster, 141) need `gear set --by others` by hand. |
| Camera In/Out | **Changed: Location first, then the Typical** | Del Campo's Scope puts CAM-01 to CAM-08 inside the warehouse; the outdoor wall Typical printed them Outdoor. |
| Replace camera with `--reuse-cable` on an analog unit | **Changed: keeps new CAT 6** | Bellmawr (blind 02, design V3 p1 to p4) ran new CAT6 to every camera marked Analog. Jobs that reused coax (Lodi 125, Hardyston 129, Collier 135) typed a coax Cable Type by hand, which still works. |
| A spot placed on a guess or in an unknown room | **Added: Spot field, "?" mark, Pending RFI row** | EDC's layouts mark "Assumption Per Seo" (blind 01) and "Location Unknown, Not on Map" (blind 04). |
| General note 1 on a plan whose cables reach no known closet | **Changed: prints only the labelling half** | NWR7 (blind 05): speakers tie into the owner's system and EDC's plans name no closet. |
| Access lock default: electric strike | Kept | About 37 of 62 access gap logs lead with strikes (Calvary 18, Berje 136, Clifton Surgery 124, Precision Textiles 91, Livingston 45, Covenant House 70, Varisco 03, Somers Point 148, Nyack 162, Paterson 164, Manchester 32); about 15 with maglocks (St John's Tenafly 38, Linden PAL 97, Clifton AC 35, St Leo's 16, Guardian 137); about 10 with exit devices (Ringwood 96, Denville 156, Frankford 140, Woodland Park 118). |

### Still needs the owner's word (KAL-677)

| Question | Evidence both ways |
| --- | --- |
| Camera mount height (wall Typical 96 in) | The rebuild gap logs say the sources give no height: "Mount Height prints 9 ft or 8 ft on every dome from the Typical; the sources give none". No job backs a number. |
| Closet switch and rack: by others or EDC? | By others: Schneider's default, Great Meadows 163, Lebanon 155, Monarch 166, Ladacin 74, Beaufort, New Hanover. EDC: Del Campo, GFP Haven, Loki, Hopatcong, Manasquan. |
| NVR storage sizing and auto-pick (15 fps, 30 days, 100% motion) | One job's figures. Plot asks for the model instead of picking one. |
| LENS adds an expander (EXP) on its own when zones run out | Ruling 2026-10-03 (decisions audit 3, C6) and its tests (`decisions-audit-3-rulings.test.ts`, `systems-lens.test.ts`) keep it. Amity (blind 04) shows its expander per building, which is KAL-672's lane. |
| Riser and legend show switch and CAT 6 rows on a speaker add-on (NWR7) | The closet's default contents (`SW (By Others)`) and the legend counting an existing AMP's cable. Not changed here. |

Not reachable from the cloud today: the ClickUp calc files (the attachment host is blocked). Haledon's door licence count and a LENS quote's expansion rule stay unread; neither changes a rule above.

### Cable tags and tag series (KAL-692)

| Rule | Call | Why |
| --- | --- | --- |
| A cable tag is unique inside its Building | **Changed: Issue and `job check` flag a shared cable tag only inside one Building** | Device tags already restart per Building (KAL-672, owner 2026-11-16). Amity (blind 04) prints PA-01-01 and AMP-01-01 on each school's head end and amplifiers; Bellmawr (blind 02) restarts INT-1 in each school. |
| A tag he typed names its cables | **Changed: INT-1's cable is INT-1** | Bellmawr (blind 02, EDC design V3 pp.1 to 4) prints "INT-1 / NEW CAT6" beside each camera and no other cable tag. Plot's own tags (C-1-01 gives C-01-01), area tags under the rule's head (C-CH-07, St John's) and door cables (CR-D-xx-yy, Schneider SE-011) keep the rule. A set issued under the old tags keeps them. |
| One series across the job | **Added: `device renumber --block SPK --across job`** | NWR7 (blind 05, Elements list) runs SPK-001 to SPK-024 across both buildings in sales' order. Amity (blind 04) restarts SPK-001 per campus, one survey each, so per floor stays the default. Three digits from both. |

### Owner's call (KAL-692)

| Question | Evidence both ways |
| --- | --- |
| Plot's own cable tags print C-01-01 beside the Device tag C-1-01 (Del Campo, blind 03 gap 6) | Schneider's Typicals print C-yy-zz with a two-digit floor, and every single-building job keeps it. EDC's System Surveyor sets print no cable tags at all. Kept as it is; say if Plot's own cable tags should copy the Device tag instead. |
| A job-wide series spans Buildings | NWR7 (05) runs one series over two buildings; Amity (04) restarts per campus. `--across job` spans every Building; there is no "across each Building" yet. |

## Settled 2026-11-17 (KAL-693, blind test 01: existing or new on an access retrofit)

| Rule | Call | Why |
| --- | --- | --- |
| A door says which of its reader, lock, contact and REX stay (`device status ... --keep`, the Kept field) | **Added: kept parts are not bought; the new controller still lands them** | Lopatcong MS (blind 01, EDC p.1, 6/17/2025): "AC42 installed above drop ceiling. Replacing existing controllers"; the 7th wing door keeps its exit device and gets a new reader. Norwood (113: reader, contact, lock and wiring kept on a new panel), Our Lady Star of the Sea (138: new AD34, existing strike, contact and wiring), Hardyston (129: AD34 on the existing BEST lock), Berje (136: AC-5 keeps its lock), Somers Point (148: "Existing strike, reused"), Alpine Learning (31 gap 6), South River HS (115 gap 3). |
| Kept cable | **Same as `--reuse-cable`**: each cable becomes its existing twin (L to LX); the Cable Schedule marks every leg "(existing, reused)", the riser branch ends ", existing", the BOM buys none | Lopatcong ("AC12 for the gym reader. With existing wiring"), South Amboy (20: take-over doors, "REUSE WIRING"), Lavallette (131 gap 5: "reuse lock hardware and cabling"), Pinelands (161). |
| The junction box on a kept door | **Stays only when the lock, contact and REX all stay** | Pinelands (161 gap 1) bought 47 boxes for doors that kept all but the reader. A door with a new lock or REX still needs a box to splice it. |
| Controllers replaced | **`device status ACP-1-01 replace`** (new board bought, old one on the Demolition List). No new word. | Lopatcong ("Replacing existing controllers"). |
| A kept reader | **Listed on the BOM as "(existing reader, kept)", not bought; its door license is still bought** | Norwood (113 gap 4) printed "owner furnished, EDC installs" for reused readers, which reads wrong. A Verkada controller still needs a door license per door. |

### Still needs the owner's word (KAL-693)

| Question | Evidence both ways |
| --- | --- |
| Does a kept REX still load the new controller's AUX output? | Plot keeps the load (the old REX now runs off the new board). Pinelands (161 gap 2) took it off for takeover doors, whose REX keeps its own old supply. Neither job says what the old REX was powered from. |
| Does a kept lock keep its old lock power supply? | Plot keeps the lock on the new controller's lock output. Lopatcong: "EDC to provide wiring and power to the solenoid" (new power). Pinelands and Lavallette (131 gap 5) kept the old supply; there `--lockPower "at door"` or Hardware "takeover" says so. |

## Settled 2026-11-17 (KAL-700, ClickUp job 170: Mt Holly Schools, three schools)

| Rule | Call | Why |
| --- | --- | --- |
| Door names (D-1-01) on a job of several Buildings | **Numbered in order inside each Building**, as Device tags are (KAL-632) | EDC's Mt Holly set numbers each school's readers from Rdr-1: Brainerd Rdr-1 to Rdr-9, Folwell Rdr-1 to Rdr-16, Holbein Rdr-1 to Rdr-21 (design pages 1 to 3). Counted across the job, Brainerd's doors printed D-1-01, D-1-04, D-1-07 (gap 1). Bellmawr (blind 02) restarts INT-1 and EXT-1 per school the same way. |
| The BOM Head End's Where when a tag repeats across Buildings | **Each tag says its Building**: "ACP-1-01 in John Brainerd School; ACP-1-01, ACP-1-02 in Gertrude C. Folwell Elementary School" | Tags restart per Building, so "ACP-1-01, ACP-1-02" on a row of three AC62s hid one panel (gap 16). EDC prices each school on its own calculator (brainerd-calc, folwell-calc, holbein-calc), so a school's gear never reads as another's. A job whose tags never repeat keeps the plain tags. |

### Still needs the owner's word (KAL-700)

| Question | Evidence both ways |
| --- | --- |
| Should every closet name say its Building on a job of several Buildings, or only a name two Buildings share? | Gap 15: Mt Holly printed "Trove Location 1, Holbein" beside a bare "Trove Location" (Brainerd's only closet) and "Trove Location 3" (Holbein's). Bughunt 15 and 16 set the other way on purpose, and their tests hold it: a campus prints "Wall Layout MDF (120)" bare beside "IDF 1 (120), Building B". EDC's own pages name closets plainly, one school per page. Left as it is until you say; the change is one rule in `closets.ts`, `set-schedules/where.ts` and `wall-fields/closets.ts`, plus those two tests. |

## Settled 2026-11-17 (KAL-708, blind test 03: who supplies a camera job's network)

| Rule | Call | Why |
| --- | --- | --- |
| A closet whose recorder EDC buys (new non-Verkada cameras, the recorder's model named) has EDC's switch, rack, PDU and UPS | **Changed: EDC's**, unless he picks `--network others` or sets the recorder by others | Del Campo (blind 03): the Scope of Work puts "a new cabinet ... for the switch, NVR and wiring" in Office 1, and EDC's BOM buys an Aruba JL684B and an EWR-10-22SD. Covenant House (70: two JL684B with the NVR), Lake Parsippany FD (80: HV-IGS950 switches and the XRN NVR by EDC), Brandywine (160: Eagle Eye switches with the CMVR). Against: North Plainfield DPW (102) was rebuilt with network by others, but the quote it was built from is not in the gap log. A recorder with no model yet changes nothing, so a plain camera Block still defaults to Schneider's "SW (By Others)". |
| A 12U rack holding gear deeper than 15 in takes the EWR-12-22SD | **Added** | Del Campo's i-PRO rack NVR went in an EWR-10-22SD. The 17 in EWR "fits 15in deep equip"; the 22 in one fits 20 in (Middle Atlantic listings at Markertek and Full Compass, read 2026-11-17). |

### Still needs the owner's word (KAL-708)

| Question | Evidence both ways |
| --- | --- |
| Does EDC's i-PRO recorder bring a video workstation (WS-SFL-1-ITG-V5)? | Yes: Del Campo (one, on a wall bracket by the owner's monitor in Office 2), Covenant House (70, workstations and monitors). Not seen: North Plainfield (102), OneKey Highland (133: NVR and monitor by `bom add`, no workstation). Plot adds none; `bom add` buys it. |
| Which 24-port switch does EDC put with an i-PRO recorder? | Del Campo and Covenant House buy the Instant On JL684B; Plot's 24-port default is the CX 6100 JL677A (Noor-Ul-Iman). Not changed here. |
| Does that closet buy a UPS and PDU? | The closet's one network setting covers switch, rack, PDU and UPS (ruling 2026-10-03), so Plot buys them. Del Campo's BOM lists no UPS or PDU. |

## Settled 2026-11-17 (KAL-708, blind test 04: Legend counts per school)

| Rule | Call | Why |
| --- | --- | --- |
| A job with Sheets in two or more Buildings prints a Qty column per Building on the Legend | **Changed** (was one job-wide Qty) | Amity (blind 04): EDC's LENS Bethany p1 legend reads "Indoor Strobe - Blue, Quantity: 6; Outdoor Strobe - Blue, Quantity: 4" for that school only, and LENS 3 Orange p2 (the exterior page) counts its own "Outdoor Strobe, Quantity: 2". The plan's own legend (Plan legend Layer) already counted one Sheet. |
| An exterior Sheet for site gear | Kept: no change | `sheet add` then `sheet plan --file aerial.png` makes one. Amity's inputs hold no aerial, so the round-2 build had none to place. |

## Settled 2026-11-17 (KAL-694, blind test 04: the paging parts list buys what was sold)

| Rule | Call | Why |
| --- | --- | --- |
| C4000 licence | **Changed: one per system controller, each sized to its own closet's zones** | Bogen sells the C4000 bundle for one controller (750-00031E: B1 3 zones, B2 9, B3 24). Amity sells NQ-C4000-B1 (LENSNQ4SB1, "Zones, Quantity 3") at each school (blind 04, PAGING Bethany p3, quote 2025-05-27). Linwood's calculator buys two B1 for two schools (112); New Hanover's a B2 per school (107). Plot bought one 9-zone B2 for both of Amity's schools. |
| NQ-T1100 admin phone and DDU250 desk mic | **Changed: one of each per school's head end, none where a Nyquist phone is on the plan** | Amity sells an NQ-T1000 phone (LENSNQPHONB) and neither (PAGING Bethany p3). Lavallette's 2024 drawing lists the T1000 and no desk mic (131 note 9). The calculator jobs with no phone drawn buy both (Linwood 112: two each for two schools; New Hanover 107; Berkeley Heights 139). |
| LENS-2 base strobes before an added expansion | **Changed: up to 14 strobes, Plot warns and adds none** | EDC's LENSBASE2A quote line: "Need to add LENSEXP-1 and/or LENSEXP-2 to expand beyond 14-24 strobes" (Amity quote). Bethany runs 12 RECT-37 on one base, no EXP (blind 04, LENS Bethany p2); Lavallette 10 (131 gap 1). Tomar's 0.79 A each puts 12 just past the AL1012ULXB's 10 A, so the check still warns. Past 14, or past an output's 5 A fuse, Plot adds one as before. |
| A paging zone sold but not named | **Added: "3 ?" on the amplifier's Zone list prints "Name to confirm" and a Pending RFI row** | Amity sells "three zones controller" and EDC asks "What are the 3 zones?" (PAGING Bethany p3). A bare "3" stays as it was (a spare channel's number, or a zone the speakers name). Plot never picks the zone count: the round 2 builder typed two zones a school. |

### Still needs the owner's word (KAL-694)

| Question | Evidence both ways |
| --- | --- |
| HT813 ATA on the V17 head end | Bought: New Hanover (107) and Lavallette (131) calculators; Lavallette's 2024 drawing has a Cisco SPA122. Not bought: Linwood's calculator (112) and Amity's quote, which sells PBX integration over SIP (NQ-C4000PBXI). paging-design.md 4a: "when not SIP". Kept as the default; `typical edit <job> V2 --patch '{"parts":[{"key":5,"qty":0}]}'` leaves it off. |
| TL-SG1016PE on the head end, and the closet rack | Every EDC job buys one paging switch per head end: the TL-SG1016PE on the calculator (New Hanover 107), an ADT1531 on Amity's quote and Lavallette's drawing. In round 2 the builder typed Amity's ADT1531 as the closet's switch and marked it EDC's, which brought a 12U rack, patch panel, PDU and 2000 VA rack UPS beside the head end's own switch. Swapping the head end's switch row to the sale's switch and leaving the closet's network by others (Plot's default) buys one switch and no rack. Kept as it is. |
| Second paging UPS when the amplifiers draw more than 10 A | Amity sells two LENSUPS1500 a school for two NQ-A4120 (12 A). Linwood's calculator buys one a school for three amplifiers. Plot buys one and warns. |

## Settled 2026-11-17 (KAL-695, blind tests 03 and 05)

| Rule | Call | Why |
| --- | --- | --- |
| A speaker-only add-on | **Added: when no speaker names a Zone and the job has no new AMP or PA, its new speakers tie into the owner's paging.** No zone, amplifier, closet or home run is asked; the Cable Schedule names the existing line, field verify; `job check` gives a `pagingTieIn` hint | NWR7 (blind 05, SO 118541): EDC's Layouts pp.1 to 4 and Elements list show 24 LENSSPKR2 and no zone, amplifier, riser or cable. Hazlet (ClickUp rebuild 24): "paging additions on each school's existing PA (no new head ends) ... the new speakers tie into existing loops". Jobs that name zones on the old system (Elmwood Park 132, Watchung 19) keep the zone rules. |
| Existing amplifier or PA head end | **Changed: prints only the model typed on it, else "Existing PA"** | NWR7 (blind 05 gap 2): "Bogen Nyquist (existing)" printed the AMP Block's NQ-A4060-G2, 4.00 A. Nobody named that model. |
| An outdoor-rated i-PRO dome hung inside | **Added: a WV-S25500-V3LN whose Location reads indoors takes N41 (WV-QJB501-W base bracket, ceiling, no surge)** | Del Campo (blind 03): Scope "CAM-01 to CAM-08 are inside warehouse", layout notes "On Wood Truss", EMT conduit; the i-PRO calculator buys 7 WV-QJB501-W "BASE MOUNT BRACKET FOR OUTDOOR DOME", 7 WV-QJB500-W, 7 WV-QWL500-W and no surge protector. i-PRO: WV-QJB501 operating instructions (PGQX2590ZAC1, C0501: "Mount the camera onto the ceiling or wall using this bracket", for wiring in conduit); "New Camera Brackets series" Ver. 2.00 puts WV-QJB501-W in the ceiling line-up and WV-QWL500-W + WV-QJB500-W as the wall installation for the WV-S25xx and WV-S45xx. |
| A base bracket's Installation word | **Changed: "Surface", not "Wall"** | Del Campo (blind 03 gap 3): the S32402 on N40, a ceiling Typical, printed Surface "Wall". |

### Owner's call (KAL-695)

| Question | Evidence both ways |
| --- | --- |
| A camera with no Location: indoor or outdoor? | The ticket asks for indoor (Del Campo: 9 of 15 cameras inside, and the blind designer left most Locations blank). KAL-677 settled "Location first, then the Typical", and its test pins a blank-Location WV-S25500-V3LN as Outdoor (`test/kal-677-camera-in-out.test.ts`). Not changed here: a blank Location keeps the Block's Typical. Say which wins. |
| Camera mount height | Still no EDC number. N41 prints 9 ft from N1's ceiling drawing; Del Campo's domes hang on wood trusses whose height no source gives. The wall Typicals keep 8 ft (component primer: 8'-0" under a 9'-0" ceiling). |
| The outdoor wall mount (N9) buys a Ditek surge protector and no bracket | Del Campo's calculator buys no surge protector for its five exterior domes, and buys WV-QWL500-W + WV-QJB500-W, i-PRO's wall installation. N9's drawing is Rock Center's Q2 (Schneider), which draws the surge. Changing N9's parts and drawing is its own ticket. |

## Settled 2026-11-17 (KAL-714, blind tests 02, 03, 04)

| Rule | Call | Why |
| --- | --- | --- |
| A camera detail's switch home follows who furnishes the closet's switch | **Changed**: "To PoE Switch" once every camera on it runs to an EDC closet; "(By Others in IDF 2)" names the closets still by others | Del Campo (blind 03): KAL-708 made the BOM buy the JL684B and the riser say SW (By EDC); the detail still said "(By Others)". |
| A per-camera note prints on the plan | **Added** `device note`: a red bordered box and an arrow to each camera | Bellmawr design V3 (blind 02): p2 "Remount to Wall not Ceiling" with four arrows to INT-22 to INT-25; p4 "Existing PNM-12082RVD Needs to be replaced. CD53-E". |
| A closet's room can be assumed or unknown | **Added** `closet edit --place assumed|unknown`: riser words and a Pending RFI row | Amity (blind 04): LENS Bethany p1 "MDF/IDF (Assumption Per Seo) Rm: Tel/Data"; LENS 3 Orange p1 "MDF/IDF (Location Unknown) Not on Map" and p3 "Where is the location of the MDF or IDF ...". |

### Still needs the owner's word (KAL-714)

| Question | Evidence both ways |
| --- | --- |
| Whose radio are the LENS-3 wireless parts (LENSWRI1, LENSWRO1, LENSWRPAG, LENSHORN1, LENSSP1/3, LENSANTEXT), so Plot can draw their Typicals? | EDC's quote sells them by EDC number only; EDC's Amity layouts draw no detail for them. Bogen publishes no LENS documents (searched 2026-11-17): Bogen is the paging side only. lens-design.md rates Visiplex "likely" from one EDC call note ("Visiplex replacement"). If it is Visiplex: the VNS2246 solar package (50 W panel, 13.6 V battery, 2 A charger, IP66 14 x 13 x 6 in box) powers a VNS2210 wireless controller and up to two horns and two beacons; the VNS2210 takes a plug-in adapter, two 4 to 32 ohm speaker ports (up to 150 ft) and a relay port (manuals.plus VNS2246 page; manuals.online VNS2210 manual). No terminal drawing or receiver part list ties those to EDC's numbers, so no Typical was drawn. |

## Settled 2026-11-17 (KAL-717, blind test 02: several floors on one Sheet)

| Rule | Call | Why |
| --- | --- | --- |
| A source page with several floor plans stays one plan Sheet, each part on its own floor | **Added** floor areas (`sheet area add`, `viewport set --floor`); a Sheet with no areas is unchanged | Bellmawr design V3 (blind 02): p1 holds Burke's partial basement, basement, first and second floor plans under one "Proposed Camera Hardware" box; p4 holds Park's first and second floors under one box. Plot made one Sheet per floor (7 plan Sheets to EDC's 4). |
| A Device takes the floor of the part of the page it sits on | **Added**: tag, cable tag, closet, schedules and cable estimates read that floor | The same pages: EDC's camera tags (INT-n, EXT-n) run across the floors of a school, so the typed tags stay; Plot-made tags take the area's floor, as `sheet floor` gives them. |
| The camera count box counts the whole Sheet, all its floors | Kept: no change | Bellmawr p1's box reads "(19) Internal 5MP ... (18) External 5MP" for all of Burke's floors together; Plot's re-run prints the same five lines. |

## Settled 2026-11-17 (KAL-736, blind test 01 round 3: access retrofit)

| Rule | Call | Why |
| --- | --- | --- |
| A kept door's home runs stay existing; a leg from the junction box to a new lock part is new | **Changed**: `--keep ... cable` keeps a box leg (B5's D1, E1) only when every part it reaches stays | Lopatcong MS, EDC p.1: "Current MagLock replaced with new M420 ... Maglock" and a new push button on the 7th Wing door, while the door's wiring stays. |
| Reused cable that cannot reach a new panel is said on Issue | **Added**: a `--keep ... cable` door on a New panel farther than its cable goes warns, as round 1 did for CR-1-06 (about 425 ft, past 250 ft) | Lopatcong MS, EDC p.1: an AC12 by the gym door "with existing wiring", not the main controller. |

### Still needs the owner's word (KAL-736)

| Question | Evidence both ways |
| --- | --- |
| Does a takeover door (Hardware "Existing, reused") get the same warning? Plot says no for now. | Mt Holly (KAL-699 gap 2): the new AC62s stood in the old Troves' rooms, so the 285 ft estimates were false. Lopatcong MS (EDC p.1): EDC moved a controller to the gym door to reach its old wire. Plot cannot tell where the old controller was; a Replace panel says it stands there. |

## Settled 2026-11-17 (KAL-738, blind tests 02 and 03, round 3)

| Rule | Call | Why |
| --- | --- | --- |
| An i-PRO WV-S25500-V3LN on an outside wall | **Added N42**: WV-QJB500-W adapter box on the wall, WV-QWL500-W bracket on it, the camera on the bracket, home run to the switch, no surge. **Owner's call: N9 stays the default.** | Del Campo's calculator (2025-06-23) buys 7 WV-QWL500-W, 7 WV-QJB500-W and no surge protector. i-PRO: WV-QWL500-W instructions (Fs0320-1042) list the outdoor dome WV-S25xx series; WV-QJB500 instructions (avs1222-0, C0501, C0502) mount it on a wall, take a 3/4 in conduit and carry the WV-QWL500. Making N42 the default for outside words breaks `test/kal-695-addon-indoor.test.ts`, which pins "Exterior wall" to N9's DTK-MRJPOES, so the default waits for the owner. |
| An outdoor fisheye's ceiling detail | **Changed P4 and P10** to "Surface Soffit Mounted - Exterior" with an exterior soffit; indoor Locations take P11 or P12 (R1's inside ceiling) | Del Campo O02 printed "Interior" and a finished ceiling for C-1-14 at the loading dock canopy. N19's words for an outside soffit. Parts unchanged. Split: EDC's Del Campo layout moves CAM-14 to "center of wall on loading dock wall" and buys a wall pair for it, so on a wall the fisheye takes the wall mounts, not P10. |

## Settled 2026-11-17 (KAL-737, blind test 04 round 3: the paging parts list)

| Rule | Call | Why |
| --- | --- | --- |
| Each Nyquist head end (V17) buys two LENSSHELF1 1U shelves | **Added** to the BOM, two per head end, unless a LENSSHELF line is already typed or existing | Amity's quote (blind 04 inputs) sells LENSSHELF1 x 4 for two schools. PAGING Bethany p3 draws the head end with two 1U shelves. paging-design.md 4a. |
| A second head-end UPS is one gear entry away | **Added** gear `UPSE`: EDC's LENSUPS1500, 1500 VA, on a wall shelf. The UPS warning now names it | Amity's quote sells six LENSUPS1500 across the two schools. Plot bought one per head end plus a 2000 VA APC per closet (`UPSW`), 12 UPS to 6. |

### Still needs the owner's word (KAL-737)

| Question | Evidence both ways |
| --- | --- |
| Should a head end buy its second LENSUPS1500 by itself once its amplifiers pass 10 A? | Amity sells two per school for two NQ-A4120 (about 12 A). Linwood's calculator (hub job 112) buys one for three amplifiers. Tests pin the "plug into the UPS" warning (`test/rebuild-gaps-145.test.ts`, `test/kal705-round2-more.test.ts`), so Plot keeps the warning and you add `gear add <job> <closet> UPSE`. |
| Head-end switch and closet gear | Amity sells Bogen ADT1531 (12-port PoE) and no TP-Link, rack, PDU or 2000 VA UPS. Plot's V17 draws a TL-SG1016PE (Bethany p3). Default: edit V2's switch row to ADT1531 and leave the closet network by others (no `gear set --by edc`). Say if the V17 should carry ADT1531 for every job. |
| Extras Plot still buys | An NM2 cable manager and patch panel in a closet the owner networks, and an MA-EWR-10-17SD cabinet where Amity sells the MA SBX7. Not changed here. |

## Settled 2026-11-17 (KAL-776, blind tests 04 and 05 round 4)

| Rule | Call | Why |
| --- | --- | --- |
| A new SPK with no Model | **Added: a speaker dropped on its Block's Typical (V11) with no Model takes LENSSPKR2, EDC's number for the Bogen S86T725PG8WVR.** A typed Model wins; a speaker dropped on another Typical gets none | NWR7's Elements list (SO 118541, 2025-11-06) prints all 24 speakers as LENSSPKR2, BOG-S86T725PG8WVR. Amity's paging quote (2025-05-27) sells LENSSPKR2, "Indoor Ceiling Speaker w/ Vol Control (Off-White)". No EDC job we hold sells the S86T725PG8WBR; it is only Plot's library part (paging-design.md 4a says so). V11's drawing still draws the BR strip, since Bogen publishes no VR lead names (lens.md). |
| The head end's own switch | **Changed: every word that names the head end's switch reads its row** (drawing, cabinet board, amplifier note, cable To cell, riser) | Amity's quote sells an ADT1531 (PAGING Bethany p3); after the switch swap the set still said TL-SG1016PE (round 4 gap 2). |

## Settled 2026-11-17 (KAL-777, blind tests 02 and 03, round 4)

| Rule | Call | Why |
| --- | --- | --- |
| A camera on a soffit Typical (P4, P10, N19, N38): its Camera Schedule row | **Surface stays Ceiling; Ceiling Type reads "Exterior Soffit"**, the words the detail draws on that face, with no room guess. A Location with outside words (canopy, exterior, outside) is never "Open to Structure" | Del Campo N01 printed C-1-14 at the loading dock canopy as "Open to Structure" beside a P10 detail that says "Surface Soffit Mounted - Exterior". Schneider prints his P4 soffit camera as Ceiling (SE-011 SEC-N01, page 90, C-1-22; P4 detail page 97). Split: Schneider wrote "Unknown" in that row's Ceiling Type, not the detail's "Outdoor Panel". Plot keeps its rule that a Typical which names its ceiling fills the cell (UI audit 14). **Owner's call** if he wants it blank instead. |
| Wall Type on a camera whose detail draws its wall (N42 and the other P3 wall details: N4, N26, R6, N20, N24, N39) | **Reads the wall the detail draws**: P3's "Stone Wall" prints Masonry, as Plot already maps stone walls. A typed value still wins | Del Campo N01 left Wall Type blank on its five N42 wall domes; the tour shows block outside walls (gap 8). Split: Schneider prints his P3 cameras as "Stone" (SE-011 SEC-N01, page 90, C-1-01, C-1-19); Plot keeps its Concrete, Masonry, Gypsum words. **Owner's call** if he wants "Stone". N9 and Q2 draw no named wall and stay blank. |

## Settled 2026-11-17 (KAL-775, blind test 01 round 4: Lopatcong MS access)

| Rule | Call | Why |
| --- | --- | --- |
| A riser branch's tick names the cables on that branch | **Changed**: a door leg that starts in its junction box (B5's D1 and E1) leaves the tick, as it already left the home run's count. The plan's tag bubble still names it ("L,D1,E1") | Schneider's callouts name the cables on the run, with counts where a run carries more than one (`docs/reference/schneider/study/risers.md`, "(5)L, (17)D1, (11)C1" into a closet, where those D1s run home). No Schneider riser ticks a leg that stays at the door. Round 3 kept "L,D1,E1" on the tick with no page behind it. |
| An ACP on a floor with no closet, its Location naming no closet, hangs where its Location says | **Added**: off the closet wall, its own CAT6 home, its doors' cables to it | EDC's Lopatcong MS layout (6/17/2025, p.1): an AC12 in C125 by the gym door and an AC42 above the office ceiling, neither in the network closet. |

### Still needs the owner's word (KAL-775)

| Question | Evidence both ways |
| --- | --- |
| Should a panel on the closet's own floor, whose Location names another room, hang outside the closet by itself? | EDC's Lopatcong AC42 above the office ceiling says yes. River Edge (gap 6, `test/closet-none.test.ts`) keeps a "Main Lobby" panel on the closet's floor in the closet until `device set --closet none`. Default kept: the closet's, unless sent to no closet. |

## Settled 2026-11-17 (KAL-804, blind tests 01 to 03, round 5)

| Rule | Call | Why |
| --- | --- | --- |
| A panel in a room that is no closet: its doors on the riser | **Added**: each kind of door on it draws as a branch off the panel's branch, with its own tick and cable code. The label keeps "serving (n) doors". An AC12 over its own door draws as before | EDC's Lopatcong MS layout (6/17/2025, p.1) puts the gym door's AC12 in C125, apart from its door. Schneider's risers name every Device a branch reaches (`docs/reference/schneider/study/risers.md`); round 5 found CR-1-06 named nowhere on C01. |
| A wrapped Pending RFI row | **Changed**: the row is 0.06 in taller and its words sit centered from cap top to descender, so its last line clears the rule under it as its first clears the rule over it. One-line rows and blank rows keep their height | Round 5 found rows 1, 2 and 4's last lines ("hardware.", "they stay.", "guess.") on the rule under them (Lopatcong A03). SE-011 A04's RFI row (guide drawing-list.md) is one line, so it shows no wrap; the pad stays small so the 140-row log of KAL-705 still fits two pages. |
| Cable Schedule backbone rows on a campus | **Changed**: the row prints its closets' Building, names a closet whose name another building shares with its building ("IDF 1, Burke Elementary School"), as its Location already did, and marks a length measured on a not-to-scale plan "±". A typed backbone length stays plain | Bellmawr (blind test 02, rounds 3 to 5): three schools each with an IDF 1 and an MDF printed From "IDF 1" To "MDF" with a blank Building, and "520 ft" (BB-05) beside camera rows marked "±" on the same NTS plans. The "±" rule is the one camera rows already keep (`sheet scale --nts`). |
| Plot's camera note "The N details show each way to mount the camera." | **Changed, in print only**: on a detail that draws one mount it prints nothing (and no lone "Note:"); on one that draws two or more it prints Schneider's own note with this set's pages ("Reference to Page N01 for mounting type."). The Typical keeps the stored words | Schneider's note (SE-011 Rev2 SEC-O01, page 95; `docs/reference/schneider/study/typicals.md` item 4) means the Camera Schedule picks which mount a camera takes. Del Campo's N1 and N2 draw one mount each and the note said nothing (rounds 3 to 5, gap 7; Nov 9 audit look 11 "reads as a broken sentence"). EDC's camera sets we hold (System Surveyor layouts, Del Campo and Bellmawr) print no such note. |
| EDC wall cameras drawn on Schneider's P3 (N4, N42, R2 and the rest of the P3 swaps) | **Changed**: the caption reads "Wall Mounted - Exterior", the wall "Masonry Wall" and the soffit "Exterior Soffit", as Plot's EDC outside details word them (the N4 family, N19). Schneider's own P3 keeps "Wall Mounted – Exterior (Podium)", "Stone Wall" and "Outdoor Panel" | "Podium" and the outdoor panel are Rock Center's place (SE-011 P3, page 97), not the mount; Del Campo's domes hang on a block wall (round 5 gap 10). "Masonry" is the Wall Type the Camera Schedule already reads from P3's stone wall (KAL-777). Split: no EDC-drawn camera detail is in our evidence, so the words come from Plot's EDC library details. **Owner's call** if he wants a plain "Exterior Wall" instead. |

## Settled 2026-11-17 (KAL-805, blind tests 04 and 05 round 5)

| Rule | Call | Why |
| --- | --- | --- |
| The sample speakers on a speaker detail | **Changed: when every speaker on the Typical takes one tap, every sample speaker prints that tap.** Mixed taps keep the library's example | NWR7's AV and Paging Schedule set all 24 speakers to 1 W @ 70 V; V01's third sample speaker read 2 W (round 5 gap 3). The detail must not tell an installer another tap than the schedule. |
| An MC typed LENSBELLWM | **Changed: no Typical, so no Z01 master clock detail; one CAT 6 (A1); lists as "Sapling, Wall Mount Bell Controller, LENSBELLWM"** | Amity's paging quote (2025-05-27) sells "ASAPLING Wall Mount Bell Controller" with no model; EDC's answer lists "Wall Mount Bell Controller, Quantity 1 - LENSBELL WM" with the head end and draws no detail (PAGING Bethany p3). Plot printed the SMA 3000 900 MHz master clock (round 5 gap 1). |
| The head end's drawn amplifier when AMP Devices replace it | **Changed: the printed V17 draws the AMPs' model in the amplifier's space, and in the spare when its closet has two. An amplifier detail (V18) prints its bought model's own watts and cabinet board, and a speaker detail's far amplifier is the model that feeds its zone** | Amity sells two NQ-A4120 a school (PAGING Bethany p3, "Amps, Quantity 2 - LENSNQA4120"); the BOM already bought only those, and they ride in the head end's cabinet (bom-cabinets.ts). V02 drew an NQ-A4060-G2 (round 5 gap 2). |
| The one more LENSUPS1500 (`gear add UPSE`) on the BOM | **Changed: System Paging, not Network** | EDC lists "UPS (Battery Backups), Quantity 2 - LENSUPS1500" with the Nyquist gear (PAGING Bethany p3). |
| An owner's closet with a few drops, after a box is added on its wall | **Changed: a box added on the wall (no rack units, like `gear add UPSE`) leaves the owner's patch panel and rack the owner's, with no cable manager.** A change to the rack itself still makes it EDC's fill | The round 5 log blamed `closet land-all`; the real trigger was `gear add UPSE`, run before it. The evidence agrees: Great Meadows (hub job 163 gap 5) lands a LENS head end's few drops in the owner's rack with no panel of EDC's; Amity's sale and EDC's answer buy no patch panel or cable manager (PAGING Bethany p3); Beaufort (hub job 111 gap 3) and New Hanover (hub job 107 gap 5) leave an owner's closet gear the owner's. Only a cabling job, where every new drop is network gear, buys EDC's panels (Trenton McKnight, job 172 gap 4), and Amity's drops are LENS and clock gear. Not an owner's call. |

### Owner's call (KAL-805)

| Question | Evidence both ways |
| --- | --- |
| The Nyquist head end's wall cabinet: Middle Atlantic MA-EWR-10-17SD (10U) or SBX-7 (7U)? | Amity's sale and EDC's answer name LENSNQMASBX7, "MA SBX7 Wall Mount Cabinet" (PAGING Bethany p3). Middle Atlantic's SBX-7 sheet: 7 spaces, 15.5 H x 22.3 W x 17 D in, locking door. EDC's ClickUp paging quotes (paging-design.md 0), CPC High Point (hub job 23) and Rumson (hub job 145) name the MA-EWR-10-17SD. V17's drawn stack (switch, two shelves, vent, two 2U amplifiers) is 8U, more than the SBX-7 holds. Default kept: MA-EWR-10-17SD. Say if a LENS-bundled Nyquist sale should take the SBX-7. |

## Settled 2026-11-23 (KAL-612 fixes 28, blind test set 2 jobs 01 and 02)

| Rule | Call | Why |
| --- | --- | --- |
| A TD53 intercom door with a strike and a door contact and no REX | **Added: library A39**, the strike released by Verkada's security relay (ACC-IOX-RELAY) in the IDF. Cables: A1 home, G1 (RS-485, White A, Green B) and L4 (18/2, the relay's wet 12 VDC on NO and COM) to the relay, L3 to the intercom's IN 1 | EDC's Beaufort County Schools design, first issue (WHS Design.pdf pp.1-2; SOW 3 and 4A; both calculators: TD52/TD53, ACC-IOX-RELAY, ACC-INT-ANGLE-2, no REX, no lock supply). Verkada's ACC-IOX-RELAY install guide pp.6, 7, 10, 11 (secure side, RS-485 link, 12 VDC 20 W in, wet 12 VDC 0.75 A out, fail secure on NO and COM). Every library TD53 door had a REX (A9) or no contact (A29). EDC's SOW names no RS-485 run; Verkada's guide says the relay talks to the intercom over RS-485 only, so A39 adds G1. |
| Lock Power at door | **Changed: the BOM buys one Altronix AL175ULX at each door set "at door" whose lock is new** (no batteries). A door whose lock power cable is reused, a takeover door or a door with no lock buys none; a typed AL175 or lock power supply line stands instead | Beaufort (blind test 2 job 01, bug B1): after Issue's own "a supply at the door may be the better buy" advice, the set bought no supply at all. EDC buys the AL175ULX for one or two intercom strikes (Precision Textiles 91, Good Counsel 94). |
| Riser, Lock Power at door | **Changed: L4, E1 and E2 that end on the door's own supply are not home runs on the riser**, as the Cable Schedule already said | Beaufort bug B2: C01 drew "(2) A1, (2) L4, (2) E1, (2) E2" from the IDF. |
| TD53 and TD63 angle mounts | **Added: one ACC-INT-ANGLE-2 per TD53, ACC-INT-ANGLE-3 per TD63** on a wall; none on a pedestal, the surface conduit mount, or where the Device says flush | Beaufort WHS and CMS calcs ("ACC-INT-ANGLE-2 facing walkway", 4 of 4), Good Counsel 94 (2 of 2), South River 116, Somerset 07, Precision Textiles 91 (TD63, ANGLE-3). |
| A card box with new Verkada readers | **Added: one ACC-EV3-1, "Verkada EV3 Encrypted Cards (Qty 100)", per job with a new Verkada AD reader** | OneKey Hackensack calc (blind test 2 job 02: 9 doors, 1 box); Union Catholic 147, Hoboken 171, Pinelands 161, Davion 01, Somerset 07, Berje 136 (all bom adds). |
| An NTS plan Sheet with Blocks and no floor plan | **Changed: Issue notes it as a schematic, not a fault** | OneKey Hackensack (blind test 2 job 02): no floor plan came in, so the doors sit in a row on an NTS door map; Issue failed the set with no way to say a schematic was meant. |
| Plot's first pick of AC43 boards (OneKey gap 14) | **Kept** | Verkada ended AC42 sales 2026-07-16 and EDC's calculator uses the AC43 from September 2026 (panel-layout/catalog.ts). EDC's OneKey calc (July 2025) predates that. Doors land on the nearest ACP, as `device add` says; the 3, 2, 4 split came from three ACP spots on a schematic, each inside four doors. Not a rule error. |

### Owner's call (KAL-612 fixes 28)

| Question | Evidence both ways |
| --- | --- |
| A TD53's strike release: Verkada's security relay in the IDF (A39), or a 12 V supply in the IDF switched by the TD53's own relay 1? | First issue (6/24/2026, SOW and both calcs): ACC-IOX-RELAY in the IDF, 18/2 to the strike; Hardyston 129, OLSS 138 and Union Catholic 147 buy an IOX relay per TD53; Verkada's relay guide p.7 puts it on the secure side. Rev B (8/14/2026, "Wire Diagram for Intercom and 12V PS.pdf"): no relay; a 12 V 2 A plug-in supply in the IDF, its + through the TD53's Relay 1 COM and NO at the door to the strike (12 V 250 mA), inside the TD53's 30 VDC 1 A dry rating (TD53 guide p.3). Default: A39 (the relay), the issue the test scores and the one Verkada's guide backs for the unsecured side. Say if Rev B's wiring should be its own Typical. |
| A rain hood on an outdoor TD53 that also gets the angle mount? | Beaufort buys 4 angle mounts and no hood on 4 exterior doors. Good Counsel 94 buys 2 angle mounts and 1 hood. Berje 136 buys a hood on each outdoor intercom (and conduit mounts). Default kept: the hood stays on an outdoor intercom beside the angle mount. |
| A card box on a job of intercoms alone? | Clifton 35 (two TD33s) buys one ACC-EV3-1; Beaufort, Good Counsel 94 and Precision Textiles 91 (intercoms alone) buy none. Default: no box without an AD reader. |

## Settled 2026-11-23 (KAL-612 fixes 30, blind test set 2 job 05: Eastern Regional HS paging)

| Rule | Call | Why |
| --- | --- | --- |
| A typed Model that only runs on past the row's part number in the same word | **Changed: buys the typed model** (CSD2X2VR stays CSD2X2VR, not the row's CSD2X2VRU) | EDC buys the CSD2X2VR at Eastern (calculator "eastern_RHS_Nyquist Calc Update March 2025") and the CSD2X2VRU at Schroth (hub job 99). Only a suffix after a dash keeps the row's fuller SKU (CD63 typed on CD63-512E-HW). |
| A cable given a switch but no port | **Changed: Land all lands it on that switch's next free port** | Eastern's IP speakers moved to a second switch were left with no port, Land all said nothing waited, and Issue failed "Not landed" (gap B2). |
| NQ-S1810WBC IP wall speaker with clock | **Added as a library part `bogen-nq-s1810wbc`**; swap-part rewrites the note's PoE class and watts | Bogen's spec sheet (2024-08): "PoE Class 3 - IEEE 802.3af compliant". Eastern's calculator buys 211 (C4000 sheet). |
| 10U wall cabinet for a head end or amplifier in the owner's existing rack (`closet wall --rack existing`) | **Changed: none bought; the head end takes one rack shelf, not two** | Eastern's calculator: MA-EWR-10-17SD 0; the System Surveyor layout puts the head end in the school's own closet. New Hanover (107) and Linwood (112) put their head ends in the existing rack and buy no cabinet. Amity (blind 04) has no existing rack and buys one. |
| PBX integration service and 3-year updates | **Changed: one NQ-C4000PBXI and one NQ-C4SWUP3YR (bundle tier) per C4000 bundle** unless typed | PBXI: Eastern, Amity, New Hanover and Lavallette buy it; Linwood does not. Updates: Eastern, Amity ("3-Year Extended System Software Updates - Bundle-1", solution summary 5.27.25), Linwood and Lavallette buy them; New Hanover does not. Each is the majority. |
| Admin phone, UPS and shelf for an amplifier closet | **Added: a closet with new NQ-A amplifiers and no head end buys one NQ-T1100, one LENSUPS1500 and one LENSSHELF1** | Eastern's calculator buys five of each for the five amplifier areas of the layout (p.1: gray, navy, green, blue, pink). A Nyquist phone homed there, a typed NQ-T1100, or a UPS added on that wall wins. |
| Amplifier sizing | **Added: `closet amps`, read only** | Bogen NQ-A G2 manual: at 70 V the amplifier runs bridged only (2 x 120, 240 or 600 W); 4 x 60, 120 or 300 W is for 25 V; "The combined total power of each speaker tap must not exceed 80% of the rated amplifier power". |

### Owner's call (fixes 30)

| Question | Evidence both ways |
| --- | --- |
| The head end's TL-SG1016PE, HT813 and DDU250 when the head end sits on the owner's network and the job has IP speakers | Eastern's calculator buys none of them (TL-SG1016PE has no row; HT813 0, DDU250 0) and buys the PBX service; its 211 IP speakers ride the school's PoE network. HT813 bought: New Hanover (107), Lavallette (131), Ladacin (99); not bought: Linwood (112), Amity (SIP, set to 0). DDU250 bought: Linwood, New Hanover; not: Amity, Eastern, Ladacin, Lavallette. Plot drops all three only when the head end's closet is `--network others` and the job has IP speakers (Eastern's case); every analog job keeps them as before. Linwood drops its switch without IP speakers; that stays a hand edit. |
| One NQ-A4120-G2 per area at 200 to 218 W (EDC p.1) against the 80% rule | EDC's p.1 puts one A4120 on each area (gray 200 W, navy 142 W, green 216 W, pink 208 W, blue 218 W plus a 74 W A4060). At 70 V each area fits when its zones split over the amplifier's two bridged channels (192 W each at 80%); one area on one channel would pass 80%. `closet amps` packs by channel, so it may suggest more amplifiers than EDC where one zone carries a whole area. |
| A 70 V zone on a single channel of a four-channel NQ-A G2 | Bogen's manual runs 70 V bridged only, so `closet amps` gives each 70 V zone a bridged channel. New Hanover (107) runs three zones on one amplifier, one bridged and two single, and Plot still prints that plan when the amplifier lists three zones. |

## Settled 2026-11-23 (KAL-612 fixes 29, blind test set 2: Lehmann School and Drinq Linq)

| Rule | Call | Why |
| --- | --- | --- |
| The owner's switch, PDU and UPS in the owner's existing rack | **Changed: no maker or model; "Owner's existing ..., field verify".** A new rack with the network by others keeps Plot's sized pick | Lehmann's G01 printed JL677A, AP9562 and SMX2000LVUS "by others" for gear nobody had seen (job 03 bug 1); EDC's answer names no model for the school's gear. |
| Land all on the owner's switch | **Changed: no port number; the cable reads "port by owner IT"**. The injector a PTZ lands on stays in G01's Terminations; the Cable Schedule's To does not name it yet | Lehmann (job 03 bug 2): ports 1 to 7 on the owner's switch. The riser already says "port by owner IT" (Isaiah, 2026-10-02). |
| A dome on the wall arm with its pendant cap (N20, N24, N39) | **Changed: buys ACC-MNT-SJBOX-1** | Lehmann's Verkada calculator (3.7, 09.30.2025): 10 ARM, 10 PEND, 10 SJBOX; scope "Arm and Cap with Backbox". |
| The U85402-V2L on a pendant (R27) | **New: WV-QCL101-W, WV-QSR507F1-W and a drop pipe, on Schneider's Galaxy N17 pendant section** | Drinq Linq's i-PRO calculator rows 12, 13, 44; i-PRO's data sheet lists both brackets. |
| Verkada's end-of-sale models on `device add` | **New: CD42, CD52 (and -E) name the CD43 or CD53; CH52-E names the CH53-E** | Verkada's end-of-sale notices (final orders July 31, 2025; February 1, 2026). Lehmann's calculator (v3.7) sells the CD53-E. |
| A PTZ on `device add` | **New: a hint that it records only where it points** | Verkada's "PTZ vs. Fisheye vs. Multi-Sensor Cameras" (info.verkada.com). EDC sold fixed domes, not PTZs, at Lehmann (job 03 gap 2). |

### Owner's call (fixes 29)

| Question | Evidence both ways |
| --- | --- |
| Does a dome on a corner mount (R13, R14 and the corner arm details) buy the square box too? Plot says no. | Lehmann's scope says "Arm and Cap with Backbox" for the corner cameras too, and its calculator counts 10 SJBOX for 10 arms (2 of them corners). First NJ Realty (hub job 122 gap 4) bought no box on corners, the rule R9 keeps. |
| The R27 drop pipe: 1-1/2" NPT up to 1.5 m, or 1/2" up to 8 ft? Plot follows i-PRO. | Drinq Linq's calculator buys `1/2" NTP PIPE up to 8'`. i-PRO's "Installation method for WV-QCL100-W / WV-QCL101-W" takes a 1-1/2" NPT pipe, 1.5 m at most, indoors only. |
| A PTZ hint stronger than a note (a `job check` warning)? Plot gives the note on `device add` only. | Verkada's comparison page backs the note; no maker document says when a PTZ is wrong for a site, so Plot does not fail a job for one. |

## Settled 2026-11-24 (KAL-612 fixes 33, blind test set 2 round 2: Lehmann School and Drinq Linq)

| Rule | Call | Why |
| --- | --- | --- |
| A closet whose recorder is on a wall shelf (one switch's drops, no fiber, EDC's network, Plot's rack size) | **Changed: no rack, cable manager or PDU; the switch hangs on the wall; the UPS is LENSUPS1500 on a wall shelf** | Drinq Linq's i-PRO calculator (3.4, 04.10.2026), Bill of Materials: NVR-SFL-1-20TB-V8, JL686B#ABA, LENSUPS1500a and LENSUPSshelf, no rack, PDU or cable manager. EDC buys the same shelf UPS for small head ends (Davion, Cape May Community Center). Four drops or fewer keep the small fill (Lebanon Library). |
| Resolution of a 4MP camera on the Storage and Bandwidth table | **Changed: 4M, from the catalog's words** | i-PRO data sheets: WV-U2140LA "4MP", 2688 x 1520 (November 2022); WV-U25501-F3L and WV-U15501-V3L "5MP", 2560 x 1440 in 16:9 (October 2025); WV-U85402-V2L "2 x 4MP", 2688 x 1520 a head. Width alone read the 4MP as 5M. Each U-line entry's size, angle, power and indoor or outdoor matches its sheet. |
| The injector a camera Typical's note names | **Changed: the one the closet hangs.** R13, R14: ACC-POE-60WHS-NA. S1 to S3 (PTZ): ACC-POE-60W | The closet hangs the 60 W high-surge one for an outdoor Type 3 multisensor (Haven at Davidson, hub job 119 gap 3) and the plain 60 W for a PTZ (Hardyston, hub job 129 gap 4). R13's note named the 90 W (Lehmann, job 03 bug 4). |
| `device add --dry-run` | **Changed: gives `olderModels` and `ptz` too** | Lehmann (job 03 bug 2): the hint helps most before the write. |
| A Wipeout's color on a PDF plan | **Changed: `--color plan` reads the PDF page (pdf.js draws it), toned as the plan prints; `--pick x,y` reads one point** | Lehmann (job 03 bug 1): a System Surveyor aerial is a PDF page; the tester sampled the faded render by hand. The tone follows Issue's own steps (print.ts, print-underlay-pdf.ts). A PDF plan still takes paper unless you ask. |
| A dome on an outside corner (N5) | **Changed: ships in the library, and buys ACC-MNT-SJBOX-1.** R13 and R14 keep no box | Lehmann's scope: "2 of 10 will be mounted on Corner, Arm and Cap with a Backbox" (E-CAM-02, -04; SOW p.1 item 3a), ten SJBOX for ten arms (Verkada Calc 3.7). First NJ Realty's corners with no box were the multisensor's large arm (hub job 122 gap 4). The two jobs differ by mount, so fixes 29's owner's call splits that way. |

### Owner's call (fixes 33)

| Question | Evidence both ways |
| --- | --- |
| The patch panel in a closet with a shelf recorder and no rack | Drinq Linq's calculator buys no patch panel; its "Prof Services - Cabling Parts & Labor" lump ($1,400) may hold one. Plot keeps the panel on the wall, as a closet with no rack (`--rack none`) does, so each drop still lands on a port. `gear hide PP-1` takes it off. |
| The data rate of a 4M camera | EDC's storage calculator (Calvary Old Bridge) prints only 4K and 5M rows. Plot takes the 5M figure, 3,010 Kbps, so a recorder is never sized short. A 4MP figure from i-PRO's own tools would lower it. `device set --recordKbps` sets it per camera. |
| A Wipeout's color on a picture plan in Photo or Faded | Plot prints a picture plan's Wipeout at the color the picture has, as before (test/wipeout.test.ts reads the raw grass color on a plan it measured as Photo). Issue paints Wipeouts after the plan's tone, so on a Photo or Faded picture the patch prints darker than the plan round it, as the PDF one did. Toning it too needs that test changed. |
| The PTZ's injector | CP63-E data sheet p.6 lists ACC-POE-90W-NA; EDC's Hardyston calculator buys ACC-POE-60W, which Plot hangs. The note follows the closet. |

## Settled 2026-11-24 (KAL-612 fixes 34, blind test set 2 round 2 job 05: Eastern Regional HS paging)

| Rule | Call | Why |
| --- | --- | --- |
| A blank port on the owner's switch | **Changed: Issue and Land all read it the same way.** A switch is the owner's when its wall box is set `--by others`, when it is marked by others, or when its closet is the owner's rack on the owner's network; `--by edc` makes it EDC's. A blank port is no port, never "port 0". | Fixes 29 (Isaiah, 2026-10-02: the owner's IT gives the port). Round 2 bug B1: once SW-MDF had a model, Issue read 40 blank ports as "port 0", and SW-1 set `--by others` still failed "Not landed". |
| An amplifier closet's own UPS | **Changed: drawn on its wall layout (G01, G02) and bought from it; `gear add UPSE` there buys one more; the UPS check names that closet's own UPS** | Eastern's calculator buys one LENSUPS1500 per amplifier area (fixes 30). Round 2 bug B2: `gear add UPSE` took the place of the closet's own, so 14 A rode on one 1500 VA UPS (1500 VA at 80% and 120 V carries 10 A) with no warning. |
| PoE budget of the owner's switch with no model | **Changed: `plot check` says it does not know the budget and asks for it, instead of using the TL-SG1016PE's 110 W** | Round 2 bug B4: the TL-SG1016PE is the head end's own switch, which this job does not buy. The owner's switch is unknown until the owner's IT says. |
| Head end and amplifiers in the owner's existing rack on the wall layout | **Changed: listed on a shelf and "in the owner's existing rack", no 10U cabinet** | Fixes 30 already buys no MA-EWR-10-17SD there (Eastern's calculator: 0; New Hanover 107, Linwood 112). G01 still listed each amplifier "in a 10U Wall Cabinet" (round 2 gap 10). |
| LENSSPKR8 typed on a Device whose Typical draws Bogen's MB8TSLVR | **Changed: the BOM row reads Bogen MB8TSLVR, "EDC LENSSPKR8"** | Eastern's LENS Paging Calculator sells 31 LENSSPKR8, "Angled Metal Wall Speaker with Volume Control (EDC Preferred Speaker)"; its System Surveyor BOM lists the same 31 as Bogen BOG-MB8TSLVR. With no such Typical, LENSSPKR8 stays EDC's own stock (a test pins that, `test/kal-670-library.test.ts`). |
| The outdoor cabinet speaker ("armadillo", V25) | **Changed: buys Bogen A6TWHT (white)** | Bogen sells the A6T only by finish: A6TWHT and A6TBLK (Bogen A6T spec sheet; ADI BO-A6TWHT; Full Compass sells the A6TWHT as the "Armadillo Speaker"). Eastern's System Surveyor BOM buys 11 "A6TW" (its LENS tool: 11 "Model A6T"); Saddle River typed A6TWHT. Set 1's paging jobs (Amity, NWR7) buy no outdoor cabinet speaker. A typed A6TBLK still wins. |

### Owner's call (fixes 34)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| One NQ-A4120-G2 in every amplifier area, or amplifiers sized by watts? | Eastern hangs an NQ-A4120-G2 in each of its five areas plus one NQ-A4060-G2 (layout p.1; calculator B36, B37). Amity buys two NQ-A4120-G2 for its one closet a school (PAGING Bethany p3). Rumson (hub job 145) runs six NQ-A4060-G2 and no A4120; Linwood (112) three amplifiers a school. | Bogen's 80% rule stays. `closet amps --per-area` shows EDC's area layout (each closet's first amplifier at least an NQ-A4120-G2) with its own commands. |
| Should LENSSPKR8 be Bogen's MB8TSLVR everywhere, not only where the Typical draws it? | Eastern's two files tie them (31 and 31). Specialty Steel's calculator and NWR7's notes name no maker part, and a test pins "EDC's own stock" for the bare number. | Only where the Typical draws the MB8TSLVR. Say so to make it every LENSSPKR8; that changes the pinned test. |

## Labor estimate (KAL-612 fixes 31, blind test set 2)

Rates and cells: `docs/research/labor-rates.md`. The owner chose (2026-11-23) labor in Plot Nightly only, built for EDC's calculators; it is one table and
one export (`plot labor`), easy to change or drop.

### Owner's call (labor)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Access control crew rates | OneKey's calculator (V1.4 CORP, 07/01/25): door $175, wiring $150, head end $150 (LaborCalc B17, B18, B40). Beaufort's quote tool (06/15/2026) and OWNCS's V2.1.3 (09/16/2026, Labor Database RATE.DOOR_TECH, RATE.WIRING, RATE.HEADEND): $300, $180, $250. Hours are the same in all three | **Changed (fixes 37): V2.1.3's $300, $180, $250**, the newest calculator and two jobs of three. Training keeps $900 a half day (B47). Change with `plot-labor-rates.json` |
| i-PRO camera hours: CORP PRICE sheet or Labor Calculator | Drinq Linq's file holds both. CORP PRICE (indoor 1 h, outdoor 2 h, run 2 h, NVR 2 h, VMS 8 h, switch 5 h) is the 89 hours EDC sold. Its Labor Calculator (indoor 0.62 + 2.15 h, outdoor 0.62 + 6 h, run 2.9 h, NVR 24.44 h) was left at zero, minimums only | CORP PRICE, what EDC priced the job with |
| A lock by others | EDC's calculator counts the locking mechanism's install; OneKey's reused locks are N/A. Plot's library door Typicals mark the strike by others | No hours, and the estimate names the doors |
| Electric strike with no rim or surface word | The calculator splits recessed (3 h) and rim surface (2 h); Beaufort chose rim for its door | Recessed, unless the part says rim, surface or HES 9400 to 9600 |
| Exterior door | The calculator has EXTERIOR 0.5 h and INTERIOR 0.25 h. OneKey's EDC calc put all 9 doors as INTERIOR, though its customer named 3 exterior | Exterior when the Location, Door, Description or Typical says exterior, outside or outdoor |
| Which calculators a job uses (Nightly) | EDC picks one calculator file per system it quotes: OneKey used the AC calculator, Drinq Linq the i-PRO one, Lehmann the Verkada one, Eastern Regional the Nyquist and LENS tools. No file says how to pick for a mixed job | The ones the job's Devices call on, plus any the title block's Systems name. The job can change it |
| An intercom door's hours | Beaufort's intercom quote tool has the same Labor Calculator rows as the AC calculator, INTERCOM reader type 2 h. OneKey's AC calculator also has INTERCOM | Counted under the Intercom tool, at the AC rows, so turning the Intercom tool off takes them out |
| Analog speakers on a Nyquist head end | The Nyquist calculator's per-device line names analog speakers (C4000 E51). The LENS paging tool has its own speaker hours (P92 to P101) | Nyquist's 2 hours each when the job has a Nyquist head end or device; LENS hours otherwise. Speaker wire runs have no rate |

## Settled 2026-11-24 (KAL-612 fixes 32, blind test set 2 round 2)

| Rule | Call | Why |
| --- | --- | --- |
| A39's security relay in the closet | **Added: each A39 door hangs one ACC-IOX-RELAY (SR-1, SR-2) in its closet**, on the wall layout, Equipment to fit, Terminations (G1 and L4 land on it) and the riser. The BOM still buys it with the intercom | Beaufort first issue: "Two (2) Verkada ACC-IOX-RELAY installed here [the IDF]" (WHS Design.pdf pp.1-2 IDF note; SOW 3A). Size from Verkada's ACC-IOX-RELAY datasheet p.1 (3.1 x 1.2 in, 1.9 in long, 10 to 13.6 VDC, 20 W max) |
| The relay's 12 VDC supply | **Added: one 12 VDC supply a relay, by others**, on the wall beside it and as a by-others BOM line | Relay install guide p.6 (12 VDC, 20 W max, ACC-WA-30W/12V or another 12 VDC 30 W supply). Beaufort SOW 4A gives the wiring sub "Provide 12V power feed as required for the relays" |
| Labor, intercom doors with no panel in the job | **Changed: each intercom door counts every row** (install, side, lock, wiring), and the closet it homes to counts as an AC closet | Beaufort's two calculators: C25 = 1 closet a school with no Trove at all; C3 NEW, C6 EXTERIOR, C7 rim strike, C8 new wiring on each intercom door |
| Labor, a lock typed with `--lockModel` | **Changed: counts at its lock row**, even where the Typical draws the lock by others, as the BOM buys it | Beaufort calcs C7 "RIM Surface Strike" 2 h on the doors that get an HES 9500 |
| Labor, indoor or outdoor camera | **Changed: as the Camera Schedule's In/Out prints it** (Location, then Typical), not as the model is rated. The Camera counts box keeps the model | Drinq Linq CORP PRICE: 16 indoor, 11 outdoor, though 21 of the cameras are outdoor-rated |
| Labor, Nyquist amplifiers | **Changed: an amplifier is a device on E51**, not a system controller on E50 | Eastern Regional Nyquist calc C4000 E51: "Analog SB/Matrix Mixer/IO Cont/ Amps - Per Device" |

### Owner's call (fixes 32)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The RS-485 run (G1) from a TD53 to its security relay | Beaufort's first issue (SOW 3A, both calcs) names Cat6 and 18/2 only. Verkada's relay install guide p.10: the relay talks to the intercom over RS-485 only, shielded cable. Beaufort Rev B (8/14/2026) drops the relay for exactly this reason: "Using it would require a local 12V supply plus an RS-485 homerun from each intercom" | Keep G1: the maker needs it and EDC's own Rev B says so. Say if A39 should leave it to the field |
| The relay's 12 VDC supply: by others or bought | First issue: the wiring sub provides it (SOW 4A). Rev B: EDC supplies a 12 V 2 A plug-in supply a door (UltraTech 0E-PPS12V2AS) | By others, one a relay, as the issue the test scores |
| A per-door "who does it" field (EDC, wiring sub, locksmith, school) | Beaufort's door notes say "EDC will replace the current non-electric latch" and "EDC will install a new TD53" (WHS Design.pdf), while the SOW gives the strike retrofit to the locksmith sub and the cable, EMT and back boxes to the wiring sub, by discipline for each school, not per door (SOW 4A to 4C). The two disagree, and neither is a per-door field | No field. The split stays in the Systems Description and door notes. Say if you want a per-door field, and which trades it lists |
| Nyquist system controllers: one or two for Eastern Regional | C4000 B50 = 2 and B54 = 2 (two controller installs, two trainings) for one school; the layout shows one head end | One a PA head end (Plot now counts 1, was 4 with the amplifiers) |

## Settled 2026-11-24 (KAL-612 fixes 35, blind test set 2 round 3 job 06: Hillsdale Memorial Park)

| Rule | Call | Why |
| --- | --- | --- |
| Hand-holes and conduit for the GC | **Changed: a hand-hole figure (draw.io's octagon) for a Hand-hole (by GC) Block that `block find hand-hole` tells you how to make (HH tags), a Site Work by GC table on the Legend, and `pathway gc` (hand-hole count, conduit feet by size)** | EDC's Hillsdale design (p. 1): a red octagon at every pole, "Ground Hand-Hole Conduit Junction Box to be installed by GC", and 2.5 in and 1.5 in underground conduit by the GC, each in its legend. The calculator buys none of it, so the hand-hole stays out of the BOM, the count check and the spec questions. The octagon is draw.io's `mxgraph.basic.octagon2` (JGraph, Apache 2.0). |
| A pole enclosure's backbone | **Changed: new 6-strand OM3 fiber (N1), even in the MDF's own Building** | Isaiah, 2026-10-02 (pole switch on fiber, NetWay SFP); Hillsdale bug 1: two pole enclosures got indoor CAT6 (A1). |
| Pole Typicals' cable | **Changed: R17, S1, R21 and R25 start on A7 (outdoor, direct burial)** | N12 and Q3 already do (cable-codes.md rule 12); Hillsdale bug 3. |
| Extended-reach outdoor CAT6 | **Changed: new code A8, Paige 258320804 (GameChanger), 656 ft. It joins a job's Cable Types only when a Device or a Typical is set to it, so a new job seeds as before (test/typicals-model.test.ts pins the seed list)** | Hillsdale's Verkada calculator 3.7 buys 3 x 1000 ft Paige 258320804, and its drawing runs every pole home on "3000' Gamechanger Direct Burial Cat6". Paige's data sheet: 22 AWG solid, gel-filled; 2.5 Gbps and 100 W PoE to 656 ft (200 m). |
| One switch for many PoE++ cameras | **Changed: an EDC Aruba closet of more than four drops with four or more 802.3bt cameras gets the JL809A (600 W, eight Class 6 ports) and no injectors** | Hillsdale's calculator: one JL809A for 12 CH52-E and a CP52-E, no injector. Ladacin (hub job 74 gap 2): JL809A for four CH63-E and a CP63-E. Haven at Davidson (hub job 119): four drops or fewer keep the JL681A and an injector a camera. |
| A pole camera's cable length | **Changed: adds the pole's height (the Camera Schedule's mount height), 2 ft down and 2 ft up out of the trench, and a 10 ft loop, only on a run that goes down the pole to a closet (not to gear on the same pole); an estimate keeps 5 ft steps** | Hillsdale gap 6: Plot's 1,252 ft against EDC's 3,000 ft. EDC draws its pole cameras at 10 ft (P1 to P3). NEC Table 300.5: 24 in of cover over direct-burial cable; the GC note on that job asked a 24 in trench. The loop matches Plot's 10 ft slack at the closet (BICSI's 3 m). |
| `shape text --size` with a bare small number | **Changed: a bare size that would print under 4.5 pt reads as printed points on 11x17, with a warning** | Hillsdale bug 4: `--size 7` printed 3.2 pt and failed the text-height check. A bare size of 9.82 or more stays canvas points, as tests pin. |

### Owner's call (fixes 35)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A pole run past 295 ft: fiber and a pole switch, or extended-reach copper? | Isaiah, 2026-10-02: fiber to a NetWay pole switch (the N13 note, which a test pins). EDC's Hillsdale design runs Paige GameChanger copper up to about 650 ft with no pole switch. | The notes and the long-run warning offer both: A8 to 656 ft, fiber and N13 past that. `device set --cable A8` picks the copper. |
| Surge protector on every pole camera | The pole Typicals' notes and drawings, N12 and Q3 buy a Ditek. Hillsdale's and Wyckoff's (hub job 51) calculators buy none. | N12 and Q3 buy it; R17, S1, R21 and R25 do not yet (held back, see the row below on their Ditek). `typical edit --patch` adds the row on a job that wants it. |
| How many PoE++ cameras make the JL809A worth it | Hillsdale (13 cameras) and Ladacin (5) buy it; Haven at Davidson (4 drops) buys the JL681A and injectors. No EDC job between 4 and 5 drops. | Four or more 802.3bt cameras in a closet of more than four drops. `gear set` picks another switch. |
| The loop at a pole's hand-hole | Plot's 10 ft slack (BICSI 3 m) against campus outside-plant specs: University of North Dakota 27 10 10, 3.01.H, asks 50 ft of backbone slack in each hand-hole. | 10 ft: a camera drop is not a campus backbone. `device cable-length` types the true length. |
| R17, S1, R21 and R25 and their Ditek (Hillsdale bug 2) | Their notes and drawings ask for the surge protector in the NEMA box, as N12 and Q3 buy. Ditek's data sheets: DTK-MRJPOES for 802.3bt (R17, S1, R25), DTK-MRJPOE (802.3af/at) for R21's CY63-E. test/rebuild-gaps-74.test.ts pins R21's parts and test/outdoor-run-key-extras.test.ts pins every library key. | Keys unchanged: waiting on the owner's OK (asked 2026-11-24); a yes changes the two pinned tests. |
| Should a new job ship the hand-hole Block? | EDC draws one at every pole on site jobs (Hillsdale). test/device.test.ts pins the default Block and Category lists. | Not shipped: `block find hand-hole` and `pathway gc` give the one `block add` command. Say so to ship it; that changes the pinned test. |
| Who digs the trench and sets the hand-holes in the labor estimate | EDC's calculator gives no hours for GC work; the labor estimate lists the hand-holes as "No EDC calculator gives hours for this." | Left to the labor owner (src/document/labor/ is another builder's): the Site work by GC Category could join the furniture in having no hours. |

## Settled 2026-11-24 (KAL-612 fixes 36, blind test set 2 round 3: Ringwood and OWNCS)

| Rule | Call | Why |
| --- | --- | --- |
| A Verkada AC12 at the door | **Added: `plot panel at-door`** puts an AC12 beside each named door, on the door's own drop (`--reuse-cable` makes it the old cable, reused), and lands the door on it. `job check` offers it when the job names an IP reader system (ISONAS, Pure IP, PoE reader) or a Verkada door keeps its old cable while it runs home to a closet panel | EDC Ringwood (Rev A, 3-2-2026) pp.1 to 4: "Cat5e wiring used for iSonos IP reader to be reused for AC12 door controller. POE+ will be required", "Verkada AC12 will be installed and wall mounted near the door". Lopatcong MS (blind test 01): "AC12 for the gym reader. With existing wiring" |
| A door its existing Verkada intercom runs | **Added: library A40.** Only the door contact and its L3 to the intercom's IN 1 are new; the intercom, lock, supply and their cables are existing. No panel port, no door license | Ringwood pp.1, 3, 4, AC-Door-1 at three schools: "The intercom will act as the door controller for this door ... Reuse all locking hardware", "1 Door on existing intercom license", "(3) Dpi Sensors". Verkada TD53 install guide p.20: "DPI must connect to IN 1" |
| An Aiphone IX-DV on a Mercury door | **Added: library A41.** The station's output 1 closes a supervised panel input (1 k series and parallel resistors at the station); the panel switches the lock supply. Desk station model IX-MV7-W names Aiphone | OWNCS (Rev G, Option A, 11-17-2026) SEC-K01 p.8: "The IX-DV built-in contact signals the MR52 in MDF 106. The MR52 operates the lock power supply"; REL-1-01 "IX-DV contact ... MR52 supervised input". Aiphone IX-DV Technical Spec (Form C, 24 V 1 A); IX-MV7 data sheet (PoE 802.3af Class 0) |
| Locks EDC buys as allowances | **Added: library A42** (Schlage ND80EU-RX lever, EPT-10) **and A43** (Von Duprin 9927-EO with RX, M996L motorized trim, EPT-10, per leaf). Bought, and their rows say allowance | OWNCS Parts Calculator: ND80EU-L-626 with RX, 9927-F-EO x 3' x 626, M996L-R/V-06-626, EPT10-689, 12 for 12 leaves; SEC-L01 note 1 "Hardware remains an allowance pending the approved door schedule". Schlage ND-Series Electrified data sheet 104999 |
| A gate bought new on a retrofit | **Added: a `job check` hint** when a gate is all new while other access doors are not. `device status ... replace --keep lock,contact,rex` already drops its strike, panic bar and EPT-2 | Ringwood p.4, Hewitt AC-Door-3: the iron gate door is an existing electrified door, hardware reused |
| `closet spot` on a closet whose place is unknown | **Changed: the place reads assumed**, not known, and the reply says so. The Pending RFI Log asks to confirm the room. `--place` sets it outright | Blind test 2 job 07 bug 1: the run lost all four "Name the room for MDF" rows. A tag at a guessed spot is a guess (Amity, KAL-714: EDC's "Assumption Per Seo") |
| Site and address on a campus | **Changed: `job check` compares them within each building**, as the docs say a campus's site and address belong to a building | Blind test 2 job 07 bug 2: four schools with their own addresses failed unless each Sheet was `sheet own-site` |
| A PoE finding with no paging | **Changed: it starts "PoE:"** unless every Device it names is paging or clock | Blind test 2 job 09 bug 1 |
| The security relay the BOM buys for an intercom door | **Added: the printed detail draws it** (A9, A11, A17, A22, D2 and the other Verkada intercom doors with a release pair on relay 1): the ACC-IOX-RELAY in the door's junction box on the intercom's RS-485, its dry output on the release pair, keyed in the parts list, with its 12 VDC supply by others in the notes. The release pair keeps its code and far end, so the Cable Schedule is unchanged | Blind test 2 job 09 bug 2: the BOM bought it and the detail did not draw it. EDC buys one a Verkada intercom door (Berje Carteret, hub job 136 gap 5; Hardyston 129; OLSS 138; Union Catholic 147). ACC-IOX-RELAY install guide p.7 (secure side, in a junction box), p.10 (RS-485, White A, Green B), p.6 (12 VDC 20 W; dry output 1 A 30 VDC) |

### Owner's call (fixes 36)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| An owner's switch with no known PoE budget | Job 09: the PoE warning fails `job check`, and only a made-up switch model clears it. EDC asks the owner's IT, which is a question, not a fault | Still a fault. Say if it should pass as owed, like a TBD length |
| Mercury MP1502 host with MR52 boards in two closets | OWNCS p.1, p.2, p.5: one MP1502 with one MR52 in MDF 106, three MR52 in IDF 312, each in an MC-T2MK7F8MC | No change: `panel set --model MP1502`, `panel set <IDF panel> --controller <host>` and `panel set --enclosure` already build it |

| LENS paging crew in a Nyquist job | OWNCS (set 2 job 08) prices its LENS install day at $1,800 (row 130, "keep the unit rate at or below $1,875"); Eastern Regional's LENS tool has $2,400 (F107) | Owner's call (fixes 37): Plot keeps $300 an hour (F107). Change with `plot-labor-rates.json` (crew `lens-install`) |

## Settled 2026-11-24 (KAL-612 fixes 37, blind test set 2 job 08: OWNCS paging)

| Rule | Call | Why |
| --- | --- | --- |
| Analog paging backup path | **Added: `closet backup` hangs the set**: a TPU250 for each line voltage (one more each 200 W), an RB1224 a zone, an AL600ULACMCB, two RBSNTTL, a BC100, and a VAR1 on a PRS40C for a gym zone | OWNCS Nyquist PA Rev G p.1 and p.6 (2 TPU250, 8 RB1224 for 8 zones, RBSNTTL + BC100, AL600ULACMCB, VAR1 + PRS40C); Bogen TPU manual 54-5900-01E p.11 (250 W, 25 V and 70 V) |
| DDU250 beside a placed Nyquist phone | **Changed: kept when a TPU250 hangs in the head end's closet**; still dropped otherwise (Amity, Lavallette) | OWNCS p.7 draws the DDU250 on its own lead to the backup relays; RFP section 5 asks for "an analog microphone or equivalent independent failover path" |
| NQ-ZPMS-G2 gooseneck mic | **Added as a Nyquist product**; like the NQ-T1000 it is the office's paging station, so no NQ-T1100 beside it | OWNCS p.7 M-1-02, no admin phone drawn; Bogen's NQ-ZPMS-G2 information sheet (2026-01): gooseneck, PoE or PoE+ |
| Speaker by room | **Added: a new SPK with a grid, lay-in, drop or ACT `--ceilingType` takes V20 (CSD2X2VRU); one whose Location says stair takes V22 (MB8TSLVR)** | OWNCS p.1, p.3 and p.4: 79 CSD2X2VRU in lay-in ceilings, 6 MB8TSLVR at the stairs |
| A speaker's tap and line voltage | **Added: `device set --tap "2 W @ 25 V"`**; `closet amps` then packs 25 V zones on single channels (OWNCS: 3 amps, not 4) | OWNCS p.6: 25 V, 2 W taps (4 W cafeteria), gym 70 V |

### Owner's call (fixes 37)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The speaker default: 8 in round at 70 V 1 W, or 2x2 drop-in at 25 V 2 W | Amity (set 1 job 04) and NWR7 (set 1 job 05, a tie-in to existing speakers) sell LENSSPKR2, the 8 in round, at 70 V. OWNCS (set 2 job 08, a new build with lay-in ceilings) draws CSD2X2VRU at 25 V, 2 W | Keep V11, LENSSPKR2, 1 W @ 70 V; the agent says the room with `--ceilingType` and the tap with `--tap` |
| Head end cabinet | OWNCS buys one SR25UB 25U cabinet on a MID-U1 shelf, amps on a PA backboard, and "Owner IT supplies active LAN and rack UPS/PDU". Plot's head end Typical (V3, KAL-694) buys a MA-EWR-10-17SD 10U wall cabinet, and each amplifier closet one more | Not changed: each head end still buys its 10U cabinet. Ask whether EDC's 2026 Nyquist head ends go in a 25U floor cabinet |
| A room on the plan with no speaker | OWNCS covers ADA restrooms, janitor and IT closets and storage; Amity and NWR7 leave such rooms out | No check: Plot reads room names as loose page text with no room outline, so it cannot tell which room a speaker covers |

## Settled 2026-11-24 (KAL-612 fixes 38, blind test set 2 round 4: Drinq Linq 04 and Hillsdale 06)

| Rule | Call | Why |
| --- | --- | --- |
| A camera closet's head end (every drop a camera, EDC's network, Plot's rack size, one switch, no fiber or rack recorder, more than four drops, the switch inside a 1500 VA UPS's 10 A) | **Changed: the switch in EDC's 6U wall rack (Echogear EGAV-PRE6U600D), EDC's 1500 VA UPS on a wall shelf, no patch panel, cable manager or PDU.** With a shelf recorder, no rack, as before | Hillsdale's Verkada calculator 3.7 (Parts Calculator rows 42 to 47): LENSUPS1500a, JL809A, "ECHOGEAR 6U Compact Wall Rack", for 12 cameras. Drinq Linq's i-PRO calculator 3.4 (Bill of Materials): JL686B#ABA and LENSUPS1500a for 27 cameras. Paterson Charter (hub job 164 gap 5): JL809A and a LENS 1500 VA UPS and shelf for 26 cameras. None buys a patch panel, cable manager or PDU. Plot bought a 12U rack, NM2, AP9562 and a 2000 VA SMX2000LVUS. Echogear's only 6U wall rack is the EGAV-PRE6U600D (echogear.com, read 2026-11-24) |
| The UPS's size | **Sized from the load**: the shelf UPS only when the switch draws 10 A or less (1500 VA at 80 % and 120 V), else the rack kit's 2000 VA UPS | The same 10 A rule the paging UPS check uses (paging-check.ts). A JL809A draws 6.6 A |
| A shelf UPS in a closet with no paging gear | **Changed: System Network, part LENSUPS1500a** | EDC's camera and access calculators write LENSUPS1500a (Drinq Linq Bill of Materials C13; Hillsdale row 42; Cape May's three camera calculators; River Edge; Avon). Its paging sales write LENSUPS1500 (Amity, Bethany p3, Kuhl), which a paging closet keeps |
| A UPS with no rack | **Changed: "Backs up" names the switch and recorder** ("Backs up NVR-1 and SW-MDF") | Drinq Linq round 3 bug 2: "Backs up the rack" with no rack |
| Extended-reach CAT 6 (A8) in the closet | **Changed: each A8 run takes its switch port like A7**, so the gear list, G01's Terminations and the switch pick count every camera | Hillsdale round 3 bug 1: 5 of 10 cameras counted. The Cable and Patching Schedules already put all 10 on SW-MDF |
| JL809A's amps | **Added: 6.6 A** (790 W at 120 VAC) | HPE Networking Instant On Switch 1960 QuickSpecs (a50002593enw): JL809A maximum power rating 790 W at 100-127 V, input 7.9 A. Hillsdale round 3 bug 2: the rack power table totalled 0.00 A |
| Cable boxes | **Checked, no change: each cable kind rounds up to whole boxes on its own** | A box holds one cable. Every EDC calculator orders by part: Hillsdale buys 3 x 1000 ft of Paige 258320804 (row 44), its one cable for the site |
| Labor: project management and the cabling minimum (Nightly) | **Added.** Verkada: project management $14 a camera and $110.50 a switch, at least $50; the camera set-up line keeps 60 % of its 0.15 h and the switch 90 % of its 4.9 h, so nothing counts twice; cabling topped up to $2,800 ($1,400 under 5 cameras). i-PRO: $1,400 cabling and $50 project management a job | Verkada 3.7 Labor Calculator I6:J9, C16, C19 (Hillsdale: $278.50 PM for 12 cameras and a switch, $252 set-up). i-PRO 3.4: Drinq Linq's Parts Calculator J59 and J62, from its Labor Calculator's floors C24 and C27 with its inputs left at 0 |

### Owner's call (fixes 38)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A patch panel in a camera closet | Drinq Linq, Hillsdale, Paterson, Lebanon Library (hub job 155) and OLSS (hub job 138) buy none. Cape May's Community Center, Welcome Center and Police calculators each buy SEMUP6F1-24L-RS panels (hub job 04 gap notes) | None (the newer and larger set). `gear add <job> <closet> PP6` adds one. A closet of four drops or fewer keeps the small 4U fill and its panel (Lebanon's tests pin it) |
| A rack for a camera closet's one switch | Hillsdale buys a 6U wall rack; Paterson and Drinq Linq buy none (Drinq's switch sits by its shelf recorder) | The 6U rack, unless a shelf recorder is on the wall. `closet wall --rack none` hangs the switch on the wall |
| Where the 1500 VA UPS sits | Hillsdale's and Drinq Linq's shelf line (LENSUPSshelf) is at qty 0; the Echogear rack comes with two 1U shelves, so EDC may stand the UPS in the rack | On a wall shelf beside the rack, as fixes 33 drew Drinq Linq's |
| The i-PRO floors on top of CORP PRICE | EDC billed both on Drinq Linq ($1,400 and $50), but only because its Labor Calculator was left at 0 while CORP PRICE carried the hours | Billed, as EDC did. A company sets either to 0 in `plot-labor-rates.json` |
| One cable for a site whose long runs need A8 | Hillsdale runs GameChanger to every pole, short or long (3 boxes, one kind). Plot's pole notes keep runs of 295 ft or less on A7 | No change: A7 under 295 ft. `device set --cable A8` on the short runs orders one kind |
| The shelf UPS's part on the drawing | The BOM prints LENSUPS1500a for a camera closet; G01's key and `gear list` still print the catalog's LENSUPS1500 (test/kal612-fixes-33.test.ts pins the gear list) | Left: the BOM is what EDC orders from |

## Settled 2026-11-24 (KAL-612 fixes 39, blind test set 2 job 07: Ringwood Verkada doors)

| Rule | Call | Why |
| --- | --- | --- |
| PoE injector for an AC12 on the owner's network | **Changed: none bought**; the AC12's 30 W counts on the owner's switch in `job check`. On EDC's network each AC12 still buys an ACC-POE-60WHS-NA (KAL-623) | Verkada help center, "Power I/O on the AC12": runs on PoE (802.3af, 802.3at 30 W or 802.3bt 60 W) or 12 V DC; "PoE Passthrough on the AC12": only passthrough needs 802.3bt. EDC Ringwood (Rev A, 3-2-2026) pp.1 to 4: "POE+ will be required to power the AC12 unit"; SOW 2 leaves switches and PoE injectors out |
| AC12 at the door, labor | **Added: 1 h each** (the closet AC12's row) and a new CAT 6 to it at C34 | EDC Access Control Labor Calculator (OneKey V1.4, LaborCalc C26 "Verkada AC12 1"). Ringwood has no calculator |
| A door on A40 (its existing intercom runs it), labor | **Changed: monitor only** (C6, 0.25 h), no reader status or type rows | Ringwood p.1, p.3, p.4 AC-Door-1: no reader, only a new DPI. LaborCalc C6 "MONITOR ONLY" |
| Parts and licenses on a job of several sites | **Changed: the Where column gives each site's share**, "10 Blocks (Martin J. Ryerson MS: 3, ...)" | Ringwood pp.1 to 4: a Proposed Hardware box and a license box on each school's page |
| Ask which doors already have an intercom | **Added: a Pending RFI Log row** for each building with reader doors when the job's words say an intercom is there today and no door there is on an intercom Typical yet; one row for a door whose own words name an intercom | Ringwood task: "intercoms at some main entrances"; EDC kept Ryerson's and Erskine's AC-Door-1 on the existing intercom (pp.1, 3). The doors are not named in the inputs, so Plot asks |

### Owner's call (fixes 39)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| An injector for each AC12 on EDC's own network | Varisco, Montgomery CC, Precision Textiles and SFA East Windsor calculators buy one per AC12. Verkada runs the AC12 on PoE+; only PoE passthrough needs PoE++. Ringwood (owner's switch) buys none | Keep buying one on EDC's network; none on the owner's. Say if EDC's own PoE+ switches should power AC12s with no injector too |


## Settled 2026-11-24 (KAL-612 fixes 40, blind test set 2 job 09: OWNCS access and intercom)

| Rule | Call | Why |
| --- | --- | --- |
| A pair's second leaf | **Fixed: a door whose Typical buys an exit device per leaf takes `ac.leaf.pair` for `--leaves 2`** | EDC's OWNCS Access Control Calculator: the A43 pair takes the second leaf row (5 h) |
| A41 intercom door | **Fixed: it takes its own door rows, counts in Mercury set-up, and its IX-DV's CAT 6A run beside the master station's** | OWNCS calculator: the IX-DV door has door, wire and intercom run rows |
| IX-MV7-W master station | **Fixed: PoE, so a CAT 6 home run (A1) to the switch, drawn on the riser** | Aiphone IX-MV7-W data sheet: PoE 802.3af Class 0 (a Class 0 port budgets 15.4 W); OWNCS SEC-K01 p.8 runs ANS-1-01 home to the MDF switch. EDC draws CAT 6A there; Plot gives A1, as A41's own IX-DV takes, and `device set --cable A4` makes it CAT 6A |
| Owner's switch PoE budget | **Changed: not a failing check; the Pending RFI Log asks the owner's IT** | OWNCS scope: "OWNCS sizes PoE ... Confirm actual switch" |
| MonitorCast parts | **Added: a job that names MonitorCast buys MC-MP1502, MC-MR52-S3B, MC-T2MK7F8MC and MC-BT1212** | OWNCS calculator BOM: 1 MC-MP1502, 4 MC-MR52-S3B, 2 MC-T2MK7F8MC, 4 MC-BT1212; EDC's Recommended Parts list names MC-MP1502 and no MC-LP1502 |
| MonitorCast licenses | **Added: one "Bundled with boards" row, the boards' own count** | OWNCS scope: "Eleven bundled reader licenses cover ten active readers and one spare input"; no license line on its BOM |
| Second closet | **Added: a new blank ACP in another closet of a Mercury or i-PRO job holds MR52s on the main controller over RS-485** | OWNCS PDF: 150 ft shielded two-pair RS-485 MDF to IDF 312; calculator: 200 ft RS-485 allowance |

### Owner's call (fixes 40)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| RS-485 reach to MR52 boards | Mercury's MR52-S3B datasheet: "RS-485, 2-wire, 4,000 ft (twisted pair with shield, Belden 9841)". i-PRO's MC-MR52-S3B line in EDC's OWNCS calculator: "Maximum RS485 Distance is 2,000 ft" | Plot says 4,000 ft, the maker of the board; an i-PRO job may want the shorter figure |
| When a Mercury job is MonitorCast | OWNCS names MonitorCast in its scope and notes; other Mercury jobs (Linden, Mountain Lakes) buy plain Mercury | Only when the job's Systems field, a Sheet note or an ACP model names MonitorCast; otherwise Mercury |
| EDC's spare license | OWNCS counts one spare input in its eleven licenses | Plot lists the boards' bundled count, with no spare added |
| RS-485 cable between closets | EDC's OWNCS legend: "B1 24 AWG shielded 2-pair, 120 ohm. RS-485 uses a data pair and separate signal common" (150 ft MDF to IDF 312). Mercury's LP1502 manual (PLT-05244): "1-twisted pair with drain wire and shield, 120Ω impedance, 24 AWG, 4,000 feet", with a GND terminal on the port; MR52-S3B sheet: Belden 9841 (one pair). Mountain Lakes HS (job 72) runs Schneider's G1, 22/1P | Keep G1, one shielded pair, as Mercury asks; a job that wants EDC's two-pair edits G1 (`cable edit <job> G1`) |
| IX-MV7-W cable | EDC's OWNCS draws ANS-1-01 on CAT 6A (SEC-K01 p.8), as every field cable there (Option A). Aiphone's IX-MV7 manual and IX-EA sheet name "Cat-5e/6" and never CAT 6A | A1 (CAT 6), as A41's own IX-DV; A4 when the job's door station already runs on CAT 6A |
| Doors in a second closet | OWNCS puts IDF 312's five upper doors on its MR52s (EDC's OWNCS design notes: "IDF 312 serves five upper doors via 150 ft RS-485") | The doors Plot homes to that closet move onto its boards when its ACP is added; typed Panel fields stay |

## Settled 2026-11-24 (KAL-612 fixes 41, blind test set 2 job 08: OWNCS paging, round 4)

| Rule | Call | Why |
| --- | --- | --- |
| Tap of a new indoor speaker | **Changed: an SPK on V11, V20 or V22 placed with a zone and a room takes 2 W @ 25 V (4 W @ 25 V in a cafeteria)**; outside, or on a zone already at 70 V, the tap stays blank (1 W @ 70 V) | OWNCS Nyquist PA Rev G p.6 and p.7 (every indoor zone 25 V, 2 W, cafeteria 4 W; gym and outdoor 70 V); Schroth (rebuild 99, CSD2X2VRU at 25 V); New Hanover (rebuild 107, indoor 25 V, outdoor 70 V); LENS PAGING 1.6 "Indoor speakers typically use 1-2W". 25 V zones take single channels, so `closet amps` gives OWNCS 3 amps, as EDC drew |
| Wire loss on a line | **Changed: the check judges the line's loaded feet** (each run weighed by the square of the share of the watts it carries) against Bogen's chart, which puts every watt at the far end | OWNCS p.6 works loss on its real tree: 42 W of taps on 602 ft of 16/2 at 25 V loads the channel 44.01 W (5%). On full length every OWNCS 25 V zone failed; on loaded feet 2 of 8 fail, and those are true (long chains on 18/2) |
| Ceiling of a new speaker | **Added: `device add` reads the Sheet's PDF plan.** Lay-in words give V20; a school plan with no ceiling word gives V20; hard-ceiling words keep V11 | OWNCS (no ceiling word on its plans, 79 CSD2X2VRU), Fort Lee 15, Hazlet 24, Saddle River 14, Schroth 99 and Elmwood Park 132 (LENSSPKR10) all buy the 2x2 in schools |
| Gym horn labor | **Changed: a horn in a gym, cafeteria or other indoor room takes LENS's indoor horn row** (LENSSPKR6, P96, 2.667 h) | LENS PAGING 1.6: LENSSPKR6 "Suitable for gyms, cafes"; LENSSPKR12 is the outdoor horn |
| PoE paging mic cable | **Added: an NQ-ZPMS-G2 or other PoE station on no Typical takes one CAT 6 (A1)**, and `job check` fails a desk station with no cable | OWNCS p.6 and p.7 run CAT 6 to the gooseneck from the head-end switch; Bogen powers it by PoE (NQ-ZPMS-G2 sheet) |
| Speaker wire by the loss chart | **Added: a zone that fails the chart at its taps steps its wire up, 18/2 (U1) to 16/2 (U1H) to 14/2 (U1L), after each command-line edit, and the BOM buys it** | OWNCS p.6 (16/2 on every 25 V zone, loss worked per tree); Bogen's wire loss chart (bogen.com cablcht.pdf, 16 to 24 AWG, 10% lost); its 14 AWG row from Biamp's constant voltage table (14 to 16 AWG = 5,052 to 3,150 ft, 1.6 times). Job 08's replay: zones 2, 6, 7, 8 on 16/2, zone 4 on 14/2, job check passes |
| Rooms with no speaker | **Added: a `job check` hint** naming stairs, toilets, small offices and closets on the plan that no speaker covers (replaces the fixes 37 "no check") | OWNCS p.7 covers every stair, WC, janitor and IT closet, storage and office. Plot now tells a room by `roomInSight`, which stops at walls |

### Owner's call (fixes 41)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| 2x2 drop-in or 8 in round in a school with no ceiling stated | Six school jobs buy the 2x2 (OWNCS, Fort Lee, Hazlet, Saddle River, Schroth, Elmwood Park); NWR7 and Amity sell the round LENSSPKR2 with a tile bridge | 2x2 (V20), only when the plan is a PDF Plot can read and names no ceiling; with no plan, V11 as before |
| Gym horn tap | OWNCS taps its gym horns at 15 W on a bridged 70 V channel; Plot's horn Typical keeps Schroth's 7.5 W | Not changed: 7.5 W. Type `--tap "15 W @ 70 V"` where the gym is large |
| 25 V lines on 18/2 or 16/2 | OWNCS runs every zone on 16/2 (p.6, P1 = 16/2); Plot's speaker Typicals buy 18/2 (U1); the rebuilds moved only the zones the chart failed to 16/2 (Saddle River 14, Kent Place, Berkeley Heights 139) | 18/2, stepped up by the command line where the line fails: 16/2 (U1H), then 14/2 (U1L). No EDC paging job we hold buys 14/2; it is the next step past 16/2 where OWNCS would branch its tree instead. Never steps down |
| Hours for the analog backup set | No EDC calculator has a row for RB1224, AL600ULACMCB, RBSNTTL, BC100, VAR1 or PRS40C; OWNCS prices them in one install lump (LENS tool row 130) | Listed under No rate, never guessed. The TPU250 still counts as a Nyquist device |

## Settled 2026-11-24 (KAL-612 fixes 42, blind test set 2 round 5: cameras 04 and 06, Verkada doors 07, Mercury doors 09)

| Rule | Call | Why |
| --- | --- | --- |
| Site conduit size | **Changed: `pathway gc` names each conduit drawn at another size than its cables need, and `pathway size` sets it.** The fill size from NEC Chapter 9 (Table 1: 53 % one cable, 31 % two, 40 % more; Table 4 PVC Schedule 40 areas) on a 0.300 in cable, at least 1-1/2" for one run and 2-1/2" for two or more | EDC's Hillsdale design, p.1 legend: 2.5" trunk, 1.5" branches. Paige GameChanger 258320804 data sheet, 2.4.2: 0.300 in jacket. Fill alone would give 1/2" for one cable; EDC's sizes are the floor |
| Home run with a trade size | **Changed: it keeps the size and counts as conduit for the GC** | Hillsdale's replay drew each pole's home run with `--size 2"` and the size was dropped, so each pole needed a second branch drawn (round 5, gap 3) |
| One site cable | **Added: a `job check` hint** when outdoor CAT 6 (A7) and extended-reach CAT 6 (A8) runs on one site buy more 1000 ft boxes than one cable | Hillsdale Parts Calculator: 3 boxes of Paige 258320804, one cable to every pole; Plot bought 2 of A7 and 3 of A8 |
| Door contact on a door its intercom runs (A40) | **Changed: a few feet at the door**, not measured to the closet | Ringwood design pp.2 and 4: the contact wire stays at the intercom by the door (Cooper and Hewitt, 145 and 195 ft before) |
| Intercom RFI | **Changed: asks about the entrance doors first** (entrance, entry, vestibule in the Location) | Ringwood design: intercoms at the main entrances only; the round 5 score took 0.5 for a list of every door |
| Owner's switch in a closet with no wall layout | **Changed: joins the shared owner's-switch row** | Ringwood G05: Cooper's switch printed on its own row with its tag as the Item, the other four on one row |
| MR52 alone in a closet | **Changed: billed by the doors it runs** on rows B26 to B29 ("2/4/8/16 Door Trove"), two doors an MR52 | OWNCS V2.1.3 rows B26 to B29; one MR52 was billed as a 1502 with a sub (B27), 1.5 h too much |
| MR52 on the riser | **Changed: no patch panel line** for a subpanel on another closet's controller | It talks over RS-485 only (Mercury MR52-S3B sheet); the riser joined OWNCS's IDF 312 panel to the patch panel |
| A41 strike | **Changed: an allowance, HES 1006-630**, bought, not by others | OWNCS calculator, Recommended Parts rows 22 to 24: HES 1006-630 the "Standard" recessed strike |
| Master station cable | **Changed: follows the door station's cable when that changes later**, in the same undo step; a typed cable stays | SEC-K01 p.8 and V2.1.3 C34: both Aiphone runs on CAT 6A (fixes 40 rule, now kept up to date) |

### Owner's call (fixes 42)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| 2 h "new door wiring" on an intercom or AC12 door | docs/research/labor-rates.md C8: "NEW WIRING 2, REUSE 0", any new cable on the door; Beaufort's calcs charge C8 on intercom doors. The round 5 score called it too much on Ringwood | Kept: a door with any new cable takes C8. A door whose cable is all kept takes none |
| One site cable or two | EDC's Hillsdale buys one direct-burial cable for every pole; Plot's pole Typical note says A7 up to 295 ft | A7 stays the Typical's cable; `job check` offers the move to A8 only when it saves a box |

## Settled 2026-11-24 (KAL-612 fixes 43, blind test set 2 job 08: OWNCS paging, round 5)

| Rule | Call | Why |
| --- | --- | --- |
| An NQ-A G2 on three or four zones | **Changed: the job's V18 draws the amplifier's four outputs, A to D, by itself** when an amplifier on it lists more zones than V18 draws and they fit: a 25 V zone takes one output, a 70 V zone a bridged pair. V18 changed by hand stays | Bogen NQ-A4060/A4120/A4300-G2 install manual, steps 4 and 5: two pairs, A+B and C+D, each bridged (70 V, line across A+ and B−) or two channels (25 V); outputs "A +/−, B +/−, C +/− and D +/−". OWNCS p.6: AMP 1 on A, B, C, D at 25 V; AMP 2 gym "A+/B− BRIDGED", then C and D |
| Channel numbers and watts of a three or four zone NQ-A G2 | **Changed: each zone is numbered by its first output (A to D as 1 to 4) and a single channel reads half the bridged watts** (60 W on an NQ-A4060-G2). Two zones stay two bridged channels, Ch 1 and Ch 2 | Same manual ("60 Watts by four channels ... into 25V", "120 Watts Bridged by two channels"); spec sheet 740-00153C. The Zone Schedule read 120 W for every zone: the channel's watts were lost between the zones and the schedule |
| Wire of a speaker added to a zone | **Changed: it takes the heaviest wire the zone's new speakers already run** (never a step down) | One zone line is one wire; OWNCS p.6 runs each zone on one cable (P1) |
| Where a zone line starts when its amplifier is not placed | **Changed: at its closet's riser spot on the speakers' floor**, not at the first speaker by tag | OWNCS p.6 works each zone as a tree from the riser ("Tree ft": third floor teaching 641 ft for 14 speakers). From SPK-3-01 the home run crossed the floor at full load: 865 ft, and the check split the zone. Now the whole 20-speaker zone passes on one line |
| Rooms with no speaker | **Changed: a speaker's Location names its room first** (all the label's words in the Location, the same room number first, then the nearest); the sight test reads only speakers whose Location names no room on the plan. Side-turned room words ("MDF RM") are read too | Round 5 bug 3: offices whose labels print below the room, past the wall, stayed on the hint with a speaker in them ("109 Principal") |

### Owner's call (fixes 43)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Read Bogen's loss chart at the zone's own watts, or at the next column up? | Bogen's chart rows hold feet × watts nearly constant (16 AWG: 69,000 to 70,000 from 10 W to 200 W), and copper's resistance (16 AWG, 4.0 Ω a 1,000 ft) gives 10% loss at 229 ft for 34 W at 25 V. OWNCS third floor teaching on Plot's line: 226 loaded ft, so it passes on 16/2 at its watts but fails the 50 W column (175 ft) and steps to 14/2. EDC runs it on 16/2 (p.6) | The next column up, as before (tests pin `maxRunFt` and its messages). Say if the chart should be read at the zone's watts; OWNCS would then stay on 16/2 |
| Amplifiers past the head end's cabinet: wall-mount, or another 10U cabinet? | OWNCS p.1: "Wall-mount all five amps on the adjoining backboard", "(3) Supplied NQ Wall Mounts", "(1) PA Wall Backboard"; Bogen's spec sheet: "Wall, Rack, or Shelf mountable" (the rack kit NQ-RMK03 is sold apart). Plot's two-to-a-cabinet rule (2026-10-07, made by Claude) has no EDC job behind it | Not changed: test/bughunt-19 pins two cabinets for three amplifiers. Say if amplifiers should hang on the backboard |
| Head end switch and UPS when the owner's IT gives the LAN | OWNCS p.1: "Owner IT supplies active LAN and rack UPS/PDU", no switch or UPS bought; Linwood drops its switch too. New Hanover, Amity and Lavallette buy one switch and a LENSUPS1500 a head end | Not changed: an analog job keeps its TL-SG1016PE and UPS |
| How many speakers in a library | OWNCS p.7 hangs 4 in library 313; Plot's hint checks only that a room has one | Not changed: no room-size rule yet |

## Settled 2026-11-24 (KAL-612 fixes 44, regressions on the round 5 jobs 01, 02, 04 and 05)

| Rule | Call | Why |
| --- | --- | --- |
| A speaker typed with a Model and a drop ceiling, or in a stair | **Changed: it keeps the Block's Typical (V11)**; the ceiling, plan and stair rules pick V20 or V22 only when no Model is typed | Amity and NWR7 type LENSSPKR2, the round Bogen S86T725PG8WVR, and EDC sells it with LENSSPKENC and LENSBRDG (Amity quote 2025-05-27; NWR7 Elements list SO 118541). Round 5 printed V11 with RE84 and TB8 on both |
| The 25 V tap default on a speaker typed with an EDC LENS number | **Changed: LENSSPKR2 keeps 1 W @ 70 V** | Both jobs that sell it hang it on a line set by what is there: Amity "Integration with Amity's existing speakers that are 25V/70V", two NQ-A4120 "alt. BTL"; NWR7 ties into the owner's lines |
| A zone line with a run of no length | **Changed: the loss check judges the runs that have a length, as "at least"** | Amity Orange (blind test 04): the first run from a closet of unknown room had no length, and the check said nothing on 985 ft of 18/2 against a 175 ft chart |
| The Building column on a campus schedule | **Changed: it keeps to one line while it takes a quarter of the page or less** | Bellmawr (blind test 02): school names wrapped on 120 camera rows once 12 backbone rows named the school in From and To; the Cable Schedule took a fifth page |

### Owner's call (fixes 44)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Warn when a zone's full line is longer than Bogen's chart, though its loaded feet pass? | Amity Bethany at 25 V printed Longest Run 1025 ft beside Max Allowed 460 ft with no finding (loaded feet 365). Fixes 41 judges on loaded feet, as OWNCS p.6 works its trees, and its test passes such a line with no message | Not changed: no warning. Amity is back at 70 V (2,800 ft allowed) |
| `gear set` that asks for what is already true | Amity round 5's four `gear set ... --by others` now fail ("already reads that way"); test/gear-overrides.test.ts and test/typed-part.test.ts require that failure | Not changed |

## Settled 2026-11-24 (KAL-612 fixes 45, blind test 3 job 01: Carteret Chrome Park, Verkada cameras on park light poles)

| Rule | Call | Why |
| --- | --- | --- |
| Switches in an outdoor enclosure | **Changed: as many hardened switches as the drops need, by the ports the model names** (NetWaySP8 8, NetWay5BT, 4E and SP4BT 4, NV-CLR-024 24, else a "24P" or "24-port" in its words); `gear add` takes one more with no rack refusal | Carteret's IDF holds a NetWaySP8X and three NetWay5BTQ for its drops (Verkada 3.7, Bill of Materials). Round 1 drew one 24-port switch for 42 drops and refused a second ("no rack") |
| An untyped hardened switch | **Eight ports, the NetWaySP8** | Englewood Parks (hub job 13), Hopatcong Shelter, Senior and Modick (63, 64, 66) buy NETWAYSP8WP; Paramus 44, Wyckoff 51 and Eastern Christian 52 buy four-port NetWay5BTWPX |
| The enclosure's power supply | **Changed: one Altronix POE360 for each 360 W of port budget** (802.3af 15.4 W, at 30 W, bt 60 W, bt Type 4 90 W; a camera Plot can't read takes 30 W) | Carteret buys three ALT-POE360 for 11 CH63-E, 2 CP63 and 4 CB62-TE (900 W). Altronix DS_POE360: 56 VDC, 360 W, up to 3 A in at 100 to 265 VAC |
| The enclosure's UPS | **Changed: past four drops, one 1500 VA LENSUPS1500a for each 10 A drawn** (supplies or port watts at 120 V, plus the switches' own amps) | Fixes 38's head-end rule: a UPS past four drops, 1500 VA at 80 % and 120 V is 10 A. Carteret buys two LENSUPS1500a |
| A pole camera's surge protector | **Changed: bought at the pole when the camera's detail draws it in its pole box and the camera stands more than a pole's reach from its enclosure**; the enclosure keeps one for each other drop | Carteret buys 18 DTK-MRJPOE, one a pole camera, and draws none in the IDF (INT p.3). Round 1 bought 42 in the IDF and 2 at poles |
| A bullet on a pole | **Added: Q16 (CB62-E) and Q17 (CB62-TE)** on ACC-MNT-SJBOX-1 and ACC-MNT-POLE-1, with N12's pole box, surge protector and ground | Verkada's mount matrix (help.verkada.com 10706965): SJBOX-1 is the bullet's junction box mount and pairs with POLE-1. Carteret buys POLE-1 at 18 pole cameras and SJBOX-1 at its 4 bullets |
| Gridless 5G with no solar | **Added: parts gridless-gso-5g-4 (Sentry 0, 120 VAC, four PoE ports) and gridless-gsx-h5g-t (the 5G add-on)** | Carteret buys one GSO-5G-4 for the pole with power and no network (INT p.2, p.3 "Gridless Kit 1, 120V 24/7") and a GSX-H5G-T with its GS2-000-3 |
| Existing conduit | **Added: pathway kind existingConduit**, drawn dashed "(E)"; no GC work, a run along it adds no conduit feet, `pathway gc` reports its cables and NEC fill | Carteret INT p.2 labels each existing run with its CAT6 count and "EST 44% Conduit Fill" |
| Three or more single cameras on one pole | **Added: a `job check` hint only**: one CH63-E on R17 may replace them | Carteret puts one CH63-E four-sensor camera on each light pole where the round drew three or four bullets |
| Pole site labor (Nightly) | **Added: `vk.lift` $3,499 a job, `vk.gridless` $2,800 a kit, `vk.pole.enclosure` $2,800 an enclosure** | Carteret's Parts Calculator J61 to J63 (labor-rates.md) |
| Switch ports past the first hardened switch | **Changed: after each edit Plot packs an outdoor enclosure's cables onto its switches in order, a switch's worth each, adding SW-IDF-2 as the first fills and dropping one it added once empty**; the Cable and Patching Schedules and G02 name the same switch and port | Round 1 follow-up: Land all numbered Carteret's 42 cables SW-IDF ports 1 to 42, while G02 drew 24 on SW-IDF and 18 on SW-IDF-2 |
| `spec from` on a Typical with a row at qty 0 | **Fixed: each part keeps the row of its own key as drawn** | Round 1 bug 1: dropping row 2 moved each later part onto the row before its own, so the copy listed ACC-MNT-PEND-1 at key 2 while it drew ACC-MNT-ARM-1 |

### Owner's call (fixes 45)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| How many UPS for a 900 W enclosure | Carteret buys two LENSUPS1500a for three POE360 and the switches. Plot's 10 A rule gives one for 30 bullets (three POE360 at 3 A), two for Carteret's 42 drops (11.5 A) | The 10 A rule, as fixes 38 |
| Surge protectors when the enclosure is not spotted on the plan | A closet with no spot can't be measured to its cameras. test/pole-enclosure.test.ts line 73 pins three surges in such an enclosure | Unspotted: the old rule, a surge in the enclosure for each drop. Spot the closet (`closet spot`) to buy them at the poles |
| Gridless GSO-5G-4's ports and size | Gridless publishes no data sheet. GS2-000-3 on the same bill is the "3 POE Ports" Sentry 2, so the last digit reads as ports | Four PoE ports, the Sentry 2's outline. Confirm on the Gridless quote |
| A pole enclosure line for Carteret's IDF | EDC bills J63 "Pole Enclosure Install" once, and its one enclosure is the IDF at the main panel, an outdoor closet in Plot | `vk.pole.enclosure` for a closet of kind pole only |

## Settled 2026-11-24 (KAL-612 fixes 47, blind test 3 job 03: Simon & Schuster warehouse paging)

| Rule | Call | Why |
| --- | --- | --- |
| A horn in a warehouse | **Changed: an HRN whose Location reads as an open floor (warehouse, distribution, loading dock, plant, factory, rack aisle, high bay) takes V19, the BDT30A two-way horn on its 30 W tap** | EDC p.1 "70V dual directional 30W Horns"; S&S calculator row 59, 48 BDT30A; zone sums at 36 W a horn (30 W × 1.2). Specialty Steel (rebuild 09, a plant) hangs 13 BDT30A at 30 W |
| How far a horn carries a page | **New: 95 dB at the horn's tap from its maker's chart, drawn as a circle; `paging coverage` and a `job check` hint** | Bogen BDT30A spec sheet: 97 dB at 64 ft on 30 W, 3 dB less a halving of the tap, 6 dB less a doubling of distance. A busy warehouse runs near 85 dBA and a page wants 10 dB over it. EDC's Warehouse 2 grid, 3 rows of 4 about 130 ft by 80 ft apart, leaves no spot past about 76 ft (95.5 dB). So 81 ft at 30 W, 57 ft at 15 W, 40 ft at 7.5 W |
| Head end replacement, maintenance, warehouse logistics | **New labor lines (Nightly)**, see labor-rates.md | S&S calculator C4000 rows 51, 52 and 64 |
| The head end's mixer, I/O controller and phone | **Changed: they count on the per device set-up row** | S&S calculator row 50, qty 7 with four amplifiers |
| System Diagram on a paging job with no LENS | **Fixed: no LENS box** | Round 1 item 15; the diagram drew "LENS Lockdown System" from the PA's tie rule alone |
| Speaker wire stepped to 14/2 or 12/2 | **Fixed: in step with its speakers' Typical (U1)** | Plot steps the wire (U1H, U1L); the Cable Schedule called all 71 horns out of step |
| "Zone 9" | **Fixed: reads as zone 9** | The Cable Schedule printed "Zone Zone 9 Speakers" |
| The owner's copper backbone past 300 ft | **Changed: it warns on Issue, as a new one does** | TIA-568 holds a copper channel to 100 m; S&S's tester marked a 685 ft CAT 6 backbone existing and it passed |
| School words on a warehouse | **Fixed: "Network Switch (By Others)" on V17, "Network" on the paging riser off a school, horn labor names warehouses** | Round 1 item 15 |

### Owner's call (fixes 47)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The zone loss check pushed a second closet where EDC runs 792 W from the MDF | Bogen's loss chart (10% loss): Zone 9 at 210 W on 1,119 loaded ft needs heavier wire than 14/2 allows (533 ft), and Plot's test run moved amplifiers to a new closet. EDC's S&S sale states no wire gauge and no loss figure; its one rule is "do not exceed 600 W per bridged channel" (scope B144). OWNCS's worked loss (fixes 41) uses Bogen's chart | Not changed: Bogen's chart stays the rule, since it is the maker's figure and EDC's design does not say what loss it took. Say if a warehouse should allow more loss, or 12/2 wire, before a second closet |
| Which device is S&S's 7th set-up device | Row 50 counts 7; four amplifiers, the mixer and the I/O controller make 6 | The Nyquist phone (an office station) |
| Maintenance on every Nyquist job, or only with a replacement | S&S is the only calculator with it, and it is also the only replacement | Only with a replacement |
| When a head end is a replacement | S&S: "existing rack", an owner's system replaced. No other EDC job yet | Paging marked existing, removed, replaced or relocated, or the PA in the owner's rack |
| A rack elevation that shows the owner's rack and the new gear | S&S p.2 draws EDC's gear in the owner's rack. Plot's wall page draws plywood for `--rack existing` | Left open: it needs a new wall page kind |
| The 95 dB page target | A quiet warehouse may page well at 90 dB; a loud one needs more. EDC's grid matches 95 dB | 95 dB. Say if another target fits EDC's sites |

## Settled 2026-11-24 (KAL-612 fixes 48, blind test set 3 job 04, Hawthorne paging add-on)

| Rule | Call | Why |
| --- | --- | --- |
| A job that adds to the owner's Nyquist system | **New: an existing PA on V17 (or a Nyquist model) with new NQ-A amplifiers and no new head end is an add-on.** His head end is the controller; the job buys one NQ-C4000CCLX, no controller or bundle | Hawthorne proposal Rev 2.0 p.3 sells "NQ-C4000CCLX ... (Add 10 CCLs)" (LENSNQ4CCLX) and no controller; Bogen 750-00031E: each bundle holds 10 calls and the pack adds 10 "to any system" |
| A 2U shelf in each add-on amplifier closet | **New: LENSNQ2USHELF, one a closet** | Hawthorne p.3: 2 x "Midatlantic Shelf 2U" for its two amplifier closets (YMC MDF, Pavilion IDF). Jobs with a new head end keep LENSSHELF1 |
| Controller set-up and training on an add-on (Nightly labor) | **New: one controller set-up (C4000!E50) for each amplifier closet, one training (E54); an NQ-P0100 under Other Items is one more device (E51)** | Hawthorne p.3: 2 x "Config and Install of Nyquist System Controller" at $2,700, 4 device configs, 1 onsite training. EDC charged $350 a device and $780 training there, below the calculator's $450 and $900: Plot keeps the calculator's rates |
| Bluetooth music input | **New: `paging music` buys an Esinkin W29-US and, with no new V17, a Bogen NQ-P0100** | Hawthorne p.3 sells W29-US with an NQ-P0100; Bogen 750-00019: the NQ-P0100 "is designed to bring external audio into the Nyquist system" |

## Owner's calls (fixes 48)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A UPS for each amplifier closet on an add-on? | Hawthorne (add-on) sells no UPS for its two amplifier closets. Eastern Regional HS (blind test set 2 job 05, a new head end) buys a LENSUPS1500 for each of five amplifier closets. No other add-on with new amplifiers is on file | None on an add-on: the amplifiers plug into the owner's UPS, and the UPS load warning is off. A new head end job keeps one a closet |
| Zone colors on the plans | Hawthorne's zone diagram colors each speaker by zone; Plot's other paging jobs (Amity, NWR7, OWNCS) print no zone colors | Off until `paging colors on`, so older sets print as before |
| Read room names off a scanned plan | Tesseract (Apache 2.0) reads words off a picture, but it needs its language data shipped with Plot to work offline (suite rule: every app works offline) | Not yet: `job check` says which plan Sheets are scans it can't read |

## Settled 2026-11-24 (KAL-612 fixes 46, blind test 3 job 02: East Rockaway wireless locks)

| Rule | Call | Why |
| --- | --- | --- |
| A wireless lock gateway in the labor estimate | **Changed: gateway rows (C30 install and wiring, C33 shielded run), never door rows** | EDC East Rockaway calc V2, Labor Calculator: C30 15 gateways × 2.5 h into B37 and B38, C32 46 × 0.33 h, C33 15 × 2 h; B2 counts 46 doors, not 61 |
| PIMs on one Mercury reader port | **Kept: 8** | Mercury LP1502 data sheet ("up to 8 PIMs multi-dropped"), Imron KB, Genetec Synergis Softwire guide ("Up to 8 PIM400-485 modules ... per RS-485 data line"); 16 locks a PIM, 64 a 1502-class controller (Allegion 112377) |
| Gateway chain order | **Changed: along the routes drawn on the Sheet, near to far, the shorter branch first** | Verkada AD Series setup: "daisy chained ... in a linear bus topology"; East Rockaway's home run was drawn through GW-1-05 and GW-1-04 while the chain ran in tag order |
| Voltage down a PIM chain the panel powers | **Added: warn under 9.5 V, PIM400-485 only** (a GWE takes PoE or its own 12/24 VDC, data sheet 110842, and gives no low limit) | Schlage PIM400-485 user guide p.9 "Draws 250mA max"; data sheet 104447: 9.5 to 26 VDC; EDC powers gateways from the head end over shielded 18/4 (Avon calc) |
| Licenses on a Mercury or AMAG job | **Added: a words-only "Door license" row a door, only when the panel's Model names Mercury or AMAG** (a bare ACP is Plot's guess) | East Rockaway BOM buys 46 LIC-AC-1Y-CAP for 46 doors (Verkada). LenelS2, Genetec and AMAG sell per reader or door by quote, with no part Plot can know |
| The M4 notes on a Mercury panel | **Changed: the panel's reader port words, and 8 PIMs a port** | LP1502 data sheet terminals VO, GND, TR+, TR−; the job 02 agent had to type the notes again |

### Owner's call (fixes 46)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| How many gateways one panel takes | Mercury: 8 PIMs a reader port (LP1502 data sheet). EDC's East Rockaway design: Verkada, 4 hubs an AC12, so 15 GWEs on 5 AC12s (scope p.1 note 2, "one linear bus per closet") | 8 on a Mercury reader port, 4 on a Verkada controller |
| C30 counts each gateway twice (B37 and B38) | The East Rockaway calc sums C30 into both the head-end and wiring rows; it may be a formula slip | Plot follows the calc: 5 h a gateway, at two rates |
| Who powers the far PIMs on a long chain | EDC's Avon calc powers gateways from the head end; Verkada says "Each hub must be powered individually" | Mercury chains are powered from the panel and checked for drop; Verkada hubs are not |

## Settled 2026-11-24 (KAL-612 fixes 49, blind test 3 job 01 round 2: Carteret Chrome Park)

| Rule | Call | Why |
| --- | --- | --- |
| A pole camera whose detail draws its Ditek with no row for it (R17, S1, R21, R25, i-PRO R3, or an older copy) | **Changed: the outdoor enclosure buys its surge protector**; a detail that keeps a Ditek row (N12, Q16, Q17, or Q1's row at qty 0) still buys at the pole or none, as fixes 45 | Carteret's Verkada Calc 3.7 Bill of Materials buys 18 Ditek DTK-MRJPOE for 18 cameras (11 CH63-E, 4 CB62-TE, 2 CP63, 1 CY63). Round 2 bought 4: the IDF skipped R1 and S1 because their details draw the Ditek at the pole, and their parts lists buy none. Now 4 at the poles plus 14 in the IDF, 18 |
| Telephoto and license plate bullets in the multisensor hint | **Changed: left out** (a catalog camera whose name says telephoto, license plate or LPR) | Carteret keeps 4 CB62-TE beside its 11 CH63-E (Ext p.1 legend; calculator CB62-512TE-HW x4); a multisensor's wide lenses can't read plates. Round 2's hint swept 5 into the swap |
| Existing conduit's words on the plan | **Changed: its size, then its cables and fill, `2"C (E), 6 CABLES, 13% FILL`**, the same count and fill `pathway gc` reports; only the size while no home run lies along it | Carteret INT p.2 labels each reused run in red, "6-Cat6, EST 44% Conduit Fill" |

### Owner's call (fixes 49)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Buy R17's, S1's, R21's and R25's Ditek on their own Typical rows (at the pole) | Their drawings put it in the pole box, and Carteret buys one a camera. test/kal612-fixes-35.test.ts ("keeps their keys until the owner OKs the surge protector") pins no DTK-MRJPOE row on all four (row 505 above) | No row yet: the enclosure buys it, so the count is right and the key list is unchanged. A yes adds the rows and changes that test |
| POE360 supplies beside a switch with its own AC supply (Phybridge NV-CLR-024-10G) | Carteret's three POE360 feed Altronix NetWay boards (INT p.3), which take 54 VDC; a Phybridge CLEER24 takes 120 VAC. test/kal612-fixes-45.test.ts ("buys POE360 supplies for the port budget...") types NV-CLR-024-10G and pins three ALT-POE360 | Unchanged: POE360 by the port budget whatever the switch. A yes changes that test |

## Settled 2026-11-24 (KAL-612 fixes 51, blind test 3 jobs 03 and 04: Simon & Schuster and Hawthorne paging)

| Rule | Call | Why |
| --- | --- | --- |
| Horns below their top tap | **Added: the coverage hint and `paging coverage --area` say the top tap covers the floor with fewer horns** | Bogen BDT30A spec sheet: taps 30/15/7.5/3.7/1.8 W, 97 dB at 64 ft on 30 W, 3 dB less each halving, so 81 ft reach at 30 W against 57 ft at 15 W; EDC hangs 48 BDT30A at 30 W at Simon & Schuster, 12 in Warehouse 2 in 3 rows of 4 (PA Design Document p1, calculator sheet C4000) |
| Two or more lines of horns | **Added: a hint when parallel lines stand more than two reaches apart, or the horns only reach a strip at least twice as long as it is deep** | Simon & Schuster Warehouse 3: Plot's two lines reach about 225 ft of a floor about 300 ft deep, where EDC hangs 5 rows (p1) |
| Speakers a room takes, on a scan | **Added: `paging room` outlines a room; it takes round(area / (2 x ceiling)²), a corridor one per 2 x ceiling along it, a gym, cafeteria, warehouse or hall one at least** | Bogen CS1EZ Easy Design instructions: spacing about twice the ceiling height, first speaker one ceiling height from each wall; Bogen's Easy Design chart puts 27, 18 and 12 speakers in a 100 x 70 ft room at 8, 10 and 12 ft ceilings, which is the area over (2 x ceiling)² |
| The scan line in the paging rooms hint | **Changed: it stops asking about a scanned plan once rooms are outlined on it, and lists outlined rooms short of speakers instead** | Hawthorne round 2 gaps 3 and 9: the line was by eye only and never cleared |
| Bogen's wire loss chart between its columns | **Not built: waits on the owner** | The chart is feet x watts = constant per gauge (14 AWG: 112,000 at every column from 10 to 200 W), so 135 W on 14/2 allows about 830 ft, not the 200 W column's 560 ft (Simon & Schuster round 2, Plot bug 1). Existing tests pin the stepped values (`test/systems-paging.test.ts` lines 53 to 55, `test/kal612-fixes-41-wire.test.ts` lines 30, 31, 54 and 63) |

### Owner's call (fixes 51)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Ceiling height for the room count | Plot reads no ceiling height. Bogen's chart runs 8, 10 and 12 ft; Hawthorne's EDC design has more drop-ins (74) than Plot's round 2 (64), which a lower ceiling would give | 10 ft, the middle of Bogen's chart |

## Settled 2026-11-24 (KAL-612 fixes 53, regressions from fixes 47 and 48 in blind test set 1 round 7)

| Rule | Call | Why |
| --- | --- | --- |
| The owner's copper backbone past 300 ft (fixes 47) | **Changed: the warning names each closet as `riser show` does ("IDF 2, Bell Oaks Elementary School") where two buildings share a closet name, warns once a run, and its `riser backbone edit` command now finds the closet. It skips the owner's backbone whose length comes off a plan marked not to scale** | Bellmawr round 7: four warnings named no school, two read "IDF 2 to MDF", and the printed command failed ("More than one closet is named IDF 2"). EDC's Bellmawr design (cameras V3, 2.24.26, four NTS plans) draws no backbone and names no cable for the owner's IDF to MDF links; Plot's A1 is its own default and the feet come off a guessed working scale. S&S (to scale, a 685 ft CAT 6 link the tester saw) still warns, and so does a new EDC copper backbone on an NTS plan |
| `sheet scale --snap` on an empty plan (fixes 48) | **Not changed: still about the plan's middle** | Old command lists (set 1 Amity, set 3 East Rockaway round 1) were typed against the old pivot, the middle of the measured line, and now land 8 to 13 ft off. Fixes 48's own test (test/blind3-hawthorne-paging.test.ts, "keeps the plan centered ... (bug 4)") snaps an empty, fitted plan and pins its middle, which is the same input as Amity's and East Rockaway's. No rule tells them apart, so this is the owner's call below |

### Owner's call (fixes 53)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Where `sheet scale --snap` resizes an empty plan about | Hawthorne bug 4 (set 3 job 04): the plan shrank toward the two picked points, off to the side, so keep it centered. Amity (set 1) and East Rockaway (set 3 job 02): saved command lists place Devices against the old spot, the middle of the measured line | The plan's middle, as fixes 48 set it. Old lists need a `sheet move-plan` after the snap (Amity B01 `--by -0.460997,-0.109276`, B02 `--by -0.711584,-0.157696`) |
| The owner's backbone on an NTS plan | Its true length may pass 300 ft, so the link may be fiber; but EDC's design is silent and the length is a guess | No warning. The Cable Schedule still prints it as A1, approximate (±) |

## Settled 2026-11-25 (KAL-612 fixes 55, blind test set 3 jobs 03 and 04 round 3: Simon & Schuster and Hawthorne paging)

| Rule | What changed | Evidence |
| --- | --- | --- |
| Two 25 V zones on a 2-channel NQ-A G2 | **Changed: Plot runs an NQ-A2060/A2120/A2300-G2 that lists two 25 V zones as two channels at half the bridged watts; `closet amps` names the smallest one for a 25 V pair in a note.** A 70 V zone keeps it one bridged line, so Kent Place's test stands. This settles fixes 52's open call | Bogen spec sheet 740-00152D: "2-Channel Mode 60W / 120W / 300W @ 25V/4 ohms"; Hawthorne proposal Rev 2.0 p3 buys an NQ-A2120-G2 for the Pavilion's two zones and an NQ-A4120-G2 for four YMC zones, which the rule reproduces from EDC's zone loads. Plot's round 3 run zoned by floor (16 to 45 W a zone), so an NQ-A4060-G2 is still right for its own zones |
| Current and rack space of the 2-channel NQ-A G2 | **Added: 2, 3, 6 A and 1U, 1U, 2U** (G01 "Per model" before, and the closet's current left it out) | Bogen 740-00152D: maximum AC current 2 A / 3 A / 6 A; 1/2 rack width x 1RU (A2060, A2120), 2RU (A2300) |
| A speaker on 16/2 or 14/2 on G01's Terminations | **Fixed: lands on its amplifier with its own code (U1H, U1L)**; only U1 landed before | Hawthorne round 3 bug 2: AMP-1-01 and 02 (about 110 speakers on U1L) were missing |
| A delete that closes its gap (resequence) | **Changed: the counter falls to the last tag left when the Devices after the deleted one move down, so the next new Device (a grid copy too) carries straight on.** Deleting the last tag still retires its number, and so does a number a gap delete retired (critique 8, round-9-tag-counter test) | Simon & Schuster round 3 bugs 2 and 3: HRN-1-47 to 60 then 86 to 99 |
| What `device delete` says | **Added: `renumbered` (old to new) and a one-line `message`** | Simon & Schuster round 3 bug 3: three commands failed on old tags |

### Owner's calls (fixes 55)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Does a resequence delete free the old top number? | Critique 8: a number once given is never given again. But a resequence already gives the deleted tag to the next Device, and the old top tag's Device lives on under a new tag | Yes, for a delete inside the run; no for the last tag (its own number) |
| A closet on the owner's network lists the owner's rack (by others) and buys a 10U cabinet for its amplifiers (Simon & Schuster IDF 1, round 3 bug 4) | Amity: the owner's network and an EDC cabinet, as EDC's PAGING Bethany p3 buys. Eastern Regional HS: the owner's existing rack, no cabinet. Simon & Schuster's EDC answer has no second closet at all | Not changed: the cabinet stays until `closet wall --rack existing`; `closet amps` now says so in a note |
| An amplifier closet's own NQ-T1100 and its set-up labor (Simon & Schuster round 3) | Eastern Regional HS's calculator buys an NQ-T1100 for each of five amplifier areas. Simon & Schuster's EDC answer has no amplifier closet, so it says nothing either way | Not changed |

## Settled 2026-11-24 (KAL-612 fixes 52, blind test set 3 jobs 03 and 04: Simon & Schuster and Hawthorne paging)

| Rule | What changed | Evidence |
| --- | --- | --- |
| A Nyquist NQ-A G2 on one or two zones runs each on a bridged channel, 25 V too | **Changed: `closet amps` sizes such zones at the bridged watts**, as the Zone Schedule already printed them | Bogen spec sheet 740-00153C: "2-Ch. Bridged Mode 120W @ 70V/25V/8 ohms"; Schroth (hub job 99) runs two zones on Ch 1 and Ch 2 |
| A zone alone on its amplifier fits a 2-channel NQ-A G2 | **Added: a note names the NQ-A2060-G2, NQ-A2120-G2 or NQ-A2300-G2 that carries it; Plot knows the A2060 and A2300 now** | Bogen spec sheet 740-00152D (1 x 120, 240, 600 W bridged); Hawthorne proposal Rev 2.0 p3 buys an NQ-A2060-G2 for the front exterior zone "on its own amp" |
| The Zone Schedule's run figures | **Added: Loaded Run (ft)**, the feet the loss check judges | Hawthorne gap: Longest Run beside Max Allowed read as 8 failing zones while the check passed them; the check's loaded feet follow OWNCS p.6 |
| An NQ-P0100 pre-amp bought by `paging music` takes a CAT 6 run | **Added: Cable Schedule row, BOM A1 count, labor run** | Bogen NQ-P0100 is a Nyquist network device with one RJ45; labor already set it up as a device |
| A closet in the owner's existing rack prints no plywood | **Changed: it prints the owner's rack's equipment list** | Simon & Schuster p2: EDC fits the owner's 42U rack; G01 drew a plywood board |
| A school building with no horn outside, or horns on one side | **Added: `job check` hint `exteriorHorns`** | EDC's System Surveyor paging reports give each school building an Exterior page with its outdoor speaker count (Amity: 0 at Bethany and Orange); Hawthorne 14 horns outside; Kent Place 23; Fort Lee and Watchung SPT15A outside |

## Owner's calls (fixes 52)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Should `closet amps` pick the 2-channel amp itself for a lone zone? | Hawthorne buys an NQ-A2060-G2 and an NQ-A2120-G2 (p3); Eastern Regional HS, Rumson and Amity buy only 4-channel amps, and tests pin the NQ-A4060-G2 for a lone zone | Keep the NQ-A4060-G2, and name the 2-channel amp in a note |
| Two 25 V zones on a 2-channel amp in 2-channel mode (Hawthorne's Pavilion NQ-A2120-G2) | Bogen allows 2 x 60/120/300 W at 25 V; Plot runs a 2-channel amp as one bridged line (Kent Place's NQ-A2120-G2, pinned by a test) | Not offered; `closet amps` suggests a 4-channel amp bridged for two zones |
| Should the BOM print EDC's LENSSPKR10 for the 2x2 drop-in? | Hawthorne, Schroth and Elmwood Park sell LENSSPKR10; OWNCS buys CSD2X2VRU; no EDC file ties LENSSPKR10 to a maker part | Print the Typical's CSD2X2VRU; type `--model LENSSPKR10` to buy EDC's number. A design call, not changed |
| Do warehouse and office jobs need the exterior horn hint? | Simon & Schuster hangs every horn inside; EDC's surveys with an Exterior page are schools | School jobs only |

## Settled 2026-11-24 (KAL-612 fixes 50, blind test 3 job 02 round 2: East Rockaway wireless locks)

| Rule | Call | Why |
| --- | --- | --- |
| A gateway moved to another reader port | **Changed: the gateways after it on the route follow it, until the next one he pinned** | A linear bus split at one gateway (Verkada AD Series setup: "linear bus topology"); East Rockaway round 2: GW-1-05 stayed on Reader 1, 755 ft back, after GW-1-04 moved |
| The fix the drop warning gives | **Added: the lowest gateway to two places, a reader port move only when it clears both buses, and the gateways that need their own 12 VDC supply** | Allegion AD-400/401 RS-485 network architecture diagram 113237: PIMs past the ones the controller feeds are "powered from an external 12/24VDC power supply"; EDC East Rockaway scope: "four (4) new local AL600 gateway power supplies" |
| A gateway on its own supply | **Added: Lock Power "at door" on a gateway; its chain's power starts over there, and the BOM buys an Altronix AL175ULX** | Allegion 113237 (above); EDC Norwood (hub job 113 gap 2) buys an AL175UL for hub power |
| Where `gateway place` puts a gateway | **Changed: at the door nearest its group's other doors, not their middle** | EDC East Rockaway scope: hubs "above accessible ceilings ... within the planned 30-foot building range of their assigned locks"; Hillsdale GGW: each PIM400 at the corridor label beside its star |
| The panel a placed gateway runs to | **Added: the nearest closet shown on its plan and that closet's ACP, and a note for a closet with gateways and no ACP** | EDC East Rockaway scope: "Gateway and controller cabling shall originate in the assigned network closet ... no common MDF home-run"; five AC12s in five closets |
| Two alike panels with gateways pinned to the same reader ports | **Changed: one Panel Type, a bus note that names no one panel's gateways, and no contact or REX note on a gateway-only panel** | East Rockaway round 2 printed H01 and H02 for one build |

### Owner's call (fixes 50)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| How many locks `gateway place` loads on a PIM400 | Schlage data sheet 104447: up to 16. EDC loads far fewer: Hillsdale GGW 71 wireless doors on 19 PIM400s (about 4), South Amboy 11 on 4 | Still 16 (a test from fixes 46 pins 16 + 2 for 18 locks), with a note on a PIM at 16 and `--locks 8` to split. Owner: say if the default should be 8 |

## Settled 2026-11-25 (KAL-612 fixes 54, blind test 3 job 04 round 3: Hawthorne paging; set 1 job 04 Amity)

| Rule | Call | Why |
| --- | --- | --- |
| Speakers `paging room` asks for in a room | **Changed: one ceiling speaker per 900 sq ft, rounded, one at least; a corridor (20 ft wide or less and 2.5 times as long) keeps Bogen's one per 20 ft** | OWNCS PA-S01 (Rev G): every classroom, lab and office of 74 to 650 sq ft takes one. Hawthorne zone diagram pp1 to 4: classrooms and labs of 700 to 1,300 sq ft take one, Y201 (1,475) and Y301 (1,608) two, the Loft (3,321) four. NWR7 Elements list: one per office. Bogen's 400 sq ft asked 98 drop-ins at Hawthorne to EDC's 74; with 900 sq ft the round 3 rooms ask 80 (64 + 16), 108% |
| A high room with no ceiling grid | **Added: `paging room --high` (or `--name X --high`/`--low` later); it takes one speaker at least, and the rooms hint names the flag for a short room of 3,000 sq ft or more** | Hawthorne's Pavilion Main Area (5,000 sq ft, open side walls) has no ceiling speaker; EDC pages it with 6 horns round the outside (diagram p5). The Loft (3,321 sq ft) has a ceiling and takes 4, so size alone can't tell |
| Room names on the issued set | **Changed: 10 pt on Arch D (4.6 pt on 11x17), line spacing with it** | set-check MIN_TEXT_PT 4.5 pt on 11x17 (LANL CSM200 212.1D); 8 pt printed 3.67 pt and failed job check (Hawthorne round 3 bug 1) |
| Zone colors | **Changed: a different color for every zone: 24 plain colors (the NQ-C4000-B3's 24 zones), then dark and light shades, then mixed colors** | Hawthorne round 3 bug 5: zone 11 repeated zone 1's blue. Bogen 750-00031E: B3 24 zones, NQ-C4000PZK adds 3 each |
| The outside horn hint and a recorded count | **Added: `paging outdoor <job> [--building X] --horns N`; the hint follows it (quiet at 0, asks only while fewer hang outside)** | Amity's PA System Diagram (an input) says "0 - Outdoor Speakers" on each campus, and EDC's survey says the same (PAGING reports p2); the hint fired on Bethany (set 1 round 8 regress.md) |
| Hint words | **Changed: the outside horn and coverage hints, and the multisensor, site cable, `closet backup`, `panel door`, `pathway size` and `device import` words, name no customer or job** | Plot is sold to any contractor; the outside horn hint quoted Hawthorne's answer key and the coverage hint Simon & Schuster's |

### Owner's calls (fixes 54)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Corridor spacing | Bogen: two ceiling heights, 20 ft at 10 ft (pinned by a fixes 51 test). EDC hangs hall speakers farther apart: Hawthorne about 26 ft (17 in 451 ft of corridor), OWNCS about 30 ft (PA-S01 hall tags SP-3-20 to 22, SP-4-22 to 24, 222 to 244 pt apart at about 7.5 pt a foot) | Bogen's 20 ft kept; at 25 ft Hawthorne's round 3 would ask 75 |
| Big common rooms | OWNCS hangs more than one per 900 sq ft in its library (897 sq ft: 4), lobby (637: 3), kitchen (368: 2) and cafeteria (1,800: 6); Hawthorne hangs one in its 1,275 sq ft Media Center | One per 900 sq ft; the hint asks fewer there, never more. Bogen's chart stays in `speakersForRoom` |
| A horn at every outside door | Hawthorne hangs most of its 14 horns by exterior doors (diagram pp1, 2, 5); Fort Lee hangs one SPT15A at Entrance 2 only (clickup-rebuilds gap 15); Kent Place hangs 23 round the outside | No door rule: the hint still clears once two sides have a horn (a fixes 52 test pins it), or follows a recorded count |
| Customer names left in app words | Tests pin "On Ringwood, EDC kept ..." (retrofit hint, fixes 36), "Hillsdale GGW" and "East Rockaway: five AC12s" (gateway notes, fixes 50); `closet amps` prints "as Eastern Regional HS hangs one" (AMP_AREA_RULE, fixes 55's lane); calculator names in labor rows name jobs (labor/rates.ts); product `source` lines cite jobs | Left as they are, for the owner: changing them breaks those tests. "EDC" itself is in about 140 app strings ("By EDC", "EDC library") |

## KAL-612 fixes 57 (blind test 3 job 01, Carteret Chrome Park, round 3)

| Rule | Change | Evidence |
| --- | --- | --- |
| Where a pole camera's surge protector is drawn when its detail draws it with no row (R17, S1) | **Changed: still bought with the outdoor enclosure (fixes 49), but drawn at the pole.** G02 leaves it out of the box, its key and its Terminations; `gear list` says it goes in the camera's pole box; the Bill of Materials Where names the cameras | Carteret INT p.3 draws the IDF NEMA enclosure with its POE360s, NetWaySP8X and NetWay5BTs and no surge protector; the Verkada Calculator 3.7 Bill of Materials buys 18 Ditek DTK-MRJPOE for 18 pole cameras. R17's and S1's details already draw the Ditek in the pole box |
| What existing conduit carries | **Changed: the cables of the home runs drawn along it, plus a Device named on it with no home run.** It takes no Device by distance. Its list, plan label, `pathway gc` and the Cable Schedule read the one list | Round 3 bug 2: B01/12 listed no Device while its label counted 3, and the Cable Schedule left "Existing conduit" off 9 cables. EDC's INT p.2 labels each reused run by the cables in it ("6-Cat6, EST 44% Conduit Fill") |
| A Verkada camera whose Location names a pole | **Added: it takes its pole Typical** (CB62-E Q16, CB62-TE Q17, CH63-E R17, CP63-E S1, CY63-E R21, CD63-E N12), as an indoor Location takes the indoor twin (KAL-695) | Carteret's calculator buys 18 ACC-MNT-POLE-1 for its 18 pole cameras, with 4 SJBOX-1 (CB62-TE), 11 HPEND-1 (CH63-E), 1 YPEND-1 (CY63-E) and XLARM-1 arms. Ladacin Schroth (hub job 74) buys the CY63-E pole mount. N12 is the owner's pole dome (2026-10-02, Hillsdale) |

### Owner's call (fixes 57)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The Enclosure Schedule note for an outdoor enclosure whose R17 and S1 surge protectors now hang at the poles | It still says "a surge protector here for 14, the rest at their poles", while G02 draws none in the box. test/kal612-fixes-49.test.ts pins "5 cameras, a surge protector here for 4, the rest at their poles" | Unchanged until the owner OKs it. A yes counts only the ones drawn in the box ("5 cameras, each with its surge protector at its pole") and changes that test |

## Settled 2026-11-25 (KAL-612 fixes 56, blind test 3 job 02 round 3: East Rockaway wireless locks)

| Rule | Call | Why |
| --- | --- | --- |
| A gateway on its own supply, past the BOM and the drop check | **Changed: the supply powers that gateway and the ones after it in the Cable Schedule, the Point Schedule, H01's Power Budget, Battery Standby and notes, and M01; the plan marks it PS** | Allegion 113237 (fixes 50); round 3 bug 1: DPS1 fed "1 board, 5 hubs" where 3 were on the panel |
| The gateway supply's battery | **Added: one 12 V 6 Ah battery a supply** | Altronix AL175ULX installation guide: "Connect one (1) 12VDC battery" at 12 VDC, BC300 box holds up to two 12 V 7 Ah; EDC East Rockaway calc: "Standard Battery, 12V 6AH battery" |
| Where the PIM's power lands on a Mercury reader port bus | **Kept the Cable Schedule's DPS1; M01 adds a note that lands Red and Black on DPS1, not VO and GND** | Mercury LP1502 data sheet: "Reader Power 12-24 Vdc ± 10 % regulated, 300 mA maximum each reader"; a PIM draws 250 mA (Schlage 24303034 p.9), so a second PIM on a port is past VO. Note 1's "Red VO, Black GND" and note 5's "from the panel's reader port" are pinned by kal612-fixes-46.test.ts, so the new note says where the pair goes |
| A panel in a nearer closet | **Added: the drop hint ends with it, and `job check`'s `gatewayCloset` hint names a closet with no panel at most half as far from a gateway as its panel and 100 ft nearer** | EDC East Rockaway scope: "Gateway and controller cabling shall originate in the assigned network closet ... no common MDF home-run is assumed"; five AC12s in five of nine closets |

### Owner's calls (fixes 56)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Which supply powers a gateway on its own | EDC East Rockaway buys AL600ULACMCB gateway supplies with two 12 V 6 Ah batteries each, in the serving closets; EDC Norwood buys an AL175UL for hub power | AL175ULX beside the gateway, one 12 V 6 Ah battery (kal612-fixes-50.test.ts pins the AL175ULX row). A supply in a closet is the nearer-panel hint's job |
| Hours for a gateway supply | EDC's calculators have no supply row; East Rockaway prices its four AL600s inside the closet row (C25, 1.75 h a closet) | 1.75 h a supply at the head-end rate |
| When a gateway is far down its chain with no nearer closet known | EDC East Rockaway: about 1,500 ft for 15 runs, about 100 ft a run | A hint past 500 ft (five runs), naming the farthest gateway of each panel |
| The existing `gateway place` note names East Rockaway ("five AC12s in five closets") and Hillsdale | App words must name no customer (round 3 summary, item 2) | Left: kal612-fixes-50.test.ts pins both texts word for word |

## Settled 2026-11-25 (KAL-612 fixes 58, blind test 4 job 02: Norwood modular building doors and intercom)

| Rule | Call | Why |
| --- | --- | --- |
| A pair of doors with crash bars and a removable mullion, on a Verkada reader | **Added: library A44.** A 24 VDC HES 9500-630 on the mullion for each leaf, both on one output of a 24 V Altronix AL600ULACMCB in the closet, triggered by the door relay set dry (None); crash bars kept, no EPT; one ADI 0E-RXD a door on the controller's 12 V AUX, on all the time; a recessed contact a leaf in series | EDC Norwood design REV A 11-13-2026 notes 2 to 5 and 7, scope In Scope 1 to 4, calculator (6 x 9500-630, 3 x 0E-RXD, 1 x AL600ULACMCB). HES strike catalog AADSS1058482 (250 mA at 24 VDC); ADI 0E-RXD manual; Altronix ACM series guide (SW1 OFF for 24 VDC, IN and GND trigger) |
| The same pair on a TD53 that is the door's own controller | **Added: library A45** (A9's wiring: contacts in series on IN 1, REX on IN 2, relay 1 to the supply's trigger) | Norwood note 1 ("use TD53 as the front controller/intercom; connect contacts to IN1 and REX to IN2"), note 5, scope In Scope 2 and 3. TD53 install guide p.20 |
| Which lock supply model a panel buys | **Changed: AL600ULACMCB (24 V, Class 2 outputs) when every new lock on its outputs is set for 24 VDC** (A44, A45); AL600ULACM otherwise, as before | Norwood calculator; Avon, Adelphi and East Rockaway calculators sell AL600ULACMCB |
| Which Typical a Verkada door dropped with no `--typical` takes when its words say a pair with crash bars | **Changed: A44 for a reader, A45 for an intercom** (`--leaves 2` or "pair", "double door" with "crash bar", "panic", "exit device"); A6 and A9 otherwise | Norwood, all three entrances |
| A security relay for an intercom whose wiring releases nothing | **Fixed: none bought**; I01 says the intercom unlocks the door through the controller in Command | The relay replaces the intercom's relay 1 on a release pair (ACC-IOX-RELAY guide p.7, p.10); with no release pair it has nothing to do |
| Labor for a pair with a strike on each leaf | **Added: each second leaf is a door row**: new install, the door's side, the strike, new wiring and its distance, and a door in set-up and project management | Norwood Labor Calculator, Door Type 3 (3 x RIM Surface Strike, 1 + 0.5 + 2 h door, 2 + 0.5 h wiring), 6 doors at B45 ($1,050) and B46 ($240) |
| A reader door and an intercom joined by its Door field, labor | **Changed: one reader, type INTERCOM** (was two readers) | Norwood Door Type 1: Reader Status NEW 1.25 h, Reader Type INTERCOM 2 h, one door |
| A door detail's conduit callout on a job whose plan notes say free air or no conduit | **Changed: "Cable, Free Air (No Conduit)"** | Norwood note 6 and scope Pathway Options ("free-air ... no conduit") |

### Owner's calls (fixes 58)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| REX on a crash-bar pair: the bars' RX switches through EPT-2s, or one motion REX a door | Meadowbrook ES (hub job 167) and OCVTS Jackson (168): HES 9500 with the exit device's RX, no motion REX; Norwood: one 0E-RXD a door, no transfers ("mullion power transfer only if needed") | Both kept: A32 and A33 for the RX switch, A44 and A45 for the motion REX. A dropped crash-bar pair takes A44 or A45 |
| One strike a pair or one a leaf | Meadowbrook: "an HES 9500" a door (A32, active leaf only); Norwood: two a mullion, both leaves released together | A44 and A45 buy two; A32 keeps one |
| A CAT 6 run hour for a TD53 that is its own controller | Norwood counts it ("Cat6 Runs for Controllers: 2", the TD53 and the AC43); Beaufort's two intercom calculators count 0 for their TD53 doors | Kept: no run hour for a Verkada intercom (two calculators against one) |
| The wiring distance band | Norwood calls every opening "Normal <100FT" on a 100 ft cable allowance; Plot's routes on the scaled plan run 128 and 105 ft (138 and 115 ft with slack) | Kept: the band follows the measured run |
| A security relay on a TD53 strike pair | Berje, Hardyston, OLSS, Union Catholic and Beaufort buy one ACC-IOX-RELAY a Verkada intercom door; Norwood's calculator buys none | Kept: one a door (five jobs against one) |
| Batteries for the lock supply | Norwood's calculator buys none for its AL600ULACMCB | Kept: Plot's standby batteries, as before |

## Settled 2026-11-25 (KAL-612 fixes 59, blind test set 4 job 01: New Hanover door locks)

| Rule | Call | Why |
| --- | --- | --- |
| Verkada ACCX-HUB-PIM cable (M18) | **Changed: two cables, L7 (18/2 shielded RS-485, hub to hub) and E2 (18/2 12 VDC, panel to first hub only); each next hub's E2 runs a few feet from its own supply** | EDC New Hanover design p.1 and p.2 "CABLE STANDARD (PIM <-> AC12): DATA: 18/2 shielded RS-485 - linear bus. POWER: 18/2 unshielded 12V"; "WIRING RULES": "Do NOT daisy-chain power across PIMs ... each additional PIM needs its own external 12VDC PSU"; SOW Rev B 5.1. M4 (Schlage PIM on other panels) keeps L6 |
| Supplies for hubs past the first | **Changed: one AL175ULX a room (hubs in one room still share, one per 1.75 A)** | New Hanover buys 3 supplies for 4 hubs in 4 spots; Norwood (hub job 113 gap 2) bought one for hubs together (rebuild-gaps-113.test.ts pins it) |
| ACCX-HUB-PIM reach | **Fixed: 200 ft, as the PIM400-485 it is; ACCX-HUB-GWE 30 ft as the GWE** | Schlage data sheet 104447; M18 note 4 |
| A lock across an outdoor gap | **Added: a lock whose Location or Description names a modular, portable, trailer or detached building counts only a gateway on its side; `gateway place` hangs one out there; a PIM whose closet reaches all its locks hangs in that closet** | Schlage PIM400-485 guide 24303034 p.5: 200 ft "through normal walls", same floor; REPTR400 / ANT400-REM for remote spots. EDC Murrayville added PIM-4 "for radio reach" to the modulars (SOW 5.2 "RF range validation"); PIM-2 "in the IDF next to the AC12" |
| Pin a lock to a hub | **Added: `device set <lock> --hub GW-1-02`, written to its Panel, wins over the nearest hub; two buildings' same-named hubs take the one nearer the lock** | EDC Murrayville p.2 "PIM -> DOOR MAP"; SOW 4 names each lock's PIM |
| A kept reader or wireless lock on the BOM | **Changed: its Blocks row prints Qty 0** (words unchanged) | Gap 4: "Qty 15" beside "(existing reader, kept)" read as a purchase |
| Demolition List with no Description | **Changed: prints the old model (`--oldModel`)** | Gap 8: MicroNode and Aiphone rows printed blank |
| An intercom that is its own controller on the riser | **Changed: its CAT 6 comes off the switch side, not off the ACP** | EDC New Hanover p.1: "IDF / PA Headend Rack -> Cable to Network Switch" |
| Access training | **Changed: one half day a site on separate sites** | Both New Hanover calculators, C35 "Training Half Days (Required per Site)": one each |
| New controllers replacing an old system | **Changed: the head end takes C23 "AC System Type: EXISTING" (0.25 h a door), the takeover row** | Both New Hanover calculators put EXISTING on C23 for a new AC12 replacing LenelS2 (1 h for 4 doors, 3 h for 12). The calculators have no removal row |

### Owner's calls (fixes 59)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A desk station with Verkada intercoms when none is drawn | Bought: New Hanover (both schools), Hillsdale, St Leo's, OLSS, Hardyston, Lavallette, Davion, Precision Textiles, Church and Mercy Hall. Not bought: Somerset (3 doors + 1 intercom), Kent Place. bom-systems-licenses.test.ts pins a job that names no school, with an A9 and no desk station license | On a school job (the project or title block names a school): one iPad, stand and LIC-TX a site, none when a DS Block is placed. `schedule desk-stations <job> on` for any job, `off` for none |
| Removing the old access system | EDC's calculators have no removal row; SOW 6.3 lists decommissioning as labor | Priced through the takeover row (C23 EXISTING), with a labor note; no separate line |
| A PIM hung in its closet versus at a corridor | Murrayville PIM-2 sits in the IDF; Bradley Creek's PIM moved out of the Media Center to Corridor C/G for reach | In the closet only when every lock it serves is within its reach of the closet; else by its locks |

## KAL-612 fixes 60 (blind test 4 job 03, Kuhl Corporation, Flemington: Verkada outdoor cameras, four buildings)

| Rule | Change | Evidence |
| --- | --- | --- |
| Which closet a camera in a Building runs to | **Changed: its own Building's closet first**, never a nearer one in the next building over the backbone | Kuhl SOW 2.5: "Each camera is hardwired to a switch within the same building"; SOW 1: "a new local copper cable run to network equipment within the same building". The run sent three Plastics Building cameras to Building 8's and Main's closets |
| Naming one of two Devices with one tag on one site Sheet | **Changed: the error names them by Building ("Building 8/C-1-01"), and that form works**; two in one Building and Sheet are named by id | Kuhl run, bug B: four areas on B01 each held C-1-01, the error offered "B01/C-1-01" four times, and that name was refused |
| Models Verkada stopped selling | **Added: CB52-E (next CB53-E), CB62-E (next CB63-E), CB62-TE (next CB63-TE)**, said by `device add` and now `block find` | Verkada help center, end-of-sale notices "CB52" and "CB62" (announced May 7, 2026, final orders August 5, 2026), which name the CB53-E/TE and CB63-E/TE in their place. Verkada's end-of-sale list (read 2026-11-25) has no notice for the CD53, CH53 or CY53, so Plot says nothing of them: the 63 series is sold beside them |
| A CB63-TE on a wall | **Added: Q18**, the CB63-TE with its ACC-MNT-SJBOX-1, as Q7 hangs the CB62-TE | Kuhl design PDF C-1-01: a CB63-TE on the Main Building aimed down the drive; SOW 2.1 "(1) CB63-1TBTE-HW" |
| An indoor CAT 6 run past 295 ft | **Added: the warning offers extended-reach riser CAT 6 (A9, Paige GameChanger 258310333, CMR, 656 ft)** beside a nearer closet and a PoE extender | Kuhl install note "C-1-08 will receive GameChanger cable"; SOW 2.2 "one new GameChanger extended-distance run", free-air inside the building. Paige data sheet: 2.5 Gbps and 100 W PoE to 656 ft. Outdoor CAT 6 (A7) keeps A8 |
| TRENDnet TPE-119GI | **Added to the gear catalog (POE95)**, so `gear set <job> <closet> <INJ> --model POE95` buys it | Kuhl SOW 2.1, 2.4: three TPE-119GI 95 W injectors beside the owner's switches. TPE-119GI data sheet |

### Owner's calls (fixes 60)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The injector for an outdoor four-sensor camera | Verkada's power table (help center, "Camera power requirements"): the CH63-E and CH53-E draw 35 W with IR and 51 W in extended temperature, 802.3bt; 51 W is the Class 6 (Type 3) limit, which a 60 W injector gives. EDC Haven at Davidson (hub job 119 gap 3) buys Verkada's 60 W ACC-POE-60WHS-NA for its outdoor multisensors; EDC Kuhl buys TRENDnet's 95 W TPE-119GI, and one for a CY63-E (802.3at, 25.5 W) on the owner's switch as well, but none for the other CY63-E | Kept: sized from the camera's PoE class (Type 3 outdoor: ACC-POE-60WHS-NA; otherwise ACC-POE-90W-NA). `gear set ... --model POE95` buys the TRENDnet |
| A switch and patch panel for four drops or fewer in a small building | EDC Kuhl hangs the JL681A next to the router and uplinks it with a 5 ft patch cord (SOW 2.2), no rack or panel; EDC Lebanon Library's calculator buys only the switch (hub job 155 gap 1). Plot's small fill (a VPM-4 with the switch and a 24-port panel) is pinned by test/rebuild-gaps-152.test.ts | Kept: the VPM-4 small fill. `closet wall <job> <closet> --rack none` hangs the switch on the wall with no rack. Both EDC jobs point to no rack and no panel: the owner should say whether to change the default and that test |
| `closet land-all` when nothing waits for a port | The Kuhl run read ok: false, "No closet has data cables waiting for a switch port.", on a job with every cable on an owner's switch, and asked for ok: true with a note. test/fixes-30-paging-bugs.test.ts and test/fixes-34-paging.test.ts (an owner's closet whose switch is by others) pin that error | Kept: the error. Changing it changes those two tests' expectations |

## Settled 2026-11-25 (KAL-612 fixes 61, blind test set 4 job 04: Brigantine paging)

| Rule | Call | Why |
| --- | --- | --- |
| Zones with one number in two buildings | **Changed: two buildings that each hold a PA or AMP keep their zones apart; a speaker joins its own building's zone of that number, or the one building whose amplifiers list it** | Brigantine bug 1: Zone 4 of the middle and the elementary school made one row, and closet amps put both on one closet. EDC's design gives each school its own amplifiers and zones (nyquist_Brigantine_MS+ES.pdf pp1-2) |
| Closets with one name on two sites in closet amps | **Changed: "MDF, Bethany Campus" and "MDF, Orange Campus" are two closets; the lines name a repeated tag with its building** | Amity, rechecked: closet amps sized both schools' MDFs as one and printed `device set Amity AMP-1-02` twice |
| A zone an amplifier lists with no speakers drawn | **Changed: the Zone column keeps its number; on a job that keeps existing paging, or for a zone named for the existing speakers, closet amps keeps it on its amplifier at 0 W, takes no new zone onto that amplifier and keeps its model** | Brigantine bug 5 (it keeps its exterior horns); Amity's "existing speakers" zones. Plot can't count watts on existing wiring, so it can't know what is left on that amplifier. On an all-new job a bare listing is a zone still to draw or left over, as kal612-fixes-52 pins |
| ATS signboards and their integrator | **Changed: the first ATS in a building takes X8 (integrator and sign); each one added after takes X15 (the sign alone, 120 VAC cord); job check names a second X8** | American Time PS03188: one EverAlert Integrator drives every display over Wi-Fi; Brigantine bug 2: 13 signs on X8 bought 13 integrators and 2,920 ft of 18/2 |
| Two Nyquist controllers in two buildings of one site | **Added: a hint, never a fault** | EDC's Brigantine design: one controller and I/O box in the elementary school, only 2 amplifiers and a pre-amp in the middle school (pp1-2); Hawthorne's YMC and Pavilion share one controller (set 3 job 04). Schools on their own sites each keep one (Amity; Linwood gap 112; New Hanover gap 107), so the hint asks only about one site |
| Digital wireless clock and network repeater | **Added: Z9 (Sapling SBL-31S-404-1R, 120 VAC feed behind it) and Z10 (Sapling SMA 1000 Network Repeater, CAT6 and a 120 VAC cord); a new DW takes Z9, a new RPT whose Model says network or that runs a CAT6 takes Z10** | Sapling SBL 3000 spec V4.9 (14.13 x 7.56 x 4.38 in, 45 mA at 115 VAC); Sapling Network Repeater spec V3.1 (85-264 VAC, RJ45 LAN, 11 x 8 x 1.7 in); SMA 1000 Network Repeater manual V5.1 (wall mount, indoors) |
| A TDR between two LENS heads | **Changed: owed only when the job adds or changes one of them; two existing heads are the owner's systems as they stand** | Brigantine bug 4; lens-design.md item 6 (the TDR is for controllers EDC links) |
| A wire guard in a room off the gym | **Changed: "Gym Office", "Gym Storage" and the like owe none; the gym and the locker room still do** | Brigantine bug 5; clock-design.md (guards for the rooms that see ball play) |

### Owner's calls (fixes 61)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Labor for an ATS sign, its integrator, a wireless clock and a clock repeater | The LENS tool's signboard row (LENSSIGN2) carries no install; there is no EDC clock calculator; the tool's per-item wall install (LENSINSTALL1) and assembly install (LENSINSTALL4) are its nearest rows | $250 a sign, clock or repeater; $100 an integrator (labor-rates.md) |
| One integrator per building or per site | Brigantine has an existing LENS head in each building, so two systems; a campus on one LENS head would share one integrator | One per building, as LENS systems are counted (lens-roles.ts) |
| The network repeater's part number | Sapling's spec sheet gives no plain ordering code | The key names "SMA 1000 Network Repeater" with no part number |
| Where X8's network and alert runs are measured | They still measure to the first sign's spot, not to the integrator beside the LENS cabinet | Left as it was |

## Settled 2026-11-25 (KAL-612 fixes 62, blind test set 4 job 02 round 2: Norwood modular building)

| Rule | Call | Why |
| --- | --- | --- |
| A security relay on A45 (TD53 as its pair's own controller, relay 1 on the supply's trigger) | **Changed: none bought or drawn** (TypicalSpec `noSecurityRelay`). A9 and the other intercom doors keep one a door | A45's only source is Norwood, whose design (REV A notes 1 and 5) and calculator buy no ACC-IOX-RELAY. The five jobs that buy one (Berje, Hardyston, OLSS, Union Catholic, Beaufort) are single-strike A9/A39 doors, so fixes 58's "five against one" did not apply to A45 |
| A45's cable | **Changed: A1 plus one composite L home to the lock supply** (L1: relay 1 on IN and GND, REX power from AUX; L4: the strikes), L2 and L3 at the intercom. Was E1, E2 and L4 as three cables | Norwood scope, Assumptions: "100 feet of composite door cable per opening (300 feet total), 100 feet of Cat6 to the intercom"; calculator: 300 ft composite, 125 ft Cat6 |
| The riser for an intercom that is its own controller, in a closet with an ACP, whose other runs land on the lock supply | **Changed: drawn off the network side (A1 to the patch panel), its supply runs forking to "Lock Power Supply"** as a 24 VDC horn's do. A closet whose supply is its only head end draws the supply box as before | Norwood gaps.md bug 4 (C01 drew A1, E1, E2, L4 leaving ACP-1-01); New Hanover's fix (59) only covered an intercom whose runs are all data |
| A Model that names another intercom than the Typical draws | **Added: `device set` hint and a job check fault** | Norwood bug 2: TD52 printed over A45's TD53 parts, mounts and notes |
| A reader and an intercom on one door, each Typical buying the lock | **Added: a job check fault** | Norwood bug 3: four strikes, two REX and two supply outputs for one pair; A45's note says the TD53 is the door's controller |
| Door side for labor | **Changed: a door whose words say "entrance" is exterior**, unless they also say inner, interior or inside | Norwood calculator B6, D6, F6: EXTERIOR for Front, Left and Right Entrance. Lopatcong MS CR-1-04 ("Main Entrance Vestibule, Inner Door") stays interior |
| Intercom master station rows (M28, M29) for a desk station with no cable, answering an intercom that is its own controller | **Changed: none** | Norwood and Beaufort (WHS, CMS) calculators buy ACCX-TBL-3 with no M28 or M29; OWNCS's wired IX-MV7-W keeps both (fixes-37 test) |
| A CAT 6 run hour for a TD53 that is its own controller | **Changed: counted when the job also has a new controller with its CAT 6 run** | Norwood B34 "Cat6 Runs for Controllers: 2" (AC43 and TD53). Beaufort's calculators, with no new controller, leave C34 empty, so both hold |

### Owner's calls (fixes 62)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The CAT 6 run hour for an own-controller intercom | Norwood counts it; Beaufort's intercom-only jobs count none (but have no new controller at all) | Counted only beside a new controller's run |
| "Entrance" as exterior | Norwood's three entrances are EXTERIOR; an indoor "gym entrance" would read exterior too | Exterior unless the words say inner, interior or inside |
| The wiring distance band (gaps 3c) | Norwood calls all three openings "Normal <100FT"; Plot measures 112 to 138 ft | Left as fixes 58 kept it: the band follows the measured run |

## Settled 2026-11-25 (KAL-612 fixes 63, blind test set 4 job 01: New Hanover door locks)

| Rule | Call | Why |
| --- | --- | --- |
| Where `gateway place` hangs a hub | **Changed: at the door nearest the group's other doors, as before, unless that door leaves a lock past three quarters of the reach; then on the straight run between two of the group's doors, at the spot whose farthest lock is nearest** | New Hanover design PDF p.1 and SOW Rev B: Bradley Creek PIM-1 moved to Corridor C/G, between AC-AD-1/2 and AC-AD-3, "better RF for AD-1/2/3"; Plot's door spot left AC-AD-3 187 ft away, the central spot 100 ft. East Rockaway (blind test 3 job 02) still hangs each group by its doors or in its closet; two of its dry-run spots move onto the run between their doors (178 and 151 ft down to 89 ft) |
| `device range` gaps | **Changed: `gaps` lists the gaps that name the Device; `sheetGaps` the rest of its Sheet's** | Round 2 bug: GW-1-02 listed GW-1-01's five lines as its own |
| To of a cable on a supply set at the door | **Changed: "Lock Power Supply at IC-1-01", as its Termination Location says** | Round 2 bug: it read "Lock Power Supply, ACP-1-01" |
| Controllers needed for the gateways | **Changed: counted for each site when the sites are separate** | Round 2: two schools, one AC each, read "5 gateways need at least 2 controllers" |
| The IDF hub's short link in labor | **Kept: it counts as a shielded run** | Murrayville calculator, Labor Calculator: "How many Shielded Runs for GWE or Sub Boards: 4" for 4 PIMs (8 h), Bradley Creek 1 for 1. The SOW's "no counted cable run" (4.2) is cable bought: the calculator buys 3 runs of 18/2 shielded and 3 of 18/2 unshielded. The tester's 4 runs was the cable count, not the labor count |
| A new AC42 that runs only wireless lock hubs | **Added: a hint, never a fault, in `panel list`, `panel show` and `job check`** | EDC puts an AC12 on a panel of hubs alone: New Hanover (one AC12 a school, 1 and 4 hubs), Hillsdale (8 AC12s for PIM400s, AC62 and AC43s for wired doors), Norwood (AC12s for hubs, AC42s for wired doors), Woodland Park Library, Somers Point. South River HS runs AH30 hubs on existing AC42s: existing panels get no hint |

### Owner's calls (fixes 63)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| How far out a lock may sit before the hub moves off the door | Schlage gives 200 ft as a typical reach that walls cut (104447); EDC moved Bradley Creek's PIM when its far lock sat near that edge; no EDC page gives a number | Three quarters of the maker's reach (150 ft of 200) |
| Plot's own pick for a blank-model Verkada panel of 2 to 4 hubs | Plot still picks an AC42 (ruling 2026-10-03, made by Claude); EDC's jobs above use an AC12 | Left as it was; the new hint names the AC12 for a typed or picked AC42 |

## Settled 2026-11-25 (KAL-612 fixes 64, blind test set 4 job 03 round 2: Kuhl cameras)

| Rule | Call | Why |
| --- | --- | --- |
| Which closet `closet land-all` lands a camera on | **Changed: the same pick as `device list` (the plan area's Building first); `homeClosetOf` passes the whole Device** | Kuhl round 2 bug A: three Plastics Building cameras landed on Building 8's and the Main Building's switches over the backbone. SOW 2.5: "Each camera is hardwired to a switch within the same building" |
| A cable sent to the owner's switch by `device set --closet`, or landed by an edit | **Changed: no port number, "port by owner IT", as Land all lands there** | Kuhl round 2 bug D; fixes 29 (blind test 2 job 05 bug B1): the owner's IT gives each port |
| Which Typical `block find`'s hint makes a Block on | **Changed: the wall detail first, then any not on a pole or cellular, else the first listed** | Kuhl round 2 bug E: the CB63-TE hint named Q3 (pole). The CB62-TE Block takes Q7 (wall); EDC's Kuhl page hangs the CB63-TE on the Main Building's wall |
| A camera count far past the scope | **Not added: Plot holds no scope count.** The task text never reaches the job (the job keeps a name, systems and title fields), so there is nothing to check a count against | Kuhl task-full.md gives 8 to 11 for scoring only; the task the designer saw gives no count |
| An owner's switch out of open ports | **Added: `gear set <closet> <switch> --open-ports N`; job check fails past N and notes when the cables fill all N** | Kuhl walk note: Building 8's switch has 9 open ports; the round 2 design put 9 cameras there with no word from Plot. EDC's SOW puts 5 there |

## Settled 2026-11-25 (KAL-612 fixes 65, blind test set 4 job 04 round 2: Brigantine paging)

| Rule | Call | Why |
| --- | --- | --- |
| A building paged from another building's head end | **Added: one NQ-P0100 pre-amp with its amplifiers, in its first amplifier closet (Head End group), with a CAT 6 run; the campus controller hint says so** | EDC's Brigantine design: "2 amps and 1 pre-amp" in the middle school, the controller and I/O box in the elementary school (nyquist_Brigantine_MS+ES.pdf p.1). Following the hint took the middle school's pre-amp away with its head end (round 2 row 4) |
| Equipment tied to a deleted Device | **Changed: it goes with the Device, and the cables landed on it wait to land again** | Brigantine round 2 bug 1: the head end's own switch stayed with two amplifiers landed on it, and job check failed "PA-1-01 is tied to a Block that is gone" |
| The EverAlert integrator drawn beside LENS | **Changed: an ATS on X8 within 15 ft of its system's LENS head end, with other signs in the system, buys no display and no sign labor** | X8's own note 1 (American Time: the 18/2 to Input 1 at 15 ft or less, so the integrator hangs beside the LENS cabinet); American Time PS03188 sells the integrator and each display apart. Brigantine round 2 bug 3: 15 displays for 13 signs |
| Rooms an existing speaker covers | **Changed: an existing speaker covers its room in the rooms hint, and a building whose amplifiers keep zones on the existing wiring has its rooms covered unless new indoor speakers are drawn there** | Brigantine round 2: the school keeps its indoor speakers on Zones 1 to 3, drawn nowhere, and the hint asked for speakers in every stair, toilet and office; EDC's answer adds none |
| A building's page-all | **Changed: `--zones all` takes the zones an amplifier lists with no speaker drawn; `--building` keeps the group to that building's zones and speakers** | Brigantine round 2 bug 2: the group kept only "4 Exterior" and counted both buildings' horns (16) |
| A library Typical a `device add` batch copied in and no Device kept | **Changed: it goes again, and its Block points at the library entry, as a new job's Blocks start** | Brigantine round 2 bug 4: a network repeater copied in Z6, its Block's default, then took Z10; Z6 stayed unprinted, so the set printed Z1, Z2, Z3 and Z5. On the set 1 Amity replay an unused Z1 (master clocks set to no Typical) goes too; nothing printed changes |

### Owner's calls (fixes 65)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A pre-amp in every amplifier building that has no controller | Brigantine buys one in the middle school (p.1). Hawthorne (set 3 job 04) adds amplifiers to the owner's own Nyquist system in two buildings and buys one NQ-P0100, for the Bluetooth music, not one per building (proposal p.3) | Only on a job that buys a new head end (V17) in another building; an add-on to the owner's system buys none, so Hawthorne does not change |
| How near is "beside the LENS cabinet" | X8's note 1 gives 15 ft for the 18/2; a corridor sign right outside the LENS room could fall inside 15 ft | 15 ft on the plan's scale, and only when the system has other signs |
| The rooms hint's words name EDC ("EDC puts one in each stair ...") | The suite rule says app words never name a customer; test/kal612-fixes-41-paging.test.ts pins the words | Left as it was: changing it changes that test's expectation |

## Settled 2026-11-25 (KAL-612 fixes 68, blind test set 4 job 01 round 3: New Hanover door locks, with job 02 Norwood held level)

| Rule | Call | Why |
| --- | --- | --- |
| A CAT 6 run hour (C34) for a controller that runs only wireless lock hubs | **Changed: none.** A controller with a wired door keeps its run, and a TD53 that is its own controller still counts its run only beside a counted one (fixes 62) | New Hanover's two calculators leave C34 empty for the AC12 of hubs at each school (Bradley Creek 071626, Murrayville 081226), though the SOW has EDC give the AC12 a network drop. East Rockaway's V2 (blind test 3 job 02) leaves it empty for five AC12s of 15 GWEs. Norwood counts 2 for its wired AC43 and its TD53; OneKey's V1.4 counts 2 for its AC42s; Beaufort's intercom-only tools count none. One rule fits all five: the hour belongs to a controller of wired doors. New Hanover labor goes from $21,527.50 to $19,772.50 against EDC's $19,895; Norwood stays $15,002.50; Lopatcong MS replays with no change |
| Door side (C6) for a wireless lock door | **Changed: always INTERIOR**, whatever its words say | New Hanover Door Type 2 (both calculators, D6): every reused AD400 is INTERIOR, the SOW's five Murrayville "exterior" doors among them. East Rockaway (46) and OneKey (column C) price their wireless locks INTERIOR too. No calculator puts a wireless lock on EXTERIOR. Fixes 62's "entrance is exterior" stays for wired doors (Norwood) |
| `panel list` and `panel show`'s AC12 hint on a job where two buildings share the panel's tag | **Changed: the command names the building** ("Bradley Creek ES/ACP-1-01"), as `job check`'s hint did | Round 3 gaps: the bare tag was refused by `device set` |
| Cable Schedule Pathway for a hub on an AC12 in a closet, with a home run drawn to that closet | **Changed: the drawn route** ("Home run to IDF", 192 ft) in place of "Estimate: to the controller at the door" (200 ft) | Round 3 gaps: the Door Schedule already read the drawn run. An AC12 at its door, and a hub with no route drawn, keep the estimate |
| A bare tag in `pathway add` / `pathway edit --devices` that two buildings share | **Changed: the one on the route's Sheet**, when only one is there; otherwise still refused | Round 3 gaps (still there from round 1): `--sheet B01` already named the building |
| Where the Demolition List takes off a replaced unit whose new Device goes elsewhere | **Added: `device status <job> GW-1-01 replace --from "Rm 35"`**: Location reads Rm 35 and Work says to remove the unit there. Replacing a hub without `--from` gives a hint | New Hanover design PDF p.1 and SOW 5.2: Bradley Creek's new PIM-1 is "intentionally relocated from the existing Media Center PIM toward Corridor G", so the old PIM comes off in another room. A camera or reader swap keeps "at this spot", as before |

### Owner's calls (fixes 68)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The TD53's security relay, 12 V relay supply and AL175ULX at the door, against one AL600ULACM a school | New Hanover's calculators buy one AL600ULACM a school and no relay; the SOW lists ACC-IOX-RELAY "as needed" and the design page "if strike load exceeds TD53 relay". Beaufort's first issue (and Berje, Hardyston, OLSS, Union Catholic) buy the relay on single-strike TD53 doors; Beaufort Rev B drops it. Verkada's relay guide puts the relay on the secure side for an outside door | Left as it is (A9 buys the relay; A45 does not, fixes 62). No points ride on it. Say if a TD53 on a reused strike should drop the relay |
| A wireless lock at an outside door that is new, not reused | No calculator has one: every wireless lock column seen is INTERIOR | INTERIOR, as the reused ones |

## Settled 2026-11-25 (KAL-612 fixes 70, blind test set 5 job 02: South River ES wireless locks)

| Rule | Call | Why |
| --- | --- | --- |
| The hub `gateway place` and the guide pick on Verkada panels | **Changed: Verkada's own hub**, M18 (ACCX-HUB-PIM) for AD-400 locks and M17 (ACCX-HUB-GWE) for LE and NDE, over a Schlage hub Typical no gateway uses yet | South River ES calculator (24 ACCX-HUB-GWE, 2 ACCX-HUB-PIM); Norwood (hub job 113), Somers Point (148), Montgomery (81) |
| Hubs in a closet | **Changed: one PIM a closet**, with its locks inside its reach; the rest by their locks | South River ES design p.1, p.2: each hub in the corridor ceiling by 2 to 4 locks. Murrayville PIM-2 in the IDF stays (New Hanover p.1), so the closet keeps the full reach |
| How locks group | **Changed: of the seeds with the biggest group, the outermost first**, and a spot between doors kept inside the floor's outline | Round 1 grouped rooms 209 and 211 and hung their hub over the roof |
| A lock's hub after `gateway place` | **Changed: its own group's hub**, written to its Panel field | Round 1: all 23 lower level locks paired with GW-1-01 |
| Labor for a hub on a Block of its own category | **Changed: priced as a hub** (C30 2.5 h install and wiring, C33 one shielded run) | South River ES calculator: 26 hubs, 65 h and 52 h |
| C3 and C5 locks | **Changed: bought** (LEBMB, NDEB), no longer by others | South River ES (65 LEBMB), Somers Point (124 LEBMB), Avon (LEBMS), Norwood and Montgomery (NDEB), Manchester (NDEBBD) |
| Wireless lock extras | **Added: 8643T fobs, 100 a site; a Pro-Lock jig a lock line a site (LE mortise, AD-400 exit trim); 2 clamps a site** | South River ES: 300 fobs, LEBMB and AD400993R jigs, 2 clamps; Somers Point: 200 fobs, 2 jigs, 4 clamps for two schools |
| Power for ENGAGE hubs past the first | **Changed: one AL600ULACMCB and one 12 V 6 Ah battery a closet** for M17 hubs out on the plan; other Verkada hubs keep an AL175ULX where they hang; H01 lists every hub on its supply | South River ES (4 for 4 closets), East Rockaway (4, none where the AC12 powers its one hub), Avon (1) |
| A route drawn closet first | **Added: `pathway add` warns** of the long runs it makes, with the far-end-first fix | Round 1: an AC12 in the MDF read 394 ft of CAT 6 with no word until job check |

### Owner's calls (fixes 70)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Verkada's hub or Schlage's on a Verkada job | Avon (hub job 05) kept Schlage's own GWE and PIM400-485 on its existing Verkada system | Verkada's hub; type `--typical M4` or M10 on the hubs to keep Schlage's |
| AL600 or AL175 for an ENGAGE hub closet | Norwood (hub job 113) bought an AL175UL a hub closet; three jobs bought AL600 | AL600ULACMCB a closet; a hub not on a plan keeps the AL175ULX rule |
| One or two 12 V 6 Ah batteries an AL600 | East Rockaway two each, South River ES one each | One |
| Fobs and jigs | East Rockaway (46 LEB locks) bought neither; the fob count is the owner's (300 and 200 seen) | Bought: 100 fobs a site, one jig a line a site |
| PIM hubs (M18) in the corridors past the first | New Hanover: one supply each where it hangs; South River ES fed its two PIMs from the closet AL600 | One AL175ULX each where it hangs, as before |

## Settled 2026-11-25 (KAL-612 fixes 69, blind test set 5 job 03: Linde Keasbey fiber backbone)

| Rule | Call | Why |
| --- | --- | --- |
| Labor for a new fiber backbone (Plot Nightly) | **Added: calculator `cabling`, EDC's Fiber Optic Calculator C11: 4 h set-up, 1 h per 5 runs, feet bought x (1 + run factors) x 0.008, connectors / 6, enclosures 0.5 h in a rack or 1 h on a wall, strands / 3 per run for the test, rounded up to whole hours** | Linde 7/31/25 and Trenton McKnight 6/11/26 calculators, rows 8 to 11 and 94 to 102. Run factors: Occupied Warehouse 0.5, length past 200 ft 0.3, armored 0.2 (row 8) |
| Fiber run length | **Changed: the drawn route between the two closets when there is one (ends within 5 ft or 1/4 in of each spot), else a typed length, else the estimate; fiber adds 30 ft (a 5 ft drop and a 10 ft service loop at each end) in place of copper's 10 ft** | Calculator row 26 "includes up and down"; BICSI TDMM 3 m slack in the TR; LSU spec 27 13 00 3.1 A.2 "10-foot-long service loop" |
| Fiber bought | **Added: the run over 0.85, in 50 ft steps ("order 350 ft, cut length")** | Calculator row 26 = ROUND(0.85 x bought / runs); Linde 350 ft for a 298 ft run, Trenton 350 ft for two 149 ft runs |
| Fiber end parts | **Changed: Leviton FASTCAM connectors on every strand at both ends; a 6-fiber SC HDX plate up to 6 strands, 12-fiber LC plates past that; one duplex 3 m cord to the switch at each end; a "Fiber Test" line per cable** | Linde calc rows 77 and 80 ("6 position SC connector panel", SC connectors), D45:D47 cords, row 43 certified; Leviton specs 49991 and 5FUHD |
| Rack sizes | **Added: `--rack 10` (Middle Atlantic EWR-10-17SD, 24.5 x 23.4 x 17.3 in, 10 RU); `gear set ... RACK --model <part>` picks a catalog rack; `--stand floor`** | Linde legend "RACK MA-EWR-10-17SD 2"; Middle Atlantic EWR data sheet (8, 10, 12, 16U only) |
| Riser contents of a fiber-only closet | **Changed: "FE (N1)" in place of Plot's "PP (C6)" and Patch Cords** | Linde C01 drew a CAT 6 panel in two closets with no copper |
| Rack page for a closet whose wall stays | **Changed: a rack he picked, EDC's, prints its elevation; with nothing else to list, no existing-conditions column** | Linde gap 5: `--wall existing` printed no rack, `--wall new` drew plywood, a trough and an outlet the job lacks |
| J-hook route weight | **Changed: a conduit's weight (0.035 in) in long dashes** | Linde B01 printed the route under half a point on 11x17; EDC's layout draws it bold |
| Legend with no Devices | **Added: a Pathways key for each route kind the plans draw (home runs left out)** | Linde A02 listed nothing; EDC's legend keys the route |
| Fiber jacket inside one building | **Added: an Issue warning when it is not plenum, naming CommScope P-006-DZ-5L-FSUAQ for 6-strand OM3** | Linde calc D17:D19 armored plenum multimode |

### Owner's calls (fixes 69)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Fiber labor rate | Trenton's calculator prices $175 an hour; Linde's (2025) $150 | $175, the newer sheet |
| Buy step | Both calculators land on 350 ft; neither states a step. A reel or a cut to the 50 ft is the plain reading | 50 ft |
| Drop at each end | The calculator says only "includes up and down"; Plot's 10 ft ceiling to a rack on the plywood is about 5 ft | 5 ft |
| SC or LC for 6 strands | Linde's calculator prices SC panels and connectors; the scope and the blind test inputs say LC; Leviton makes no 6-fiber LC HDX plate | SC up to 6 strands, LC past that |
| Patch cords | Linde buys 2 (one each end); Trenton's sheet lists 6 | One duplex cord at each end |
| Strands terminated | Linde terminated 4 of 6 (D28); nothing in the inputs says to leave 2 dark | Every strand |
| Rack labor on a fiber job | Linde's fiber calc has no rack line; Trenton's copper calc gives 2 h a rack ("rack and plywood") | 2 h for each new EDC rack in a closet the fiber ends in |
| `--rack 6` | Middle Atlantic makes no 6U EWR; existing tests (wall-fields.test.ts "takes his 6U", rebuild-gaps-152 152-1) pin 6 to the 8U EWR-8-17SD | 6 stays the 8U; its reply names the Echogear EGAV-PRE6U600D as the true 6U by `gear set --model` |
| A wall rack on the floor | Linde's notes set IDF 2's rack on the floor; Middle Atlantic's EWR sheet says nothing on floor use | Allowed by hand (`--stand floor`), never by Plot |

## Settled 2026-11-25 (KAL-612 fixes 71, blind test set 5 job 01: Red Bank Marine Park cameras)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Power class at the switch, surge protector and injector | **Changed: `job check` fails when a box in a camera's path gives less than its camera needs, naming the 802.3bt part and the `gear set` command** | CH63-E pole detail (R17): switch and surge protector must carry 802.3bt. Altronix DS_NetWaySP8WP and DS_NetWaySP8X2: 802.3af/at, 30 W a port. DS_NetWay5BTQ: four 90 W 802.3bt ports. DS_NetWaySP8BTWPX: four 90 W, four 30 W |
| The outdoor enclosure's parts | **Changed: an Altronix WP3 NEMA 4 box, with the NetWaySP8WP (PoE+), or the NetWay5BTQ board when a camera there needs 802.3bt; no TBD part** | EDC's Carteret calculator (set 3 job 01): ALT-WP3, ALT-NETWAY5BTQ x3 for the CH63-E poles, ALT-POE360. EDC buys NETWAYSP8WP on Englewood Parks 13, Hopatcong 63, Senior 64, Modick 66 (clickup-rebuilds) |
| `gear set` words on a catalog box with no `--model` | **Changed: it keeps the box's part and takes the words; a box with no part asks for `--model` with them** | Red Bank commands.log line 51 failed with no way to name the switch |
| Camera pole | **Changed: a `cameraPole` symbol, a Legend row, and a Camera Poles BOM group with the pole and its anchor basket; `block find pole` gives the command** | StrongPoles 25 ft SteadyMax spec sheet (SP-SM25XH: 6063-T6, 8 in to 6 in round tapered, rated for three cameras); SteadyMax 20/25/30 Anchor Basket Assembly (four 1 in galvanized bolts) |
| Camera coverage | **New: `camera coverage` gives each camera's floor at Observe (62 px/m, IEC 62676-4) through its maker's lens, and with `--area` the share seen and the least count of each model; a hint only** | Red Bank gap 2; paging coverage --area for horns |
| AutoCAD SHX words and the graphic scale bar | **Changed: `plan text` and `sheet plan` read the "AutoCAD SHX Text" notes AutoCAD keeps beside words drawn as lines, and a graphic scale bar's numbers** | Red Bank bid set p.8: 568 SHX notes, "GRAPHIC SCALE" over 0, 20, 40, 80, and "1 inch = ft." with the 40 in its own box |

### Owner's calls (fixes 71)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Does DITEK's DTK-MRJPOE carry 802.3bt | DITEK's older DTK-MRJPOE sheet names 802.3af/at only. DITEK's listing and the 2024 DTK-MRJPOES and DTK-MRJPOEX sheets name 802.3bt Type 3 and 4, up to 144 W, and EDC's Carteret calculator buys DTK-MRJPOE for each CH63-E | Passes as 802.3bt (144 W). Swap to DTK-MRJPOES if the owner wants the newer sheet's part |
| The NetWaySP8WP has its own NEMA 4/4X box and 120 W supply | DS_NetWaySP8WP: a complete outdoor unit. Plot still draws it inside the WP3 with POE360 supplies, as the enclosure layout always has | Kept the WP3 and POE360s, so the fixes 45 expectations hold |
| A camera pole Block in every new job | test/device.test.ts pins the default Block list; the GC hand-hole took the same road | No stock Block: `block find pole` gives the one `block add` command |
| The anchor basket's part number | StrongPoles' spec sheet names the SteadyMax 20/25/30 Anchor Basket Assembly with no part number | Prints "SP-SM25XH anchor basket" |
| A pole and its camera on one spot | The sameSpot check fails a pole placed on its camera's own spot | The hint says to place the pole just beside its camera |

## Settled 2026-11-25 (KAL-612 fixes 72, blind test set 5 job 04: Avon ES reader doors)

| Rule | Call | Why |
| --- | --- | --- |
| A Verkada reader door whose exit device has no electric hardware, or that keeps its electric hardware | **Changed: dropped with no `--typical`, it takes library A8 (no REX) in place of A6, on the composite L (L2 spare).** A typed Typical stays, and `device add` and `job check` offer A8 as a hint (`doorHardware`) | Avon ES design REV A 2-20-2025 and calculator: no REX on any of five doors (Doors 3, 5 exit devices; 1, 2, 4 reuse their hardware), "Run new comp cable to the door" on each, 2 x 500 ft composite. Washington Twp Library (hub job 46): inside doors keep their lock, no REX. Meadowbrook ES (167): rim exit pairs with no motion REX |
| An exit device with no electric hardware, strike by others | **Added: a hint** naming `--lockModel "HES 9600-630"` (surface rim strike for the bar's latch), never a silent buy | Avon Doors 3 and 5: "New HES 9600 RIM Strike for Exit Device 3/4 Latch"; calculator 2 x HES 9600-630 |
| Hardware words that say the door keeps its electric hardware | **Added: a hint** naming `--kept lock` | Avon Doors 1, 2, 4: "Reuse the electronic hardware currently installed" |
| Hardware words that say electric latch retraction (QEL) on a strike Typical | **Added: a hint** naming A28 | Ringwood Ryerson (hub job 96): A6 retyped for a QEL bar |
| A reader's Wall type | **Changed: `--wallType Mullion` buys no ACC-AD-BP, as mullion words did; Brick (block, CMU, concrete, stone) keeps it, and the Access schedule's Notes say "Reader brick mounted, on its backplate."** | Avon Door 1 "New Brick mounted AD34 Reader", Doors 3 to 5 "New mullion mounted AD34 Reader". Backplate rule as KAL-699 (Mt Holly 46 of 46; Morehead City none on mullions) |
| The ACP's Blocks row beside its boards under Head End | **Changed: "ACP (one panel, 2 boards), see Head End ..." when a panel holds more than one board** | Avon calculator lists one line, AC42-HW Qty 2; Plot's "AC43, 1" beside "AC43, 2" read as three controllers |
| A scale measured from two points | **Changed: within 2% of a standard scale, on a plan with nothing on it yet, it rounds to it (reply `roundedFrom`; `--snap off` keeps it). Past 2% the reply's note says the scale is measured and names the nearest standard one** | Avon's scans have no scale bar; title blocks printed 1" = 22'-2 5/8" and 1" = 21'-7 3/4". Two points picked on a scan miss by about 1% |
| `plot labor --help` | **Fixed: a group word with --help prints that group's usage** | Avon gaps.md, Plot bugs |

### Owner's calls (fixes 72)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Backplates on Avon | EDC's notes say Door 1 brick and Doors 3 to 5 mullion (Door 2 says neither), which by KAL-699's rule buys 2; the calculator buys 3 | The rule stays: one with each AD34 not on a mullion |
| Library A8 typed by hand runs three cables (L1, L3, L4); A8 picked from the hardware words runs the composite L | Avon runs composite to every no-REX door; A8's own note says "No REX, so no composite" | A typed A8 is unchanged; the hint to A8 adds `--cable L` |
| REX on a kept-hardware door | Avon and Washington Twp leave it off; Pinelands (161) keeps the old REX on a takeover door | No new REX where the words or `--kept` say the lock stays; a reader swap keeps everything, as before |

## Settled 2026-11-25 (KAL-612 fixes 66, blind test set 4 round 3: Brigantine ports, Kuhl ports)

| Rule | Call | Why |
| --- | --- | --- |
| The NQ-P0100 pre-amp takes its own switch port | The lowest port no cable holds on its amplifiers' switch (from Port 7 on a head end's own switch), worked out each time; listed on the Patching Schedule; `job check` fails on a shared port | Bogen NQ-P0100 spec sheet: one RJ45 network port, so one switch port. Brigantine round 3 printed PRE-01 on AMP-1-01's port 2 |
| A Device whose cable is `--` holds no switch port | Land all frees it; panels and existing Devices keep theirs | A port with no cable patches nothing. Brigantine round 3: the Wi-Fi sign (X15) kept SW-IDF 1 port 1 |
| The rack in an existing closet on the owner's network | "Existing Rack (by others)", and the owner's switch, PDU and UPS with no model, whatever the drop count | The same rule Plot already gave a closet of four drops or fewer and the owner's existing rack (fixes 29, Great Meadows hub job 163, Amity). Brigantine round 3: the MS closet's six drops printed an EWR-12-17SD nobody gave |
| The site walk's open ports | Printed with the switch in the closet's key | Kuhl EDC page: "9 open ports" called out on the switch photo |
| `device set --closet` across buildings | A hint naming the Device's own building's closet; the move stands | Kuhl SOW 2.5: each camera wires to a switch in its own building. A deliberate cross-building run is allowed (a backbone) |

### Owner's calls (fixes 66)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| EDC's patch panel and cable manager in the owner's existing rack with five or more drops | Watchung Hills and St Leos (existing rack: EDC buys none); Brigantine's MS closet still buys PP-1 and HCM-1 for six drops | Unchanged: only the rack's name and the owner's gear words follow the existing-closet rule; the panel stays EDC's until a job shows which |
| Item 3, MS Zone 3's blank To | The PDF prints "Zone 3 Gym Auditorium and Multi-Purpose Speakers" wrapped on two lines; `pdftotext -layout` puts the two lines above and below the row | Not a bug; a test pins the cell |

- Hub closet supply (merge of fixes 70, Nov 25): the closet AL600ULACMCB serves two or more ENGAGE hubs past the first in one closet; a lone extra hub keeps the AL175ULX beside it, as bughunt-8 (hub job 115 gap 4) pins. South River and East Rockaway each have several hubs a closet, so both still take the closet supply. Avon (hub job 05: 1 AL600) is the owner's call.

## Settled 2026-11-25 (KAL-612 fixes 74, blind test set 5 job 01 round 2: Red Bank Marine Park cameras)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Level `camera coverage` measures an area at | **Changed: `--level detect\|observe\|recognize\|identify` (IEC 62676-4, 25/62/125/250 px/m, the DORI levels makers print); with none, an area is measured at Detect when every camera there is an outdoor model, else Observe; the reply gives the share at each level** | EDC's Red Bank layout (RB MARINE PARK Layout 7/30/2025, p.1: 9 CD62-E, 4 CH52-E over the park and two lots, about 274,000 sq ft). Through Plot's lenses (CH52-E at 25 ft, CD62-E as its successor CD63-E at 12 ft): Observe 4 x 14,200 + 9 x 4,900 sq ft, about 37% of the area; Detect 4 x 97,000 + 9 x 30,600, about 2.4 times it. Plot's 6 CH63-E on poles: 32% at Observe, 98% at Detect |
| A mix and spots | **New: `mix` gives what each camera kind on the job, plus a library dome and multisensor of the same maker when the job has none, takes for the area and for the part nobody sees; `spots` places multisensors where each sees the most new floor while it sees more than a dome would; the rest goes to domes** | Red Bank round 2 gap 1: "at least 19 CH63-E" with no spots and no dome. EDC mixes domes on the building and lot with multisensors on open plazas (same layout) |
| `--area` by name | **New: a room or area outlined with `paging room --name`, or a Sheet area from `sheet area add --name`** | Red Bank round 2 gap 2: the park had to be typed as 15 points |
| What fits a NEMA box | **New: boards laid on the backplane by the makers' sizes with half an inch round each; Plot picks a WP3, else a WP5; `job check` fails a box its boards don't fit and names the bigger one** | Altronix DS_WP3: 13.3 x 11.3 x 5.59 in, one supply and one sub-assembly spot (NetWay5BT(Q) listed there), two 12 V/7 Ah batteries; DS_WP5: 19.31 x 17.32 x 9.58 in, four 12 V/12 Ah. DS_POE360 board 7.75 x 4.5 in; DS_NetWay5BTQ 5.625 x 4 in. Carteret INT p.1: "(1) NETWAY5BT, (1) WP3 Encl" at a field spot |
| Where the enclosure's 1500 VA UPS goes | **Changed: indoors, feeding the box ("1500 VA UPS, indoors, feeds the Enclosure"), drawn beside the box on Section G** | APC SMT1500C: 8.62 x 6.73 x 17.28 in, indoor, 0 to 40 °C; Altronix lists only its boards and 12 V batteries for the WP boxes. EDC's Red Bank IDF is inside the bathroom building |
| Boxes on an outdoor enclosure's Section G | **Changed: every box the Key numbers is drawn (an ISP router added by `gear add ISP`)** | Red Bank round 2 bug 2: Key item 4 with no box |
| `closet list` switches | **Changed: the maker that prints ("owner's", "Altronix"), the `--switches` choice only when its maker prints** | Bellmawr round 11 regress.md rough spot; Red Bank's enclosure printed Altronix while the list said aruba |

### Owner's calls (fixes 74)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The WP3 and WP5 backplane sizes | Altronix's data sheet drawings print 8.25, 8.85, 10.25, 10.75 in (WP3) and 14.875, 16.75 in (WP5) with no labels on which is the backplane | 10.25 x 8.25 and 16.75 x 14.875 in: these give the WP3 one supply and one NetWay board, as Altronix's position chart and Carteret's field box show |
| The UPS in the enclosure at all | Carteret's calculator buys two LENSUPS1500a and no shelf for its NEMA power enclosure; no EDC page draws a UPS inside a WP box | Kept on the BOM, placed indoors. A site with no indoor room near the box needs the designer's call (a larger cabinet, or 48 V batteries on the POE360's charger) |
| Detect as the outdoor default | EDC's Red Bank layout covers the park at about 2.4 times its area at Detect and 37% at Observe; indoors (Bellmawr) no area check is on file | Detect outdoors, Observe indoors; `--level` picks any level |
| The Verkada CD62-E | Verkada's CD62-E page now shows the CD63-E (4K, 109° to 49°); no CD62-E lens figures are published | Plot counts EDC's CD62-E as a CD63-E for coverage |

## Settled 2026-11-25 (KAL-612 fixes 75, blind test set 5 round 2: Linde Keasbey fiber, Avon ES reader doors)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A closet tag that grows | **Changed: a plain tag grows about its middle (the spot), not from its left; a step that leaves a backbone off its drawn route says so in its reply, and Issue fails while a route between the two closets ends 5 to 30 ft from a tag** | Linde round 2 gap 4: `closet edit --room "Office by Front Entrance"` moved the tag's middle 0.84 in (12 ft), the backbone fell back to "Backbone, estimate" 249 ft and the BOM to 300 ft, with no word |
| The route's words on the plan | **Changed: a closet-to-closet route prints each backbone it carries, "BB-01 N1, 260 FT", beside its longest leg** | EDC's Linde layout (7/31/2025) tags its blue route "CP-001 3 Pair ..." |
| Closet gear on the Legend | **Changed: a set whose plans place no Blocks keys EDC's racks, fiber enclosures and fiber adapter panels under Closet Equipment, with counts** | EDC's Linde layout legend: RACK MA-EWR-10-17SD 2, NPP 3 Pair Fiber C... 2, CP 1, NODE 2. Device jobs keep Schneider's Legend of Blocks only |
| Rack Power total | **Changed: none when no row carries a current** | Linde G01 printed "SW-1, C9200-24P, Per maker" over "Total 0.00 A"; the Current table already dropped such a total (look pass 3) |
| A reader's mount | **Added: a hint naming `--wallType Mullion` for each new AD34 whose mount nothing says** | Avon round 2 gap 1: 5 ACC-AD-BP against EDC's 3; Avon design Doors 2 to 5 "New mullion mounted AD34 Reader". Backplate rule as fixes 72 |
| A door's side | **Changed: "exterior" or "outdoor" in the Hardware words, and the Door Schedule name, count with the Location** | Avon round 2 gap 4. "Entrance" (a lockset function) and "outside trim" (an exit device's lever) in Hardware words are left out on purpose; fixes 62 (entrances exterior, an inner vestibule door inside) and fixes 68 (wireless lock doors inside) stand |
| Fiber run length | **Kept: route + a 5 ft drop and a 10 ft loop each end; buy = run / 0.85 in 50 ft steps** | EDC's calculator takes the feet bought (D21) and prints the average run as ROUND(0.85 x D21 / runs) (D26, "includes up and down"): Linde 0.85 x 350 = 298, Trenton 0.85 x 350 / 2 = 149. Neither calculator adds a stated slack, rise or percent to a measured route; the 298 ft is worked back from the buy. Plot's 260 ft run buys 350 ft, the same as EDC |

### Owner's calls (fixes 75)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Fiber crew rate | Linde's Fiber Optic Calculator (7/31/2025) C9 $150; Trenton McKnight's (6/11/2026) C9 $175. No other EDC cabling calculator is in the jobs or the rebuilds | $175, the newer sheet (a company sets its own in `plot-labor-rates.json`) |
| Rack hours on a fiber job | Linde's fiber sheet has no rack row, and it prices no rack either (parts total $1,963 holds no EWR), so the racks were priced off that sheet. Trenton's Copper Calculator: 2 h a rack (A9, "rack and plywood", C159). Hillsdale's Verkada Calculator 3.7: "EDC Install Wall Rack" $600 a wall rack (Parts Calculator row 47) | Kept 2 h for each new EDC rack the fiber ends in, as its own "Rack, supply and install" line; drop it in `plot-labor-rates.json` if the rack is priced elsewhere |
| The printed run against EDC's | EDC's 298 ft is 85% of what it bought; Plot's 260 ft is the drawn route plus drops and loops | Plot prints its measured run; the buy matches EDC's |
| Door D at Avon (by a numbered school door) | Nothing in its words says exterior; EDC prices all five doors exterior, the inner vestibule door among them | Interior until a word says otherwise; fixes 62's vestibule rule stands |

## Settled 2026-11-25 (KAL-612 fixes 73, blind test set 5 job 02 round 2: South River ES wireless locks)

| Rule | Call | Why |
| --- | --- | --- |
| Power for Verkada hubs past the first | **Kept for now: ENGAGE hubs on the closet AL600ULACMCB, PIM hubs on an AL175ULX each**; the GWE hubs' terminations now name the AL600 the BOM buys (they read AL175ULX). Extending the closet supply to ACCX-HUB-PIM breaks test/kal612-fixes-59.test.ts ("runs L7 data hub to hub and E2 power to the first hub only; each next hub takes a supply of its own", "hubs in one room still share one supply (Norwood)") and kal612-fixes-70.test.ts ("counts every hub on H01 ... ": 3 "Supply at" rows), so it waits for the owner; one line turns it on (gateway-supply.ts CLOSET_FED_HUBS) and the BOM, H01, terminations and E2 runs follow | For the PIM: South River ES design p.1 and p.2, the AD400 gateways on "12V + RS-485" from the closet AL600, 4 for 4 closets; New Hanover SOW Rev B: "18/2 unshielded (12 V power) cable runs between remote PIMs and the AC12", "Home-run power may be separate". Against: New Hanover's page, "each additional PIM needs its own external 12VDC PSU" |
| Labor for hub supplies (Nightly) | **Added: 1.75 h (ac.gateway.supply) for each AL175ULX by a hub and for a closet hub supply in a closet with no controller**; a closet AL600 rides on the closet row | East Rockaway V2 and South River ES price their AL600s inside C25 (closets x 1.75 h) |
| PIM reach in `gateway place` | **Changed: planned at 150 ft** (GatewayProduct.planFt); the coverage circle and `device range` keep Schlage's 200 ft. A lock past 150 ft of the group's hub spot waits for another hub. The closet PIM keeps the maker's 200 ft: New Hanover's Murrayville hangs PIM-2 in the IDF beside the AC12 for locks out past 150 ft. The central move (fixes 63) already fires past 150 ft, so both read one number | South River ES design p.1, p.2: "150' Range to AD400 Locks"; New Hanover moved Bradley Creek's hub off a door 187 ft from its far lock "for better RF"; Schlage 104447: 200 ft typical; Verkada's AD Series setup page gives no distance |
| AA batteries | **Changed: AD-400 locks buy them too**, with LE: Duracell PC1500BKD, 4 AA a lock, boxes of 24; kept locks none | South River ES: 13 boxes for 65 LE and 5 AD-400; East Rockaway: 8 for 46 LE; AD-400 user guide 104387 p.12: 4 AA |
| Pro-Lock clamps | **Kept: 2 a site with a jig**; the guide said "2 clamps a site" for any new Schlage lock | South River ES (2 with 2 jigs), Somers Point (4 with jigs, two schools), East Rockaway (no jigs, no clamps) |
| A door `panel assign` does not name | **Changed: it stays**: Plot writes its Panel field when landing the named ones would move it, and the reply lists it under `kept` (or `doorsMoved` if it still moves). `device add` of an ACP now pins until no door moves | Round 2: adding two AC12s moved GW-2-01..04, and assigning GW-2-09/10 moved GW-2-01/02 unnamed |
| A hub's run to the controller in its own closet | **Changed: "Estimate: in the closet with the controller"** | Round 2: GW-1-01 beside ACP-1-01 in IDF 1 read "to the controller at the door" |
| A guessed switch PoE budget an RFI asks about | **Changed: a note that passes job check**, "The Pending RFI Log asks for its real budget." when a typed RFI names PoE and the switch or its closet | Round 2: the RFI naming PoE and MDF left SW-MDF failing |

### Owner's calls (fixes 73)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| One closet AL600 or one 12 V supply a PIM | New Hanover's page: "each additional PIM needs its own external 12VDC PSU" (3 at Murrayville), its calculators price none (one AL600ULACM a school, also at 1-hub Bradley Creek); South River ES buys one AL600ULACMCB a closet for GWE and PIM hubs alike | Recommended: one AL600ULACMCB a closet (8 fused outputs, one a hub, so no power is shared hub to hub). Not shipped: two existing tests hold the AL175ULX a PIM |
| AA boxes | 4 AA a lock gives 12 boxes for South River's 70 locks; EDC bought 13. East Rockaway's 8 for 46 matches 4 a lock exactly | 4 a lock, rounded up to whole boxes |
| A far hub's run to a controller in the closet | It still reads "Estimate: to the controller at the door": test/kal612-fixes-68.test.ts holds that wording for New Hanover's South ES hub (AC12 in the IDF, hub in the corridor). A hub on the closet hub supply reads "Estimate: home run to the hub supply in the closet" on its E2 | Left for the owner: change the wording and that test together |
| Murrayville's hubs at 150 ft | Planning at 150 ft splits CR-1-07 off Murrayville's corridor group, so `gateway place` gives 5 hubs on B02 where New Hanover drew 4 (that lock sat past 150 ft of the old shared spot). South River's design notes plan "150' Range to AD400 Locks" | 150 ft, the one EDC page that names a planning number; a job that wants the 4 moves CR-1-07 with `device set --hub` |

## Settled 2026-11-25 (KAL-612 fixes 76, blind test set 5 job 02 round 3 and set 4 job 01 round 4: wireless locks)

| Rule | Call | Why |
| --- | --- | --- |
| A lock the 150 ft plan leaves alone | **Changed: it joins a hub that reaches it inside the maker's 200 ft and has room, the closet's hub first, else the nearest; the reply notes the join and says to test the radio on site.** Groups still form at 150 ft. Only for a hub planned short of its reach (the PIM). A lock or hub out in a separate building keeps its own side | New Hanover SOW Rev B door schedule: Murrayville PIM-2 in the IDF beside the AC12 takes the west 500 wing door (196 ft) and the north wing door (182 ft); PIM-3 by Rm 308 takes the east 300 wing door with the modulars; "relocate PIM only if RF fails after best-effort placement". South River ES design p.1, p.2: "150' Range to AD400 Locks", and its tester's `--locks 4` plan has no lone lock, so it does not change. Fresh dry run: Murrayville 4 hubs, 1 controller (was 5 and 2), as EDC drew |
| A first hub out in the corridor, controller in the closet | **Changed: "Estimate: along the drawn route to the closet"**, measured along the route, when the plan's route takes the hub and the controller; "Estimate: no route drawn to the closet" when a route on the plan misses it | Round 3: PIM-01-05, PIM-02-02 and PIM-02-05 read "to the controller at the door" beside hubs chained "along the drawn route" |
| Hub supplies on a shared panel page | **Changed: H01's Power Budget adds each other panel's hub supplies** (the panels' own boards print once, as the page's Panel Type) | Round 3: H01 "Typical for ACP-1-01, ACP-1-02, ACP-2-01 to ACP-2-03" listed 3 of the 11 AL175ULX the BOM buys |
| Panels in one closet | **Changed: a panel no route takes measures along the route that takes another panel of its closet on its Sheet** | Round 3: ACP-2-01 and ACP-2-02 read J-hooks, ACP-2-03 0.4 in further off read "no route drawn"; all three hang in the MDF |
| L7 part | **Changed: Belden 88760** (18 AWG 1 pair, foil shield and drain, CMP plenum, Belden data sheet) | EDC names no maker ("18/2 Sheilded", New Hanover calculators; "ShPL 18/4", South River ES); Plot's E2 is already Belden 6300FE plenum |
| A one-board Verkada panel on the BOM | **Changed: its Blocks row is dropped; the Head End Board row is the one line, and the Total says "Head End buys the N AC12 controllers."** A panel of two or more boards, in an enclosure, or kept, moved or owner's keeps its Blocks row; Mercury and i-PRO keep theirs (test/kal612-fixes-42 and rebuild-gaps-162 pin them) | Round 3: AC12 x5 under Blocks and under Head End; EDC's calculators list each AC12 once (South River ES Hardware+ BOM, New Hanover Bill of Materials). Lopatcong's AC12 (set 1) also prints once now |

### Owner's calls (fixes 76)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Labor for an AL175ULX by a PIM hub (Nightly) | Neither New Hanover calculator has a row for its 12 V hub supplies (Murrayville buys 3, prices head end as system 3 h + 1 closet 1.75 h + 1 AC12 + 4 PIMs 10 h + doors). South River ES has no hub supplies at all: its 4 AL600ULACMCB are its 4 closets, priced in C25 (closets x 1.75 h), which Plot already counts. So no EDC job prices a supply by a hub. Removing the 1.75 h breaks test/kal612-fixes-73.test.ts ("PIM hubs past the first keep an AL175ULX each, and each takes 1.75 h": 2; "a lone hub past the first keeps its AL175ULX by it, and it takes 1.75 h": [[1, 1.75]]) | Kept for now (1.75 h each). Recommended: no hours for a hub supply; the closet row and the hub's own 2.5 h cover it (New Hanover would then come out 0.6% under EDC) |
| A first hub with no route on its plan at all | test/kal612-fixes-68.test.ts pins "Estimate: to the controller at the door" for New Hanover's South ES hub (AC12 in the IDF, hub in the corridor, nothing drawn). The same hub on a plan with a route elsewhere reads "no route drawn to the closet" | Kept for that one case; recommended "Estimate: no route drawn to the closet" there too |

### Fixes 77 (blind test 5 round 3: Red Bank Marine Park cameras, Avon ES reader doors)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A camera on a pole: its height | **Changed: a camera within 5 ft of a camera pole Device takes the pole's typed Mount Height, else 20 ft; a pole Typical that names no height of its own (R17, S1, R21, R25, N6, R3: Columbia O2's swaps, which carried the 8 ft wall height) is 20 ft too.** A Typical whose height is its rule (the LPR's 9 ft, Q3 and Q10) and a pole preset with its own height (N12's 14 ft) keep theirs; a typed Mount Height on the camera wins. The Camera Schedule, cones, `camera coverage` and the cable's pole climb read it | Red Bank's bid book (bid item 94, Division 16): NEMA box and GFI outlet 20 ft up each 25 ft pole, Plot's pole Block (SP-SM25XH); Plot's pole detail draws a 20 ft pole top; `camera coverage`'s library multisensor at 20 ft. Red Bank round 3: six CH63-E printed 8 ft, so each run came out 12 ft short ("plus 23 ft at the pole", now 34) |
| The cable up a pole | Unchanged rule (pole height, 2 ft down and up at the trench, 10 ft loop), now on 20 ft, and also on a camera hung on a camera pole Device whose Typical draws no pole | Hillsdale gap 6 (rows above); EDC's Hillsdale drawing (P1 to P3 elevation) |
| Box sizes in `gear list` | **Changed: a box drawn inside an outdoor enclosure (WP3, WP5, NetWay5BTQ, POE360) prints its maker's size, not 0 x 0 x 0** | DS_WP5, DS_NetWay5BTQ, DS_POE360 (enclosure-fit.ts) |
| A spot for each gap in `camera coverage` | **Added: `gapSpots`**: the gaps grouped half a dome's reach wide; each dome on the nearest traced Wall in reach, else a named room or area's edge (a building, a lot), else a new pole in the gap | EDC's Red Bank layout (RB MARINE PARK Layout 7/30/2025, p.1): 9 domes on the bathroom building and round the lots, 4 multisensors on poles in the open |
| Overlap at Detect | **Added: `overlap`**: what the views add up to over the area, the share two cameras see, and the cameras it takes (the biggest kind, or the dome) to reach 2.4 times the area | Red Bank's layout adds up to about 2.4 times the park and lots at Detect (4 x 97,000 + 9 x 30,600 over 274,000 sq ft) |
| The enclosure's UPS | **Added: `job check` `enclosureUps` hint**: the UPS stands indoors, which building is not said; it names the nearest closet or named room or area on the plan and the `gear set ... --description` step | Red Bank round 3 gap 3: EDC's answer puts the gear in an IDF in the park's bathroom building (NODE-002) |
| Several readers with no mount | **Changed: one `device set "<job>" CR-1-02 CR-1-03 ... --wallType Mullion` line sets them all**, with the job's own name | Avon ES round 3: four readers, a command for the first only |

### Owner's calls (fixes 77)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| How high a pole camera hangs | Red Bank's bid: 20 ft on a 25 ft pole. EDC's Hillsdale drawing: light-pole cameras at 10 ft (elevation P1 to P3). The N12 preset: a lot pole dome at 14 ft (UI audit 20) | 20 ft on Plot's 25 ft pole and on a pole Typical with no height of its own; type the pole's or the camera's Mount Height for a shorter pole |
| How much overlap an open site wants | One EDC park layout (Red Bank) at about 2.4 times; no other EDC park measured yet | 2.4 times the area, at Detect only, as a hint |
| The single-reader `readerMount` line still prints `<job>` | test/kal612-fixes-75.test.ts pins "plot device set <job> CR-1-01 --wallType Mullion" for a job with one reader. Set 1 Lopatcong (six readers) now gets the named line | Left as the test pins it for one reader; the several-reader line names the job. A yes from the owner changes that test |

### Fixes 78 (blind test 5 round 4: Red Bank Marine Park cameras)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Where a gap's dome on a new pole stands | **Changed: at the gap's edge, aimed across it** (`aimDeg`, as `device aim --deg` takes it): spots round the gap's middle out to most of the dome's reach, inside the area, each aimed at the middle; the one that sees most of what is left wins. What a spot sees comes off the gaps before the next spot is named, so one dome never asks for a second beside it | EDC's Red Bank layout (RB MARINE PARK Layout 7/30/2025, p.1): the overlook plaza dome (mark 14) stands at the event lawn's edge and faces across it. Round 4 replay: taking the new spot brings the park to 100% at Detect, with no new spot |
| Spots for the cameras the overlap asks for | **Added: `overlap.more[].spots`**, named as gap spots are, over the ground one camera alone sees now, and never within a quarter of the camera's reach of a camera already there | The same layout's 2.4 times overlap (fixes 77): the extra views it asks for belong where one view alone covers the ground now. Round 4: the hint gave a count and no spot, so the designer stopped at 7 cameras |
| Buildings and lots in the plan's own words | **Added: a run of the plan's words naming a building ("MASONRY BUILDING", "BATH HOUSE") or a parking lot ("HMA PARKING LOT") is a place a gap or overlap dome can hang on**, its words' box standing in for its outline; signs, notes and tax lots ("BLOCK 9 LOT 5") are not. `job check`'s `enclosureUps` hint reads the buildings too | Red Bank bid plan p.8: "MASONRY BUILDING" beside the electrical cabinet, "HMA PARKING LOT" in both lots; EDC's layout hangs 4 domes and its IDF on that building and rings the lots with domes |
| Which camera hangs on a camera pole Device | **Changed: the nearest pole within 5 ft or within two symbol widths (0.75 in at the default 0.375 in symbol), when the camera is that pole's nearest camera.** `block find`'s advice now says "about one symbol off the camera's spot", inside that tie | Round 4 bug 2: the old advice, "a little off", gave 0.5 in, 18 ft at 1 in. = 36.7 ft, past the 5 ft tie, and the dome printed 14 ft. The pole stands under the camera; the gap on the plan only keeps two symbols apart |
| The UPS hint's `gear set` line | **Changed: the description it gives never passes the 60 characters `gear set` takes** ("1500 VA UPS in <place>" when the full words run long) | Round 4 gap 3 |
| What G02's UPS box says | **Changed: once the UPS's key words name a place, the box says "In <place>, feeds the box"**, not "Indoors, feeds the box" | Round 4 gap 3: key row 5 and the box disagreed |

### Owner's calls (fixes 78)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| How far beside its camera a pole symbol may stand | No EDC drawing shows a pole symbol apart from its camera's: Red Bank's layout draws the camera on the pole. Plot draws both, so they must stand apart | Two symbol widths; past that the camera stays on its own Typical's height |

### Fixes 79 (blind test 5 round 4: South River ES locks; set 4 New Hanover; set 1 Lopatcong rough spots)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A hub just off the drawn route: its place on the bus | **Changed: a gateway on the panel's Sheet but off the route hangs on the route at its nearest point and takes its place there, nearest the panel first** (was: after every routed gateway). South River's GW-2-01 now chains second, after GW-2-02 at its corner: 490 ft of bus, was 565 | Verkada AD Series setup ("daisy chained ... in a linear bus topology"); EDC East Rockaway p.1 note 2 ("one linear bus per closet"); South River round 4 gap list |
| The gatewayCloset hint | **Changed: on a plan with a route drawn, it first names the hubs on the far chain that no route reaches and gives `pathway add`, then the nearer closet.** A plan with no route keeps the closet line alone (test/kal612-fixes-56 pins it) | South River round 4: the hint asked only for a closet |
| Classroom doors and LE mortise | **Added: `lockFamily` hint (`device add`, `job check`), never a change**: a new AD-400 cylindrical lock (C1) on a school's classroom door, or with mortise, LE or ENGAGE in its words or the title block, gets the `--typical library:C3` line and `gateway place` (M17 on Verkada, M10 otherwise) | South River ES (EDC design p.1 to 3: 65 LEBMB on 24 ACCX-HUB-GWE, AD-400-993R only on 5 exit doors); Somers Point (hub job 148: 124 LEBMB on 53 GWE); Avon ES (hub job 05: 23 LEBMS + 1 LEBMD on 6 GWE, AD-400 exit trim on 2 exit doors); Jackson Street Pre-K Option B (hub job 171: 21 LEBMS classroom and office locks on 8 GWE) |
| H01 Power Budget on a shared panel page | **Changed: each panel's boards print a row, named by its tag** ("ACP-1-02 AC12 (Position A)"); a page for one panel keeps the plain name | South River round 4: one AC12 row for five AC12s |
| BOM Total's Blocks count | **Changed: a panel Head End buys leaves the count**, so it adds up the Blocks rows (Lopatcong 7, was 8) | Set 1 Lopatcong round 13 regress.md |
| Hub supply labor words | **Changed words only: "Wireless lock hub power supply, no battery, mount and wire"** when every supply on the line is an AL175ULX by a hub (no battery bought); still 1.75 h | South River round 4 gap 6: 11 AL175ULX, no battery on the BOM |
| `gateway place` reply | Placed hubs in tag number order; a site with no gateway left out of `panels` | South River round 4 (GW-2-10 before GW-2-09); New Hanover round 5 ("0 gateways need at least 1 controller") |

### Owner's calls (fixes 79)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| LE mortise on ENGAGE hubs, or AD-400 on PIMs, for school classroom doors | LE mortise on GWE: South River ES, Somers Point's two schools, Avon ES, Jackson Street Pre-K (rows above). AD-400 on PIM400: Hillsdale George G. White MS (hub job 12: 71 doors on 19 PIM400s); New Hanover's two schools kept their AD-400s (set 4 job 01) | A hint only, on new C1 locks at classroom doors or with mortise words; Plot never changes the Typical. An office does not ask (South River and Jackson Street put offices on LE too: the owner may widen it) |
| Murrayville's 300 wing east door (fresh plan: a hub of its own) | EDC's PIM-3 by Rm 308 takes the east door with the modulars (SOW Rev B). Plot's modular hub hangs out by MC2, on the modulars' side (a lock in a separate building keeps a hub on its side, outdoor-gap.ts), so the 200 ft join of fixes 76 never takes a main-building lock onto it; the door is about 105 ft from it. Letting the join cross the building line would weaken that rule, and EDC itself added PIM-4 "for radio reach" to the modulars, so its 4 hubs match Plot's 4 | Unchanged: the east door keeps its own hub. South River has no separate buildings, so neither choice moves it |

### Fixes 80 (blind test 5 round 5: South River ES locks)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Where `gateway place` hangs a hub | **Changed: the nudge off the spot (0.3 in up) is kept only when every lock stays inside the distance the group was planned on; else down, to a side, half as far, or the spot itself.** A note names any lock still past the maker's reach | Round 5 gap 6: the nudge up put GW-1-09 33 ft from CR-1-23, past the ENGAGE GWE's 30 ft (Schlage data sheet 110842), and the next `job check` failed |
| The hub a dry run plans before any controller | **Changed: a job Typical with a Verkada hub (ACCX-HUB-) or a Device typed AC12/AC42/AC43/AC62 makes the plan Verkada's**, the same test the `lockFamily` hint makes, so both name M17 | Round 5 gap 6: the dry run named Schlage GWE M10 while the hint named M17 |
| A full GWE's note | **Changed: "Run again with --locks 4 to leave room for one more door on each hub"** on a hub of 8 locks or fewer; the PIM's note keeps its words (test/kal612-fixes-50 pins them) | GWE takes 5 (data sheet 110842). EDC's ENGAGE hubs carry 2 to 4 locks: South River ES 65 on 24, Somers Point (hub job 148) 124 on 53, Avon (hub job 05) 24 on 6 |
| Closet hub supply count | **Changed: one AL600ULACMCB per 8 hubs or per 6 A**, one PTC output a hub | Altronix ACMCB Series installation guide: 6 A at 12 VDC to the ACM8CB, eight outputs rated 2 A. East Rockaway (blind test set 3 job 02): "provide each GWE an individual 12VDC feed" |
| A lone ENGAGE hub past the first | **Changed: it takes its panel closet's AL600 when that closet already has one with room (or two lone ones share one)**, else keeps its AL175ULX | South River ES calculator and design p.1, p.2 closet boxes: one AL600 and battery a closet, no AL175ULX; round 5 gap 5 |
| H01's closet hub supply rows | **Changed: one row a closet for all the panels in it, split "(1 of 2)" as the BOM buys them** | Round 5 gap 5: H01 printed 5 AL600 rows, one a panel; the BOM bought 2 |
| The closet hub supply's battery | **Changed: Altronix BT126, 12 V 7 Ah** | Altronix ACMCB guide: "Connect one (1) 12VDC battery ... for 12VDC operation", sealed lead acid or gel; altronix.com/products/BT126: "supplies 12VDC/7AH" |

### Owner's calls (fixes 80)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The closet hub battery: 6 Ah or 7 Ah | EDC's calculators buy a generic "12V 6AH battery" with no maker (South River ES, East Rockaway). Altronix, the supply's maker, sells the BT126 at 12 V 7 Ah for its supplies | Altronix BT126. The AL175ULX gateway supply keeps its 12 V 6 Ah (test/kal612-fixes-56 pins it) |
| Two hubs on one AL600 output | Altronix rates each output 2 A, so two 330 mA hubs fit one electrically. EDC's East Rockaway scope asks an individual feed for each GWE | One hub an output, so a ninth hub in a closet buys a second AL600 |
| L6's maker and part (round 5 gap 8) | EDC buys "ShPL 18/4" (shielded plenum 18/4, South River ES calculator); Schlage's GWE guide names Belden 9842. Isaiah's 2026-10-02 ruling gave L6 no part number, and test/cable-codes.test.ts pins its blank maker and part | Unchanged: L6 stays with no maker or part until the owner rules |

### Fixes 81 (blind test 5 round 5: Red Bank Marine Park cameras)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Which overlap choice comes first | **Changed: `overlap.more` lists the choices fewest new poles first (each gives `newPoles`; a camera with no spot named counts as one), the biggest kind first on a tie, and the hint says how many new poles each takes and why** | Red Bank round 5 gap 1. A new pole costs a pole and anchor base (bom-poles.ts), a 6 ft concrete footing, a trench, two conduits, a NEMA box, a GFI and a hand-hole (Red Bank bid item 94; EDC's Hillsdale design draws a GC hand-hole at each pole). EDC's Red Bank layout (RB MARINE PARK Layout 7/30/2025, p.1) hangs 9 domes on the bathroom building and round the lots and only 4 multisensors on poles; its Carteret Chrome Park design (INT p.1 to p.3) hangs every camera on the park's own light poles |
| A spot with no new pole over one on a new pole | **Changed: while overlap spots are found, a spot on a Wall, a named area, or a building or lot the plan names wins over the new pole when it sees at least three quarters of what that pole would see** (camera-gaps.ts NO_POLE_SHARE). Gap spots keep their rule (a mount within reach always wins) | Same evidence. Red Bank's first CH63-E spot (before the gap dome) moves to the masonry building (37,600 sq ft against the pole's 46,100); after the gap dome the lot's light pole sees only 57% of the new pole, so the pole stays first, now on "1 new pole" against the domes' "2 new poles" |
| The coverage area off the plan | **Added: `camera coverage` with no `--area` on an outdoor Sheet offers `areaFromPlan`, the smallest closed ring on a property line, parcel, boundary or limit layer (a fence layer after) that holds every camera; `--area plan` measures it; with none, `areaToTrace` says what to trace** | Red Bank round 5 gap 2. Civil sets name these layers (National CAD Standard C-PROP, V-PROP-LINE; the Red Bank plan's "parcels" and "EX-FENC-L"). Red Bank's park spans several tax lots, so no one lot line holds all its cameras and Plot offers the trace line, naming the plan's parcels and fence layers |
| Gear sizes Plot has no catalog size for | **Changed: the Ditek DTK-MRJPOE lists 3 x 1.7 x 1.2 in (its spec sheet: 3.0 L x 1.7 W x 1.2 H in, 4 oz); LENSUPS1500a takes the catalog's LENSUPS1500 size; a part with no size lists none, not 0 x 0 x 0** | Red Bank round 5 bug 2 |
| Plan words in the app's own sentence | **Changed: the UPS hint names a building in the plan's own words in sentence case, "the masonry building", so G02 and the BOM print it so**; an abbreviation (HMA, a word of three letters or fewer that is not a plain word) stays in capitals. Words quoted as "the plan's words" stay as the plan writes them | Red Bank round 5 bug 1; docs/ui/writing-rules.md |

### Owner's calls (fixes 81)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| How much less a no-pole spot may see and still come first | No EDC drawing compares two spots for one camera. EDC's Red Bank layout takes domes on the building over more pole multisensors, a trade across camera kinds | Three quarters of the new pole's view (NO_POLE_SHARE 0.75) |
| A lot spot: light pole or new pole | The plan's "HMA PARKING LOT" says nothing of light poles; Red Bank's lighting sheet and Carteret's design hang cameras on lot light poles | Counts as no new pole; the words still say "on a light pole there or a new pole" |

### Fixes 82 (blind test 5 round 6: South River ES locks)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Where the closet hub supply shows | **Added: the AL600ULACMCB with its BT126 hangs on its closet's wall beside the AC12s**: wall layout (Equipment to fit, Current (120 VAC) at 3.5 A, Key, Terminations with the hubs on its outputs), G01's Enclosure Schedule ("Hub Power Enclosure") and Power Supply Board Schedule (one row a supply, SW1 ON for 12 VDC, no fire alarm tie-in), and `gear list`. The BOM still buys it once, from the hubs | Round 6 gap 9: G01 and `gear list` listed only the AC12s while the BOM bought and H01 placed the supply. EDC's South River ES design p.1 and p.2 draw the AL600 in each closet box ("AL600PSU (1) Estimated 2.5/6A Total Draw"). Altronix ACM Series guide p. 2: 115 VAC, 3.5 A in; enclosure 15.5 x 12.23 x 4.5 in |
| The AL175ULX hub supply row's Blocks | **Changed: only the hubs it feeds** ("1 Block" for the one H01 calls "1 hub"); it also named the panel's first hub, which runs on the panel | Round 6 gap 7. New Hanover (blind test set 4 job 01) now reads 3 Blocks for its 3 supplies, the 3 PIMs past the first: EDC's page buys "each additional PIM" its own 12 VDC supply |

### Owner's calls (fixes 82)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The ninth closet hub: a second AL600 or an AL175ULX (round 6 gap 7) | Today the answer turns on the panel split alone: test/kal612-fixes-80.test.ts holds both "past 8 hubs a closet buys a second AL600" (3 + 3 + 3 hubs past the first: 2 AL600) and "a lone hub past the first stays on its AL175ULX when the closet's AL600 is full" (3 + 3 + 2 + 1, the same 9 hubs: 1 AL600 and 1 AL175ULX). EDC never buys an AL175ULX for an ENGAGE hub: South River ES buys one AL600ULACMCB a closet and sizes it by amps ("Estimated 2.5/6A Total Draw", design p.3 closet notes; 4 for 4 closets, the lower closet's on about 10 hubs), East Rockaway asks "an individual 12VDC feed" for each GWE from local AL600s. Altronix's ACM8CB has 8 outputs | **Recommended, not shipped:** count every closet-fed hub in the closet, lone ones too; one AL600ULACMCB per 8 hubs or per 6 A; no AL175ULX in a closet that has a hub supply. A closet with no other hub supply keeps a lone hub's AL175ULX (bughunt-8, hub job 115 gap 4). It changes one expectation: kal612-fixes-80's lone-hub test would read 2 AL600ULACMCB and no AL175ULX. That test is on the live branch, so it waits for the owner |

### Fixes 83 (blind test 5 round 6: Red Bank Marine Park cameras)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Light poles the plan marks | **Added: a run of the plan's words that is "LP", "LP BASE", "LIGHT POLE" or the like (existing or new) is a light pole a dome can hang on, with no new pole**; a bollard light, a spotlight, a flag pole or a word with a number in it (a low point's grade) is not. Light poles take domes only: `camera coverage` gives them to gap domes and dome choices, never to a multisensor | Red Bank round 6 gap 1. The bid plan (p.8) marks each park light "LP" (about 30 of them, on the lawns and round both lots). EDC's Carteret Chrome Park design (INT p.1 to p.3) hangs its cameras on the park's own light poles; EDC's Red Bank layout (RB MARINE PARK Layout 7/30/2025, p.1) hangs domes round the lots and keeps its 4 multisensors on 25 ft poles of their own |
| A set of domes with no new pole | **Added: when the dome overlap choice takes new poles, a second dome choice with `newPoles` 0 is offered (Walls, named areas, buildings, lots and light poles only) when it names every dome and they see at least three quarters (NO_POLE_SHARE) of what the domes with new poles see** | Same evidence. On Red Bank the light poles make the dome choice itself need no new pole: after the gap dome (now on the "LP" at 22.65,6.58) it reads "1 more Verkada CH63-E with no new pole, or 3 more Verkada CD63-Es with no new pole", where round 6 read "1 new pole, or 2 new poles" |
| Spots past the count | **Added: each overlap choice gives `nextSpots`, up to two more spots that need no new pole, and the hint says why they come after** (the overlap takes only so many, named by the biggest patch one camera alone sees first) | Red Bank round 6 bug 2: the lot's spot dropped off the 3-dome list after the gap dome with no word why. It is now on the list again (the gap dome's light pole freed it) |
| Lots that touch, joined | **Added: when no one closed line holds every camera, the lots on one property line or parcel layer are read as a planar map (lines cut where they meet or cross, lines that lead nowhere dropped); each camera takes the smallest lot round it, and the lots that hold cameras join where they share an edge. One closed outline is `areaFromPlan` (with `lots`) before any fence; lots that stand apart or meet at a corner only give `areaToTrace`, which says on how many lots the cameras stand.** `planBoundary` keeps the one-closed-line rule (test/kal612-fixes-81 pins it) and `planEdge` adds the join | Red Bank round 6 gap 2 and bug 3: the park is 3 tax lots side by side on the plan's "parcels" layer; joined they make one outline of about 215,000 sq ft round all 8 cameras. EDC's layout covers the park and both lots as one site |

### Owner's calls (fixes 83)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| "LP" on a plan | A lighting plan marks light poles "LP" (Red Bank p.8); a grading plan writes "LP" for a low point, but with its grade beside it | Whole words only, no number: "LP 12.35" is not a pole |
| A multisensor on a light pole | Carteret hangs CH63-E multisensors on park light poles; Red Bank's EDC layout keeps its multisensors on 25 ft poles, and a park light is lower than the 20 ft Plot measures a pole camera at | Domes only |
| "feeds the Enclosure" in the UPS hint (round 6 bug 1) | writing-rules.md asks for normal case in the app's own sentence; test/kal612-fixes-77, 78 and 81 pin the capital E word for word | Not changed in fixes 83: the pinned tests need the owner's word first |

### Fixes 84 (blind test 5 round 7: Red Bank Marine Park cameras)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| The job's own lots join the site edge | **Added: a touching lot with no camera joins the joined lots when the plan lists it as the job's own**: a run of words naming one block and two lots or more that stands on no lot (the title block), and a label in that lot naming one of them; the other touching lots with no camera are listed as `left`, and every joined-lots hint says the outline follows lot lines and may leave out streets, sidewalks, curb parking and those lots | Red Bank bid plan RB202 sheet 8: title block "BLOCK 9, LOTS, 5, 5.01, 5.02 & 5.04"; the great lawn's lot reads "BLOCK 9 LOT 5.02 RIPARIAN GRANT" and holds no camera. Round 7 bug 1: the edge of 3 lots (about 215,044 sq ft) left out the lawn, and six pole cameras read 2.5 times "overlap enough". Now 4 lots, about 246,000 sq ft, 2.2 times, and 1 more CH63-E or 2 more CD63-Es offered (the hand outline: 274,142 sq ft, 2.0 times) |
| A multisensor on a building's outside | **Added: a CH63-E dropped on a building the plan's words name, or given an outside wall Location, takes R14 (CH53-E: R9, R13 on a corner), Outdoor, Wall; homed to an outdoor enclosure it runs the outdoor CAT 6 (A7)** as the pole Typical R17 does | Round 7 bug 2: at Plot's own "MASONRY BUILDING" spot the CH63-E took R1 (pendant), Indoor, 7.3 ft, A1. R14 is EDC's corner mount (YMCA Camp Mason, Varisco), R9 the wall arm (First NJ Realty hub job 122) |
| Indoor CAT 6 out of an outdoor enclosure | **Added to the siteCable hint**, whatever the boxes, with the step to the site cable | Round 7 bug 3: C-1-08's 24 ft of A1 from the camera enclosure was left out; Red Bank bid item 94 runs every pole's data in a buried 2 in. conduit from the cabinet |
| The corner detail's power note | **Changed on the printed page only: names the enclosure's 802.3bt switch when every camera on it homes to an outdoor or pole enclosure; both words when some do** | Round 7 bug 4: O02 said the closet's ACC-POE-60WHS-NA feeds C-1-08, but the NetWay5BTQ's 802.3bt port did and the BOM bought no injector (poe-injectors.ts: an enclosure hangs none) |
| gear list count words | **Changed: "C-1-08 lands on it", "1 drop"** | Round 7 bug 5: "1 Devices land on it". Bellmawr (set 1 job 02) `gear list` now reads "Lands 1 drop" on 7 patch panels, the only change there |

### Owner's calls (fixes 84)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A CH63-E on a flat outside wall | The library draws the CH63-E outdoors only on a corner (R14); the large arm alone on a wall exists for the CH53-E (R9) | R14 until the library has a CH63-E wall arm |
| An outdoor wall camera's height | R14's drawing reads 8 ft; the tester typed 12 ft on Red Bank; no EDC page names a wall height for a park building | Changed in fixes 86: 10 ft (see below) |
| Lots a plan does not list | A neighbor's lot (the boat club's 2.02) touches the park; joining every touching lot would cover it | Only listed lots join; the rest are named under `left` to check |

### Fixes 85 (blind test 5 round 7: South River ES wireless locks)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Hubs split over controllers | **Changed: too many hubs on one Verkada board's bus get a split by where they hang (`panel list`), not a tag-order tail.** The hubs go in bus order along the drawn route, else along a tree through their spots, and the cuts take the least cable with every chain inside 500 ft, else make the longest chain as short as it can be (hub-groups.ts). PIMs at doors (C2) keep the old words | South River ES design p.1: MDF B206 "AC12 (1) GWE-13 -> 12 -> 11 -> 10", "AC12 (3) GWE-14 -> 1 -> 2"; IDF near 212 "AC12 (5) GWE-15 -> 7 -> 8 -> 9"; p.2 IDF near 106 "AC12 (9) GWE-16 -> 24 -> 23 -> 22". East Rockaway HS-MS p.1 note 2, "one linear bus per closet" |
| Regroup before a new closet | **Added: `gatewayCloset` offers the regroup of a far chain's closet first, with the `panel assign` commands, when it keeps every chain under 500 ft on that closet's own one-board controllers** (the least cable that does) | Round 7: the hint named GW-2-12 at 550 ft and asked for a closet; moving GW-2-12 to ACP-2-04 cleared it. EDC adds closets only where a bus would run long (East Rockaway scope, "originate in the assigned network closet") |
| H01 names each board's hub | **Added on an H01 that stands for several panels: "1 hub (GW-1-02)"** on the board's Power Budget row | EDC's closet boxes name each AC12's hubs (design p.1 and p.2). A page for one panel keeps "1 hub": test/rebuild-gaps-171 pins it |
| Each hub on a bus measures the same way | **Changed: when the drawn route takes a bus (two or more of its hubs on it), every leg of it measures along the route, an end just off it hung on at its nearest point**, as `busRouteOrder` already chained it | Round 7: GW-2-12 read "no route drawn to the closet" (ACP-2-04 hung 0.9 in off the route's end) while GW-2-13, chained behind it, read "along the drawn route". A route that takes none of a bus's hubs still reads "no route drawn" (test/kal612-fixes-76) |
| One north arrow | **Added: `sheet north --on-plan`**: the plan shows its own arrow, so Plot's stays off and `job check` does not ask for one; `sheet north --deg` on a plan hints at it | South River ES design p.1 and p.2 print the plan picture's own arrow and no second; round 7 B01 and B02 printed both (Plot draws its arrow on every plan by default, and a raster plan's arrow cannot be read) |

### Owner's calls (fixes 85)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The closet hub supply's part on G01 (round 7 item 3) | G01's Power Supply Board Schedule names the board, AL600ULXB, as Schneider's board schedules do for an AL600ULACM (Columbia SEC-J07: "LPS1-C-01 AL600ULXB", with the ACM8CB on its own row); the BOM, Enclosure Schedule, G02 and H01 name the kit, AL600ULACMCB, and the hub supply has no distribution board row. test/kal612-fixes-82 pins "Altronix AL600ULXB" on that row word for word | Not changed in fixes 85: printing AL600ULACMCB there changes a pinned test, so it waits for the owner's word. Recommended: the kit name on the hub supply row, which has no distribution board row to pair with |

### Fixes 88 (blind test 6 round 1: Galaxy and 550 Madison panels)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Lenel OnGuard boards | **Added: LNL-X3300, LNL-X4420, LNL-X2220, LNL-1320, LNL-1300, LNL-1100, LNL-1200** (Mercury's boards under LenelS2 part numbers). `--model LNL-X4420`, `LNL-X3300` or `Lenel`; a blank Model on a job whose Systems line or notes name Lenel or OnGuard. An X3300 panel takes LNL-1320s and an LNL-1300 for an odd last door | Galaxy SE-006 SEC-H01 to H04 (job 02 p.11 to 14): X3300 on the E8M3 door, eight LNL-1320-S3 on the main plate, an LNL-1300-S3 alone in P01. Package 2 p.17, p.18 (job 03): R1823 and R1411 on an LNL-1300. LenelS2 data sheets for the X4420 (07/2024), 1300 (07/2024), 1200 (Series 3); closet-gear-sources.md section 8 for the X3300 and 1320 |
| AMAG boards | **Added: M2150-2DBC, AC24/4, OC4/8, DBU** to `panel board --add`; the `panel set` usage names AMAG | 550 Madison wallfield sheets p.22 to 25 (2DBC with AC8/4 or AC24/4, DBU with AC24/4, OC4/8), panel typicals p.47 to 49; AMAG M2150 US datasheet Feb 2026 p.3, p.5 |
| Boards in one enclosure | **Changed: eight reader boards (16 doors) an enclosure; a controller with no reader port and plug-in modules do not count.** Past that, doors fill another ACP in the same closet, and `job check` says to add one | Galaxy SEC-H01, H02 and Package 2 Types A, C, G: eight LNL-1320 a box; LifeSafety E8M2 sheet p.1-2: eight Mercury slots. Plot filled a Trove2M2 with nine (job 02 gap 6, job 03 gap 3) |
| A new ACP in a closet that has a controller | **Changed: it joins that closet's controller** (was: the main closet's, over RS-485 between closets) | Galaxy SEC-C01 (job 02 p.8): C1E.TR's P06, P07 and P08 run in C1E.TR; job 02 gap 4 |
| The head-end closet's ACP | **Changed: placed after another closet's ACP, it leads, and the ACPs Plot made controllers in other closets (blank Model) become its subpanels** | 550 Madison: head end in Security Command Center C-12 (task-full); job 04 bug 1 |
| Board power past one AL400 | **Changed: one Altronix AL1012ULXPD8 (10 A) where the boards would take three AL400ULPD8; two AL400ULPD8 stay where two carry them (test/bughunt-15)** | 550 Madison p.22 to 25 and p.52: "Altronix, ACP Power Supply, AL1012ULXPD8" beside every panel; edc-standard-parts.md (two AMAG jobs: "AL1012ULXPD8 for the panel"); AL1012ULX series data sheet. Job 02 gap 5: 19 supplies, 38 batteries for 56 doors |

### Owner's calls (fixes 88)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Lock and board power on a Lenel job | Both Galaxy sets use LifeSafety FPO250 and FPO150 in an E8M3, one pair a box (job 02 SEC-H01; job 03 p.16 to 23). Isaiah's ruling (2026-10-02) makes the Altronix AL600ULACM Plot's lock supply, and 550 Madison uses Altronix | Altronix stays the default on Lenel panels too; a Model that names FPO or LifeSafety (`--model "LNL-X3300 FPO"`) gives LifeSafety power |
| Board power between one and three AL400ULPD8 | 550 Madison buys one AL1012ULXPD8 for every panel, small or full; an earlier ruling (bughunt 15) hangs a second AL400ULPD8 in its own box when one cannot carry six boards and twelve readers | Two AL400ULPD8 up to that point, one AL1012ULXPD8 past it |
| A panel of 16 doors: two AL600ULACM or one 16-output supply | 550 Madison hangs a Maximal33D (16 outputs) on its 16-door CAB5 panels and an AL600ULACM on 8-door ones; Galaxy one FPO250 with two M8 | Two AL600ULACM (8 outputs each). The Maximal33D has no data in the repo yet |

### Fixes 89 (blind test set 6: door, entry and intercom Typicals on a dry-relay panel)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Lock-only stair door | **Added A46**: A1 with no reader and no L1; the lock's REX, the contact, and L4 on a fail-safe lock supply output that the fire alarm drops. Its lock row reads "12/24 VDC, fail-safe" (Schlage L9000 electrified locks: 12 or 24 VDC, field selectable), as no reader says the door's voltage | 550 Madison SEC-L02 door type A3 (p.56): "No entry allowed", an alarm when the door opens; stair doors 3-01, 4-01, 5-01 (p.55) |
| Reader-only door | **Added A47**: reader and contact, no lock (L1, L3) | Galaxy package 2 SEC-A02-P2 cable type N "L1, L3" (p.4); 550 Madison F1 (p.62) |
| Operator door, lock by others | **Added A48**: A1 plus a door operator on D1 from a panel output (NO, C) and each push-to-open button on its own D1 to a panel input | Galaxy cable type P "L1, L2, L3, (2) L4, (3) D1" (p.4, doors 03V12A, 03V12B, 03Z11, p.24); 550 Madison D4 and D5 (p.60) |
| Pair of doors | **Added B9** (an electrified lock on each leaf, each on its own L4 home run, REX switches spliced on L2) **and B10** (one multipoint lock on the active leaf); both put the two contacts in series on L3 | B9: Galaxy cable type M "L1, L2, L3, (2) L4" (p.4), nine pairs on levels 3 to 5 (p.24 to p.29). B10: 550 Madison SEC-L03 B1 and B2 (p.57) |
| Maglock door with an operator | **Added B11**: B6's maglock on the lock power supply (motion REX and push button break lock power) plus A48's operator and buttons | 550 Madison SEC-L07 E1 (p.61), doors SC1-10B, SC1-22B, C-13A (p.55) |
| Elevator floor control on a dry-relay panel | **Added G1**: a reader in the cab on L1 (in the traveling cable, by the elevator contractor) and one E1 per floor from a relay board's NO and C to the elevator interface panel. The relay board (Mercury MR16OUT; Lenel LNL-1200, AMAG M2150-AC8 are the same job) is the panel's, not a G1 part: a Typical's key lists only what its drawing shows (test/outdoor-run-key-extras), so a job buys it with `bom add` until the panel's board list takes it | 550 Madison SEC-L08 G1 (p.62): "Each Floor Button will require one 2 conductor wire from the access control panel to the elevator interface panel"; riser p.17 relay panels. MR16OUT installation manual: 16 Form C relays |
| Turnstile lane | **Added Typical T1 (the existing turnstile wiring) to the library; `block find <job> turnstile` names it and the Block to make (card reader figure, Doors, prefix TS from its label rule; any door Typical found that way offers the same, not EQ under Other)**. No default Block: test/new-project-defaults pins the default Block list | 550 Madison SEC-T01 to T05: five lanes, a reader each way, lane control on the panel. Madison labels every lane's cables the same (TS-PEDX-IN, TS-PEDX-OUT, FACP, SEC-T04 p.76), which fails `plot check` on five lanes, so the library T1 tags each cable by its own letters under rule TS-xx-yy (TSN, TSX, TSNV, TSXV, TSFA, TSAL) |
| 2N intercom line | **Added A49** (A41's door with a 2N IP Verso; Relay 1 NO and COM on E1 to a supervised panel input) **and K2** (2N Indoor Touch 2.0 on a desk, patch cord from a one-jack outlet) | Galaxy SEC-K02-P2 (p.31) types K3 and K1, SEC-K01-P2 (p.30) cable "A1, E1". 2N IP Verso installation manual (wiki.2n.com, read 2026-11-26): PoE 802.3af, RELAY1 30 V / 1 A, surface frame 107 x 130 x 28 mm. 2n.com Indoor Touch 2.0: 7 in, PoE 802.3af, 235 x 165 x 40 mm |
| Library notes name only what the job uses | **Changed: A41's note says "the access control software", not one maker's; B6 and B7 say a 12 VDC auxiliary output (the panel's or the lock power supply's) powers the motion sensor, not a Verkada controller.** B6 and B7 lose their AC42/AC12 words on purpose | Set 6 job 03 gap 6: a Lenel job printed A41's MonitorCast and B6's Verkada words |

### Owner's calls (fixes 89)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Pair of doors: two locks or one multipoint lock | Galaxy type M buys a lock on each leaf, "(2) L4"; 550 Madison B1 and B2 draw one multipoint lock that throws the inactive leaf's bolts | Both ship: B9 two locks, B10 one multipoint lock. Pick by the hardware schedule |
| The door operator's activate input | 550 Madison D4, D5, E1 and Galaxy type P run it from a panel output on D1; EDC's A37 fires it from the lock power supply's second output | A48 and B11 fire it from a panel output, as both Schneider sets do; A37 stays as EDC drew it |
| B11 on a pair | 550 Madison E1 draws a single leaf; some maglock operator openings are pairs | B11 is a single leaf; a pair with two maglocks is still to add |
| A default turnstile Block | A new job ships no turnstile Block; test/new-project-defaults pins the default Block list, so adding one waits for the owner. No pedestal figure exists; 550 Madison tags the lane's readers on the plan | `block find` names the Block to make (card reader figure, tags TS). Recommended: ship it by default, and add a pedestal figure |
| The relay board on the panel's board list | 550 Madison gap 6: `panel board --add MR16OUT` was refused; the board is the panel builder's | G1 buys it as a Typical part, one per cab. Note for the panel builder: let the panel's board list take MR16OUT (and LNL-1200, M2150-AC8) |

### Fixes 90 (blind test set 6: labor, Plot Nightly)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Elevator cab reader | **Changed: only a reader in the cab takes the elevator rows (V2.1.3 M26, M27) and leaves the door count.** Its Typical draws no lock and no contact, and the Typical or Block says elevator, or its own words name the cab ("Elevator Cab W3"). A Typical shared with pedestals or turnstiles (A13, a hand-built "Elevator Cab or Turnstile Lane") takes the Device's words; a lobby, vestibule, hall, pit or landing door is a door | Set 6 job 02: 4 lobby and vestibule doors (C2L13, C2L34, C2N13A, C2N13B) took 54 h of elevator rows; job 03: CR-3-02 and CR-3-24 (27 h); job 04: 5 vestibule and pit doors beside its 3 real cabs. OWNCS V2.1.3 (set 2 job 09) is the source of the rows |
| Cameras of other makers | **Added: Axis, Hanwha and generic cameras take the i-PRO Video Surveillance Calculator's CORP PRICE rows** (indoor 1 h, outdoor 2 h, run 2 h, NVR, switch, VMS) under their own calculator, "Video Calculator, other makers" | They record to a recorder or VMS, as i-PRO's do; Verkada's cloud calculator is the other EDC camera tool. Set 6 jobs 02 to 04: 60, 90 and 101 cameras had no hours |
| Pendant and pole mounts | **Added: their own rows at the outdoor hours** (i-PRO and other makers 2 h; Verkada keeps its outdoor row, 4 h) | EDC's Kuhl calculator (3.9, set 4 job 03) puts its pendant-cap four-sensors on the Outdoor row (C7: 9); Carteret's pole cameras are outdoor rows with a lift (set 3 job 01) |
| Parking garage cameras | **Changed for labor only: in a job or Building named a garage or parking deck, an outdoor-rated camera outside an enclosed room (office, booth, lobby, cab) is outdoor** | MTA's bid sheet and estimate for Battery Parking Garage list all 96 deck cameras as exterior items; Plot counted 102 of 125 indoor from "drive aisle" and "stair door" |
| Conduit labor | **Added: new conduit (a conduit route, or a home run with a trade size) by size and feet, at NECA's rigid steel units** (3/4" 0.06 h a foot, 1" 0.07, 1-1/4" 0.08, 1-1/2" 0.09, 2" 0.11); none on a job with the GC's hand-holes or on existing conduit; past 2" under No rate | Champion Fiberglass, "NECA Labor Units" (2022): galvanized rigid steel 6, 7, 8, 9, 11 man-hours a 100 ft. No EDC calculator prices conduit. Battery Parking Garage: 5,455 ft of RGS added 0 h |
| Lift for cameras up high | **Added: a lift rental when cameras mount 16 ft up or more, or on a pole, at EDC's Copper Calculator tiers** ($600 a day to 10, $950 a week to 50, $1,800 a month to 150, $3,000 two months past that). Verkada keeps `vk.lift` | Trenton McKnight Copper Calculator C22:D22, "How many drops (wallplates) require a lift (hands at 24)" (D93) |
| VMS set-up | **Changed: one 8 h set-up for each 32 cameras or part** | CORP PRICE C7, one 8 h a job; EDC priced Drinq Linq's 27 cameras at that one 8 h. Battery Parking Garage's 125 cameras now take 32 h |
| Crew-days | **Added: `manDays` (hours over 8, rounded) and `crewDays` (a crew of two) on `labor show` and the export** | Copper and Fiber calculators C24 and C12, "Approx Man Days" = ROUND(hours / 8, 0); Carteret's "Gridless Install Labor (2 Man 1 Day)" |

### Owner's calls (fixes 90)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Hours a garage camera takes | EDC's CORP PRICE: 2 h an outdoor camera. MTA's union estimate: 2 domes a day for two men (8 man-hours) and 2 360s a day for five (20 man-hours), a lift on every item | EDC's 2 h. Battery Parking Garage reads 78.5 crew-days against MTA's 212, most of the gap union productivity |
| Conduit hours a foot | NECA rigid steel 3/4": 0.06 h. MTA: 216 ft a day for three men, 0.11 h. EDC's S&S Nyquist line: $15 a foot parts and labor | NECA's units, for every conduit kind until EDC gives its own (no maker unit found for EMT) |
| When a camera needs a lift | EDC's Copper Calculator: "hands at 24'"; a ladder reaches about 16 ft; MTA puts a lift on every garage camera | 16 ft up or more, or on a pole |
| VMS set-up on a big job | CORP PRICE: 8 h a job (27 cameras on Drinq Linq). MTA: 20 days for five men (servers, integration, testing, training) | 8 h for each 32 cameras |
| A pendant camera indoors | EDC's pendant caps all sit on outdoor rows; no EDC job prices an indoor pendant | The outdoor hours |

### Fixes 91 (blind test 6: camera models, mounts, head end)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| The BOM buys the Block's camera | **Changed: a camera Block on another camera's Typical buys the Block's model**; a typed Model wins, and an end-of-sale Block on its replacement's Typical keeps the replacement | Job 01 bug 3: a WV-S8544L Block on R10 and R11 bought the WV-S8543. test/kal612-f91-cameras.test.ts |
| Axis cameras | **Added: library Typicals N50, N51, N52, N53, N54, P20, Q20, O5** on the closest Schneider details, devices swapped; no Block in a new job (test/device.test.ts pins that list), so `block find` gives the `block add` line by exact model | Job 02 SEC-N01/N02, job 03 camera schedule p32 to p36, job 04 camera schedule p65, job 01 SE-000; Axis datasheets (docs/reference/products/axis.md) |
| Industrial switch in an outdoor box | **Added: IE-4000 (8 PoE+ ports a switch)**; 16 drops buy two | Job 01 drawings PDF p12 and p13; Cisco c78-733058. Job 01 replay: 17 IE-4000 to 19 (IDF 2 and IDF 3 hold more than 8 cameras) |
| Genetec licenses | **Added: one GSC-Om-E base and one GSC-Om-E-1C a camera** on a Streamvault or Genetec job; a typed GSC-Om line stands | Job 01 estimate VSS lines 1, 4 and 5 |
| Indoor camera spots | **Added: `camera coverage` mustSee**, each stair, elevator lobby, ramp, turnstile and way in with no camera, off outlined rooms or a scaled plan's words | Job 01 EDC p2, p5 to p9; job 02 SEC-N01/N02; job 03 p32 to p36; job 04 p65 |

### Owner's calls (fixes 91)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| P3245-LV recessed mount | Axis's datasheet names the TP3201; Schneider's Galaxy core and shell N1 keys a TP3202 for the same camera | TP3201, the maker's own sheet |
| A camera at every stair | EDC's garage covers each stair (job 01). Schneider's 550 Madison covers stairs on some floors only (job 04 p65: Stair C and D on the 1st, Stair A on the pit level, the stair halls on the 8th); Galaxy's office floors have none (job 03 p32 to p36) | List every stair with no camera, and say "often" in the hint |
| How many cameras an open garage deck takes | EDC puts 8 360s on each of levels 2 to 6 (job 01 p5 to p9), but the plans have no scale or text to size a deck by | Left open: outline the deck and use `camera coverage --area` |

## Fixes 92 (KAL-612 set 6, Galaxy and garage jobs)

| Rule | Change | Evidence |
| --- | --- | --- |
| Conduit inside a building | **Changed: `pathway gc` and `pathway size` size a home run on a floor plan (not a site plan, no hand-hole, not to a pole) as building EMT by NEC Chapter 9 fill on 0.235 in CAT 6, at least 3/4"** | Set 6 job 01: the garage's trunks are 1" and 3/4" RGS inside the building (spec 27 05 33, SE-100 to SE-115), where gc asked for the 2-1/2" direct-burial trunk. Belden 2412 OD; TIA-569 3/4" least |
| Plenum ask on outdoor runs | **Changed: no plenum warning on a fiber run to an outdoor or pole enclosure** | NEC 300.9: a raceway outdoors above grade is a wet location; job 01's open garage decks |
| Halves of one floor | **Added: `sheet plan` gives the second half of a floor the first half's scale** | Schneider Package 2 p6 to p9: every half-floor plan prints at 3/64" = 1'-0" |
| Riser right-hand words | **Changed: a wide closet box no longer eats the room for the words right of it; columns shrink instead** | Set 6 job 03 C01: three closets on level 3, the third one's words ran off the page |
| Title block firm | **Added: `companyName`; EDC's logo prints only on an EDC set** | Set 6 jobs 03 and 04 gaps: another firm's set carried EDC's mark |

### Owner's calls (fixes 92)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Conduit fill inside a building | EDC job 01 runs up to 8 CAT6 in 1" RGS (over NEC 40% fill); NEC Chapter 9 asks 1-1/4" EMT for 8 | NEC fill (1-1/4" for 8), so the size never fails inspection |
| Cellar tags | Galaxy's sheets name levels C1 and C2 (tags like 310-B02-C01); Plot prints P1 and P2 | `--floor C2` is taken as P2; tags still print P2 until the owner says cellar letters should print |

## Fixes 94 (KAL-612 set 6 round 2, access control panels)

| Rule | Change | Evidence |
| --- | --- | --- |
| Plain door Typicals on an AMAG panel | **Changed: A1, A46 to B11, G1 and T1 on an AMAG panel are one system (no Two systems)** | 550 Madison SEC-J01 to J05 (p. 43 to 47): each M2150 board takes L1 to the card reader, L2 to the REX, L3 to the door contact and E1 to the lock power supply, the plain doors' cables |
| AMAG contact-only doors | **Changed: they land on AC8/4 inputs (8 each), then AC24/4 inputs (24 each), not door ports.** One AC8/4 rides an 8DBC, 8DC or 2DBC, two a 4DBC or 4DC; an AC24/4 takes a slot, so a CAB3A with two boards becomes a CAB4A | 550 Madison SEC-I01 p. 28: DC-SC2-01, -02, -04 (type C1) on "M2150-AC8/4 Board 1" Inputs 1 to 3; SEC-J01 to J05 "INSTALL (FIRST/SECOND) OPTIONAL I/O MODULE"; SEC-G02 p. 23 "M2150-8DBC, M2150-4DC, (2) M2150-AC8/4"; AMAG US datasheet Feb 2026 p. 5 |
| A plug-in module in the cabinet count | **Changed: an AC8/4 (or OC4/8) takes no slot** | 550 Madison SEC-G01 p. 22: ACP-SC2-01 is an 8DBC and an AC8/4 in an MN-CAB3A (one slot) |
| AMAG cabinet by hand | **Added: `panel set --enclosure` takes MN-CAB3A, MN-CAB4A, MN-CAB5**, each with its own supply and transformer | AMAG datasheet p. 6; 550 Madison SEC-G01 to G04 hang all three |
| A subpanel's make | **Changed: a subpanel enclosure with a blank Model (or a maker word alone) takes its controller's family; under a Lenel controller, LNL-1320s** | Set 6 job 02 bug 2; LNL-1320-S3 data sheet (runs on LenelS2 controllers); Galaxy SEC-H01 to H04 hang only LNL boards |
| A Lenel panel's enclosure key | **Changed: "Enclosure with LenelS2 Backplate" for the Trove2M2** | Altronix "Trove Mercury/LenelS2 Installation Guide", Rev. TMERC101817: one TM2 backplate for both |
| Subpanels on the BOM Blocks row | **Changed: the words call them subpanels and name their controller; part and qty stay the first board** (rebuild-gaps-162 pins the part) | Set 6 job 02 bug 4 |
| A new ACP with a maker word alone | **Changed: it joins its closet's controller as a blank Model does; a controller's name keeps its own.** The board check says to leave the Model blank | Set 6 job 03 bug 3 |
| Doors in a closet with a subpanel | **Changed: the controller's enclosure fills first; its subpanels take the doors past eight boards, doors named to the controller too** | Set 6 job 02 bug 3 (27 named doors stayed, 11 moved by hand); job 03 bug 3 (the lead kept 6 of 17); Galaxy SEC-H01, H02: eight LNL-1320 a box on one controller |

### Owner's calls (fixes 94)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Lock supplies in a 16-door enclosure | Galaxy (job 02 SEC-G01/G02, job 03 p. 16 to 23): one LifeSafety FPO250 (16 outputs, two M8) and one FPO150 a box. 550 Madison: an Altronix Maximal33D (16 outputs) in its big closets (SEC-G02, G04), an AL600ULACM (8) in small ones. Plot hangs two AL600ULACM (8 outputs each) for 16 locks, which kal612-fixes-88.test.ts pins | Left as is: a 16-output lock supply per enclosure needs the owner's OK to change that test |
| An AMAG subpanel | M2150 boards each need a database controller in the box (550 Madison: every ACP has its own DBC or DBU) | A Panel field naming another ACP on an AMAG panel says No subpanels and builds its own controller, as before |

### Fixes 86 (blind test 5 round 8: Red Bank Marine Park cameras; set 1 Bellmawr cameras)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A camera detail's cable code | **Changed on the printed page only: the scene's code word and a drawn detail's home callout follow the one code every work camera on the Typical runs** (mixed codes keep the drawing's) | Round 8 bug 1: O01's corner detail printed A1 and the pole dome A7 while all 8 cameras ran A8; R17 printed A1 though its own cable is A7 (Columbia O2's lifted "A1") |
| An outside wall detail fed from an outdoor enclosure | **Changed on the printed page only: Rock Center P3's overhead outdoor panel ("Exterior Soffit"), "3/4\" Conduit to above finished ceiling" and "thru J-hooks" go; the run reads "Outdoor CAT6 (A8) in conduit from the enclosure" and a note says it comes underground and up the wall to the junction box; Columbia O2's "To Surge Suppressor At Building Entry" reads "To PoE Network Switch in <enclosure>"** | P3 (SE-011 Rev2 p.97) runs to a ceiling inside; Red Bank bid item 94 runs each pole's data in a buried 2 in. conduit from the cabinet, and C-1-08 homes to the same outdoor box |
| The surge protector of an outside wall camera | **Changed: the detail's home reads "To Surge Protector in <enclosure>" when the enclosure hangs its Ditek in the box; `gear list` says it goes in this enclosure, between the cable and the switch port** | P3 itself sends its cable "To Ditek Surge Protector in IT Room"; round 8 bugs 1 and 4: SP-7 named no spot and the corner detail drew none |
| A bare typed Mount Height | **Changed: 60 or less is feet for a camera or a pole ("12" is 12 ft, printed "12 ft"); a bigger bare number and words with a unit read as before** | Round 8 bug 2: "12" printed with no unit and the cone used 12 in. ADA 307.4 keeps a camera's bottom at 80 in or more, and 60 ft is the most Plot takes, so no bare number up to 60 means inches |
| An outside wall camera's height | **Changed: 10 ft when its outside wall Typical draws it lower; a typed Mount Height wins** | Verkada CP52-E install guide V1.8 p.3: 8 to 10 ft above the ground on a wall arm; Verkada's LPR help page: CB53-E and CB63-E 8 to 10 ft. The top of that range keeps it out of reach at a public site (round 8 bug 3) |
| A multisensor at a bare "Exterior" | **Changed: on a building's own plan (a Sheet with a Building, not titled as a site plan) it takes the outdoor wall mount (CH53-E R9, R13 on a corner); "pendant" or "pole" in the Location keeps the Block's or pole Typical** | Bellmawr (set 1 job 02): five CH53-E at "Exterior" on the schools' floor plans took R1, the indoor pendant. Its EDC design names no mount |
| An EDC mount detail at an owner's switch | **Changed: "To PoE Network Switch" reads Schneider's "To PoE Switch (By Others)", in the detail and the Cable Schedule, while every camera on it runs to a closet whose switch is the owner's** | Bellmawr: R1 printed "To PoE Switch (By Others)" and its Cable Schedule rows read "PoE Switch (By Others)"; moved to R9, its five cameras would have lost the words while the district's switches stayed. The rows now read as round 17 did |

### Owner's calls (fixes 86)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| An outside wall camera's height | Verkada: 8 to 10 ft on a wall arm (CP52-E guide, LPR page); the Red Bank tester typed 12 ft; no EDC or Schneider page names one | 10 ft |
| A lot spot's words (round 8 bug 5) | The spot counts as no new pole; its words say "on a light pole there or a new pole". kal612-fixes-78.test.ts pins those words | Left as is: the test pins the words, so the owner rules first |


| The relay board on the panel's board list | 550 Madison gap 6: `panel board --add MR16OUT` was refused; the board is the panel builder's | `bom add` for now (G1's key lists only its drawing). Note for the panel builder: let the panel's board list take MR16OUT (and LNL-1200, M2150-AC8) |

### Fixes 93 (blind test set 6 round 2: labor, Plot Nightly)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Lenel boards in labor | **Changed: LNL-X controllers take the Mercury controller rows, LNL-1320 and LNL-1300 count as sub boards, LNL-1100 and LNL-1200 as I/O boards, and the job takes Mercury set-up and project management** | Set 6 round 2 job 02 gap 4 (LNL-X4420 x2, LNL-1320 x26, LNL-1300 x1 under No rate) and job 03 bug 4 (71 boards). They are Mercury boards under LenelS2 numbers: Altronix Trove Mercury/LenelS2 guide p8 ("LNL-1320 / MR52"), catalog.ts LENEL_* |
| A closet past the 16-door Trove | **Changed: each enclosure (panel) takes the Trove row its doors fill, a second Trove past 16 doors. Closets inside the tiers keep the old count** | V2.1.3 rows B26 to B29 ("2 Door" to "16 Door Trove"); one enclosure holds 8 reader boards (catalog.ts MERCURY_ENCLOSURE_BOARDS, Galaxy SEC-H01). Job 04's LP1502 with 8 MR52s in IDF 1 and job 02's C1E.TR (host with 7, subpanels of 8 and 4) were under No rate |
| Conduit trade size words | **Fixed: "3/4", 3/4 in., 1-1/4", 1 1/4", ¾", 21 mm all read right** in labor, the GC count's order, `pathway size`'s resize list and existing conduit fill | Job 01 bug 3: 4,919 ft of 3/4" read as 3 in., no hours. Metric designators: NEC 300.1(C) |
| Elevator cab on G1 | **Changed: G1's elevator interface panel (by the elevator contractor) is no door part, so a G1 cab takes V2.1.3 M26 and M27 and leaves the door count** | Job 04 bug 6: CR-P1-10 to 12 priced as doors. OWNCS V2.1.3 Labor Calculator L26, L27 (the only elevator rows EDC has) |
| Turnstile lane on T1 | **Changed: each reader past the first on a turnstile Typical takes the reader rows (C4, C5), as a door's own exit reader does; the lane stays one door** | Job 04 bug 6 (51 readers counted 5 lanes once); 550 Madison SEC-T04 p.76 draws an entry and an exit reader a lane |

### Owner's calls (fixes 93)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| AMAG M2150 labor | No EDC calculator has an AMAG row. AMAG's own boards run 2, 4 or 8 doors (datasheet Feb 2026) | The Mercury Trove row by the doors each enclosure runs, the AC24/4 on the I/O row, the plug-on AC8/4 and OC4/8 inside the controller's hours, and Mercury set-up. A note in the estimate says so |
| Turnstile lane hours | No EDC calculator, ClickUp task or EDC job prices a turnstile (ClickUp search "turnstile": one camera list only). The turnstile maker installs the pedestals (T1 draws its controller by others) | A door with two readers: door, side and wiring rows once, reader rows twice. No pedestal hours |
| VMS set-up on a big camera job | Job 01's owner estimate gives VSS 50 crew-days for 98 cameras (MTA union basis). EDC's i-PRO calculator 3.4 has two answers: CORP PRICE C7 "Configure VMS (one a job)" 8 h, which EDC priced Drinq Linq with, and its Labor Calculator N6 and N7, 0.62 h of data work a camera, with N21 24.44 h an NVR, left at 0 on that job | Unchanged: 8 h for each 32 cameras. Owner: say if the Labor Calculator's 0.62 h a camera and 24.44 h an NVR should be added |

### Fixes 95 (blind test 6 round 2: cameras and the head end)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A camera beside a must-see place's name | **Changed: a camera within 15 ft of the name counts, aimed or not** | 550 Madison (job 04) bug 4: a camera 0.16 in (3 ft) from "ELEV LOBBY" was listed. On 550 Madison's sheets the cameras that serve a stair or lobby stand 2 to 16 ft from its name, while the nearest camera to B09 Stair B, which has none, stands 20 ft off. A stair is about 10 ft by 20 ft (IBC 1011.2 width, 1011.6 landings), so 15 ft from its name stays inside it or at its door. |
| One place the plan names twice | **Changed: listed once, and dropped when any camera covers it or its Location names it**; names that only say what they are (ELEV. LOBBY) stay one place each | Galaxy (job 02) B03: STAIR H printed twice, listed twice |
| Words past a match line or the crop | **Changed: only words the Sheet shows count** (inside the plan's crop, on this Sheet's side of each match line) | Galaxy L345 (job 03) B03: VESTIBULE past the match line is a B04 room |
| Hanwha multisensors, Axis split cameras | **Added: library Typicals Q21, Q22, Q23 (PNM-9080VQ), P21 (PNM-7000VD pendant), R28 (FA1105 on FA54), O6 (F1035-E on F41)**, Schneider's own details with the firm's name taken out of the notes | 550 Madison answer p. 65 (19 PNM-9080VQ, 9 PNM-7000VD, 16 F41, 3 FA54), SEC-O04 to O07 (pages 69 to 72); makers' datasheets in docs/reference/products/axis.md and hanwha-vision.md |
| Head end | **Added: `--rack 45` (SR45UBMD), KVM8, LCD19, WSSV, IE4010** | Job 01 drawings p11 and p12 (45U cabinet, 48-port IE-4000, KVM); gaps.md round 2 gaps 6 and 7 |
| Typed Genetec lines | **Changed: a typed add-on keeps Plot's lines; a typed base or camera license stands for its own line only** | Job 01 round 2 bug 2 |
| A home run to another closet | **Changed: the Devices it names leave the old switch for the new closet's**, and `device set --closet` frees a port left on another closet's switch | Job 01 round 2 bug 1: C-G-03 stayed on SW-IDF 1 (773 ft) after a home run and `device set --closet MDF` |

### Owner's calls (fixes 95)

- The garage's "48-port IE-4000" (job 01 p11, p12): Cisco makes no 48-port IE 4000 or IE 4010. Plot offers the IE-4010-4S24P (24 PoE+, 1RU), so 48 drops take two. An IE 5000 or a Catalyst 9300 48-port is the other reading.
- O6's home run: Schneider's E1 codes it "Travel Cable (By Others)", which no Cable Types hold. The library draws it as O5 does: A1 to an unkeyed media converter at the elevator panel in the EMR, then the travel cable (by others) to the cab's eBridge100TM. Whether the eBridge100TM ships as a pair, or the EMR end needs a second one bought, is not checked (Altronix's pages were out of reach).
- R28 buys one FA54 main unit for each FA1105 sensor. 550 Madison buys 3 FA54 for its pinhole sensors; an FA54 takes up to four, so sharing one is the other reading.

## KAL-612 fixes 97 (blind test set 6, round 2)

| Rule | Plot | Evidence |
| --- | --- | --- |
| Aiphone door station on a maglock-and-operator door | **Added B12**: B11 plus an Aiphone IX-DA on A1, its door release contact (N/O, COM) on E1 to a supervised panel input, as A41 releases its IX-DV | 550 Madison SEC-L07 E1 (p.61, "Video Intercom Station, See Note 2"), intercom schedule p.53 (IX-DA substation, IX-MV master), AMAG I/O list p.30 ("ic_D-SC1-10B_unlock" on a board input); Aiphone IX-DA/IX-BA spec sheet |
| A maker with a digit in its name ("2N") | A row's maker and model that spell the drawn product ("2N" + "IP Verso" = "2N IP Verso") are one product, so library A49 passes its own check; `typical swap-part --as` keeps the row's maker when the name opens with it | Galaxy SEC-K02-P2 (p.31) prints "2N, IP Verso" and "2N, Indoor Touch 2.0" with no order code |
| An issued revision's marks | Not a use: `job purge` lists a Typical, Block or Category that only an issue's marks still name | 550 Madison round 2 bug 7: B1, B2, A5, A6, N1 and Q1 freed after Revision 0 stayed |
| Site cable from an outdoor enclosure | Only when the run is not drawn as a home run inside a building (the rule `pathway size` sizes as EMT) | Battery garage round 2 bug 5: elevator cameras in an open garage; Red Bank (set 5 job 01) keeps its hint, its run is not drawn |

### Owner's calls (fixes 97)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| IX-DA contact rating | Aiphone's spec sheet says 24 V AC/DC 500 mA, N/O; its IX-DA tech page says form C, 1 A | Owner's call: B12's notes give the lower 0.5 A, the spec sheet's; the station only signals a panel input, so either rating holds |

### KAL-612 fixes 96 (blind test set 6 round 2: by others and cable)

| Rule | Change | Evidence |
| --- | --- | --- |
| A Device sent to a closet on the floor's other plan (two half plans, each its own page) | **Added: the Issue warning names the plan the closet is on and the two ways to give the length** (a home run to the plan's edge with `--beyond`, or a typed Cable length). The length stays blank | Galaxy Package 2 job 03 bug 5: CR-5-18 on B06 (Level 5 East) to ACP-5-01 in 5W.TR on B05 (Level 5 West). The pages share no spot; bughunt 17's ruling and test/bughunt-17.test.ts keep the blank until he gives a length |
| Closet fiber: a home run from each IDF, or a chain | **Added: a `riser show` hint (`fiberChain`)** when three or more closets of one building each run new fiber to the main closet and a chain saves a quarter or more. Nothing changes until he edits the backbones | EDC Battery Parking Garage SE-201.00: 14 IDFs chained by fiber, each to the one below, grade's IDF ADD-2 to the MDF; the bid buys 500 LF of fiber. Plot's home runs ran 8,690 ft; the chain Plot offers runs about 950 ft |
| CAT6 drop and loop allowance | **Not changed** (10 ft a run) | Battery Parking Garage: 6,000 LF of CAT6 against 5,500 LF of conduit "from cameras to IDFs and MDF", about 5 ft a camera over the conduit, but its 14 IDFs sit two a level. Plot's 113 ft a camera comes from the drawn home runs and the tester's closet spread (1 IDF on level 1, 125 cameras against 98), not the 10 ft slack. One job is too little to cut the slack on every job |

### Owner's calls (fixes 96)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Data cable when the notes put network cable on others | Schneider, Galaxy Package 2 p.4: A1 "See Note 1", "All network cables, including patch cords, are to be provided by others." EDC, Bellmawr (blind 02, V3 pp.1 to 4): "NEW CAT6" at every camera on the owner's PoE switch (By Others) | Bought, with a `job check` hint (`checks.networkCable`) naming `cable edit <job> A1 --by others`. Plot never marks it itself |
| Network gear by others on a new wall layout (job 02 gap 7) | Schneider SEC-G01-P1 and SEC-G02-P1: plywood, enclosures, trough, EMT and fire alarm tie-in only, no rack or network gear. EDC Avon (rebuild 05: "rack, switch and PDU print by others though the originals name none of them"), Manchester (rebuild 32 gap 17, hidden by hand). Plot draws the by-others rack and its rack elevation | **Built for a typed choice only.** `closet wall <job> <closet> --network others` is now kept as a hand change even though it matches Plot's default, and that closet's wall layout drops the owner's rack, switch, patch panels, cable managers, PDU, UPS and NVR, and its rack page. A closet left on Plot's default draws as before, so the Section G numbering tests stay green. Any box EDC buys (an NVR left to EDC) keeps the rack on the page. `--plot network` puts it back. |
| An existing rack by others on the BOM (job 01) | `closet wall MDF --network edc --rack existing` lists "Existing Rack (by others)", qty 1, no part | **Not built: blocked by merged tests.** test/kal612-fixes-66.test.ts ("reads Existing Rack (by others) with more than four drops") and test/rebuild-gaps-162.test.ts (gap 163-5) require that row |

## KAL-612 fixes 98 (blind test set 6 round 3: labor, Plot Nightly)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| An intercom master station on a Block of another Category | **Changed: a master station is known by its desk station Block, its PoE master Model, or a Typical that draws a new master station and no door**, and takes the mount (M28), set-up (M29) and CAT 6A run (C34) rows | Galaxy L345 (set 6 job 03) bug 1: Plot's own `block find` hint put the 2N Indoor Touch on Category Other with K2, and it sat under No rate. V2.1.3 M28, M29, C34 as OWNCS's IX-MV7-W (set 2 job 09) |
| Cable another trade pulls | **Changed: a run whose Cable Type (or composite) is marked by others takes no pull hours**; the camera, door or station install stays | Galaxy L345 bug 2: A1 and A9 by others (Schneider p.4 note 1, "All network cables ... are to be provided by others") still priced 90 camera runs (180 h) and 7 controller runs. EDC's calculators count runs EDC pulls: i-PRO Labor Calculator B8 "How many CAT6 cable runs do we need for these cameras?", CORP PRICE C5 "Indoor Cabling Run" |
| AMAG OC4/8 output board | **Changed: the I/O board row, 2 h** (fixes 93 kept it inside the controller's hours) | 550 Madison (job 04) bug 5: one OC4/8 a G1 cab for the floor relays, no hours. EDC priced OWNCS's elevator MR16OUT on V2.1.3 C31 (B31 = 1). The AC8/4 Plot plugs on for contacts stays inside the controller's hours |
| KVM switch, rack LCD console, VMS workstation | **Added: `ipro.headend`, 2 h a box** (CORP PRICE C6, the NVR's rack and mount row) | Battery Parking Garage (job 01) bug 3: KVM8, LCD19, WSSV took no hours. No EDC calculator names them; C6 is CORP PRICE's one head-end box row |
| "Parking" in a Location | **Changed for labor: a parking word alone leaves a camera on an indoor Typical indoor**; "parking lot" and the other weather words still read outdoor, and a parking structure's outdoor-rated cameras keep the garage rule | 550 Madison bug 5: Axis M3045-V domes on N1 in "Valet Parking C-11" priced outdoor. The Camera Schedule's In/Out still reads the word as weather (see the owner's calls) |

### Owner's calls (fixes 98)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Hours for a KVM, console or workstation | No EDC calculator has a row. i-PRO Labor Calculator B19 "Number of Monitors" gives 1 h set-up and 8.63 h cabling a wall monitor; CORP PRICE C6 "NVR – Rack & Mount" 2 h | 2 h a box at C6. Owner: say if a workstation should take the monitor row instead |
| A lift for every garage camera (job 01) | MTA's union estimate puts a lift on every item and prices 2 domes a crew-day. EDC's Copper Calculator rents a lift by the drops "hands at 24'"; no EDC calculator or job found prices a lift a camera | Unchanged: a lift for cameras 16 ft up or more or on a pole, at the Copper Calculator tiers; 2 h an outdoor camera (fixes 90) |
| The Camera Schedule's In/Out for "Valet Parking C-11" | Its In/Out reads "parking" as weather (Harrington Park gap 6); Battery Parking Garage's open decks print Outdoor by that word on N1 domes | Left as it is: only labor's test changed, so the schedule on open garage decks keeps printing Outdoor |

### KAL-612 fixes 99 (blind test set 6 round 3: panels)

| Rule | Change | Evidence |
| --- | --- | --- |
| Which subpanel in a closet takes the doors past the controller's enclosure | **Changed: the subpanels fill one at a time, in tag order, each to whole two-reader boards** (was the one nearest each door, so two side by side split 15 and 7 and each bought an LNL-1300) | Galaxy SE-006 SEC-J03 (PDF p.17): 310-P07-B01 and 310-P08-B01 hold eight LNL-1320-S3 each, 310-P06-B01 four, and the whole set one LNL-1300-S3 (on 310-P01-B01, SEC-H03 p.14). Blind test 6 job 02 round 3 bug 2 |
| `device set --closet` on a door named to the old closet's panel | **Added: the door moves to the panel in the new closet that has a free port, and its Panel field is written; with none, it stays and the reply says how** | Job 02 round 3 bug 1: CR-P2-17 sent to C1W.TR stayed on ACP-P1-02 in C1E.TR, with its reader cable homed west. Plot itself wrote the Panel field when the subpanel took the closet's area |
| A "No port" finding's suggested panel | **Changed: a panel in the doors' own closet first; a Mercury subpanel (or blank Model) counts the boards it can still add; the board he hid is named** | Job 04 round 3 bug 2: round 2's `panel board --hide` left 8 doors on no port, and the finding named ACP-1-02 on the ground floor while ACP-P1-02 in the same closet C-12 held none |
| E1's board words on another make's panel | **Changed as printed: library E1 names the input boards its contacts land on** (AMAG M2150-AC8/4 or AC24/4, LenelS2 LNL-1100-S3, i-PRO MC-MR16IN-S3); on AMAG the resistor words become the maker's own | 550 Madison SEC-J pages land contacts on M2150-AC8/4 and AC24/4 inputs; AMAG M2150 US datasheet Feb 2026 p.8 gives 2, 3 or 4 state supervision and no resistor values |
| AMAG "No subpanels" fix | **Changed: on a blank Model the fix says to type the Model too** (`--model AMAG --controller none`); clearing the field alone gave it Plot's pick, a Mercury LP1502 | Job 04 round 3 rough edge 3 |
| Floor relays for G1 cabs on AMAG | **Added: one AMAG M2150-ELEV elevator controller for up to four cabs in a closet**, bought under Head End and listed by `panel show` | AMAG "Symmetry multiNODE 2150 Elevator Controller" data sheet ((c) 2022): one, two or four cabs (64, 32 or 16 floors), one Form C relay per secured floor, on the cab or in the machine room. 550 Madison: ACP-ELEV-05-01 and ACP-ELEV-38-01 "M2150-ELEV, Relay Boards 1 & 2", ACP-ELEV-38-02 "M2150-ELEV-EXT" |
| The subpanel BOM row's part number (LNL-1320-S3) | **Not changed: blocked by a merged test.** test/kal612-fixes-94.test.ts finds the row by Part Number "LNL-1320-S3". The part number is LenelS2's right order code for the Series 3 dual reader board (LNL-1320-S3 data sheet); the row's words say it is a subpanel enclosure | Job 02 round 3 bug 3 |

### Owner's calls (fixes 99)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Mercury and Lenel G1 relay boards | The G1 detail says one relay a floor on the panel's relay board (MR16OUT, LNL-1200); Plot adds none by itself on Mercury, only by `panel board --add` or `bom add` | Not built here: no Mercury job in the evidence counts the boards. AMAG gets M2150-ELEV (above) |
| How many floors a cab serves | 550 Madison G1: ELV-W3 8 conductors (4 floors), ELV-C1 16, ELV-F1 32 (16 floors); Plot has no floor count per cab | 16 floors a cab, so four cabs to one M2150-ELEV |

## KAL-612 fixes 100 (blind test set 6, round 3: cameras and cable)

| Rule | Plot | Evidence |
| --- | --- | --- |
| A backbone between floors whose plans line up | **Changed: across the floor plus the rise** when the two plans stack, or are pages of one size scaled within a tenth of each other (each scaled by its own measured length). Plans that do not line up keep the rise alone (bughunt 17, Trenton job 172) | Battery Parking Garage (set 6 job 01, round 3 bug 1): levels 3 and 4, both snapped to 1" = 40'-0", measured 7% apart, so IDF 7 (level 3 east) to IDF 8 (level 4 west), about 200 ft apart, printed 44 ft; it now prints 314 ft |
| The fiber chain's links | **Changed: each closet links to the nearest closet already on the chain** (a tree, not one path), by measured legs first; a rise-only guess only when nothing measured reaches a closet. `riser show` gives `links` | EDC SE-201.00: two IDFs a level, each chained to the one below, grade's IDF ADD-2 to the MDF, 500 LF for 14 IDFs. Round 3 job 01's chain zigzagged (IDF 6 to IDF 8 to IDF 7); now the west and east columns each run up, with one leg across |
| A camera covering a must-see place | **Changed: a camera whose view Plot knows counts when its view takes in the name, or when it hangs within 2 ft of it** (VERY_NEAR_FT). A camera with no known lens keeps the 15 ft rule. A camera within 15 ft whose view misses gives the `device aim` line | Galaxy (job 03) round 2: four lobby cameras aimed away stood 2.4 to 4.8 ft from "LOBBY"; Plot's prompt to turn them was right, and fixes 95's 15 ft rule dropped it. 550 Madison (job 04) B10 hangs stair cameras on the name (0.0 and 0.1 ft), B04's lobby camera 1.6 ft off. 2 ft: an egress stair of two 44 in. flights (IBC 1011.2) is about 8 ft across, so a camera within 2 ft of its middle stands inside it |
| A camera moved to another Typical | **Changed: takes the Typical's camera**; a typed Model of another camera is cleared and the reply says so; a `--model` in the same command stands | 550 Madison round 3 gap 4: C-1-04 moved to R28 (FA1105 on FA54) kept "Axis M3045-V" |
| Hand-holes and trench at a pole on a roof or parking deck | **Changed: none.** `pathway gc` asks hand-holes only for poles on grade; a deck pole's camera cable adds the climb only, not 2 x 2 ft of trench and the 10 ft hand-hole loop | Battery Parking Garage SE-115 (EDC p10): "Cameras to be mounted to existing light poles, conduit for cabling to be interconnected"; the pole-mount dome detail (p14) runs 3/4" flexible Sealtight to the camera; no hand-hole in the set |
| CAT6 a camera (job 01: 113 ft against 61) | **Not changed** (10 ft slack a run) | Measured on round 3's plan: the drawn home runs average 101 ft a camera, square across to the camera's own closet 88 ft, straight 70 ft. Each camera runs to its nearest IDF; the excess is the drawn trunks (each zigzags through every camera on it, about 13 ft a camera over square) and the layout (125 cameras against 98; spots 70 ft from their IDF in a straight line). EDC's 6,000 LF of CAT6 against 5,500 LF of conduit is about 5 ft a camera over the conduit; Plot's 10 ft slack is BICSI's 3 m. The roof pole fix above takes 14 ft off each of 4 roof cameras |

### Owner's calls (fixes 100)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Lobby cameras near a generic name ("ELEV. LOBBY") whose view misses it | 550 Madison B07: cameras whose Location says Mid-Rise and Hi-Rise Elevator Lobby stand 11 and 13 ft from the name, facing straight away. Galaxy round 2: the same case was a camera aimed the wrong way | Listed, with the `device aim` line and "if it is that place's camera"; 550 Madison B01 to B03 "STAIR D" (a Stair B door camera 6.5 to 9.5 ft off, facing away) are listed the same way |
| A backbone between plans that do not line up | Job 01 bug 1 asks the length be called unknown; bughunt 17 and Trenton keep the rise alone on the Cable Schedule | The Cable Schedule keeps the rise alone (BB-03 IDF 3 to IDF 1 still prints 44 ft); only the fiber chain treats the leg as unknown |

### KAL-612 fixes 101 (blind test set 6, round 3)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Commands printed in hints | **Changed: a job, closet or room name with a space or a shell sign goes in double quotes** (network cable hint, gear recorder note, gateway closet hints). A plain name stays bare | Job 03 bug 3: `plot cable edit Galaxy L345 A1 --by others` failed when pasted |
| A typed reader model on a Typical whose reader row names no maker | **Changed: "HID Signo 40" buys Manufacturer HID, Part Number Signo 40; "Signo 20" alone reads HID too** | Job 02 bug 4 (56 doors printed TBD). HID Signo Reader Install Guide PLT-03704 Rev. A.4 (component-primer.md) |
| Title of a wall page with no rack | **Changed only for closets typed `--network others`: "Wall Layouts"**. A rack-less page on Plot's default keeps "Wall Layouts and Rack Elevations" | Galaxy SE-006 Package 1, SEC-G01-P1 and SEC-G02-P1 "Security Wallfield Layouts", no rack. Merged tests pin the old title on other rack-less pages (test/wall-fields.test.ts "opens with the Enclosure Schedule on G01...", test/shared-schedule-sheets.test.ts, test/recipes-reconcile.test.ts): owner's call |
| Intercom Schedule rows | **Changed: a door whose own Typical draws a door station (B12 IX-DA, A41 IX-DV) gets a row, "Door station", with its data run's closet, switch port, cable tag and model**, once the schedule holds an intercom station | 550 Madison submittal p.53 (SEC-K01): 4 masters (IX-MV) and 4 substations (IX-DA) at doors D-SC1-10B, Valet C-11, D-01A-07A, D-01-05C |
| Patch panels and cable managers in a closet on the owner's network (job 04 bug 6) | **Not changed: they follow the cable, not the closet** (coordinator's ruling, 2026-11-26, settles the split). Bought while the contractor pulls the CAT6; none once every data cable homed there is by others, as Plot already did. A new test pins it | Off: Schneider 550 Madison p.27 and Galaxy SEC-G01/G02, where network cable is by others (Galaxy Package 2 p.4 Note 1). On: set 1 Bellmawr, owner's network but EDC's new CAT6 (its replay keeps 10 patch panels and 12 cable managers). On job 04 the task says "we run CAT6 to their patch panels", so its panels stay until A1 is marked by others |

## KAL-612 fixes 102 (blind test set 6, round 4: floors and backbone)

| Rule | Plot | Evidence |
| --- | --- | --- |
| Plans of one building at two scales | **Changed: the designer pins a spot shared by both plans (`sheet line-up`), and Plot lines them up in real feet, each plan at its own scale.** A pin also carries through plans of other floors that already stack on either one. With no pin Plot measures as before (plans line up only when their pages stack, within a tenth) | Battery Parking Garage (set 6 job 01, round 4 bug 1): grade and level 1 at 1" = 30'-0", levels 2 to the roof at 1" = 40'-0", one column grid on every level (the job's plans, SE-108 to SE-115). Pinned at column 1/M (B03 and B04), IDF 5 links to IDF 3 below it, 62 ft, and the chain drops from 2,332 ft to 1,880 ft (the tester's estimate: about 1,900). Plot does not guess the pin: the original garage (SE-100) and the addition (SE-108) share no grid, so IDF 2 to the MDF keeps its typed length |
| Typed lengths in the fiber chain | **Changed: measured legs first, then typed, then the rise-only guess**; a typed link is marked `typed: true` and the hint says so | Round 4 bug 1: the typed home run IDF 5 to MDF (484 ft) beat the closet one floor down. EDC SE-201.00 chains each IDF to the one below it |
| A backbone with no length Plot can trust | **Changed: named in the `riser backbone edit` reply, and at Issue and `job check`**, as "has no length" (no plan shows both closets, as before) or the new "counts only the rise between floors" (both closets have a tag, their floors' plans don't line up). Only where both closets have their own tag: a closet with no tag keeps its other prompts | Round 4 bug 2: `--length none` on IDF 2 to MDF printed a blank Cable Schedule length and the tester saw no warning; IDF 5 to MDF printed 28 ft, the rise alone, for a run of about 480 ft. Bellmawr (set 1 job 02) and Red Bank (set 5 job 01) replay unchanged |
| CAT6 a camera (job 01: 112 ft against 61) | **Not changed** (each run is its drawn or estimated route plus 10 ft slack) | EDC's internal estimate (Battery Parking Garage, p12, item 5 CAT6): "CAT6E (50 LF x No. of Cameras) 5,000 LF", bid at 6,000 LF (p7); conduit the same way, "3/4" RGS Conduit ( ~50 LF x No. of Cameras)" (p11). That is a flat bid allowance per camera before any route is drawn, set by EDC's 14 IDFs spread so every camera sits near one; it is not a measured length. Plot measures the routes the designer draws: round 3's drawn home runs average 101 ft a camera (fixes 100), from the tester's 125 cameras and trunks that pass every camera on them. A 50 ft cap would print false lengths on jobs where the closets stand farther away. Owner's call below |

### Owner's calls (fixes 102)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A flat CAT6 allowance per camera at bid time | EDC's Battery Parking Garage estimate buys 50 LF a camera (p12) and bids 6,000 LF for 98 cameras; Plot's Cable Schedule measures each run (job 01: 112 ft a camera from the tester's drawn trunks) | Measured runs. A bid allowance belongs in Plot Nightly's labor estimate if the owner wants it, not in the Cable Schedule |
| Floor to floor height in a parking garage | EDC's estimate assumes "25 LF Height between Levels and ~100 LF to MDF" for fiber (p11); Plot's riser counts 14 ft a floor (FLOOR_TO_FLOOR_FT) | 14 ft kept: one estimate's allowance, not a measured floor height |

## KAL-612 fixes 103 (blind test set 6 round 4: labor, Plot Nightly)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| AMAG M2150-ELEV elevator controller (job 04 bug 2) | **Changed: one I/O board row (V2.1.3 C31, 2 h) for each G1 cab the controller serves**, on the panel that buys it, with a note | EDC's only elevator head-end line: OWNCS V2.1.3 priced its one elevator's MR16OUT relay board on C31 (B31 = 1); the cab reader keeps M26 and M27. Schneider 550 Madison hangs about one relay board a cab (ACP-ELEV-05-01 "Relay Boards 1 & 2", ACP-ELEV-38-01 and -38-02 EXT, for 3 cabs; task-full.md). Fix 98 priced the hand-added OC4/8 a cab the same way. 550 Madison: +6 h |
| A reader door whose Typical draws an intercom door station (job 03 bug 2) | **Changed: the reader takes Reader Type INTERCOM (2 h, not 0.25 h) and the station's CAT 6A run (C34, 1.5 h) when EDC pulls it**, as an intercom whose Door field names the reader door already did | Norwood calculator, Door Type 1: Reader Status NEW 1.25 h, Reader Type INTERCOM 2 h. Galaxy L345 CR-3-02 and CR-3-24 on A49 (2N IP Verso): +3.5 h (A1 by others, so no run). 550 Madison's 4 IX-DV doors (CR-P2-04, CR-P1-03, CR-1-02, CR-1-08) take it too: +13 h |
| Mercury rows on a Lenel or AMAG job (job 02 rough edge 2) | **Changed: worded by the panel family, same hours**: "Controller, Lenel, up to 8 doors", "System set-up, AMAG". The Trove rows are by doors (V2.1.3 B26 to B29 "2 Door" to "16 Door Trove"), so the words give doors. A Mercury job keeps its words | Galaxy C2 and C1 read "Controller, Mercury 1502 with up to 7 sub boards" and "System set-up, Mercury" on LNL boards |
| Video cabling minimum with all camera cable by others (job 03 bug 3) | **Not changed: the $1,400 stays** | EDC's i-PRO 3.4 calculator (Drinq Linq): Labor Calculator C24 = IF($G$22<$E$24,$E$24,$G$22), E24 = IF((C6+C7)<5,1400,2800), no test of the runs; Drinq Linq had every input at 0 and still bought Parts Calculator J59 "Prof Services - Cabling Parts & Labor" $1,400, whose words (F59) read "Cabling, Camera Install & Positioning" |

### Owner's calls (fixes 103)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Elevator controller: hours by cab or by controller | OWNCS: one elevator, one relay board, 2 h. One M2150-ELEV runs up to 4 cabs, so a controller-wide 2 h would price 3 cabs at 2 h; Schneider's 550 Madison has about 4 relay boards for 3 cabs | One I/O board row a cab (at least one a controller) |
| Cabling minimum when another trade pulls every camera cable | The calculator's minimum has no test of the runs, and its line also covers camera install and positioning (F59). Against: the tester reads it as a cable floor, and no EDC job shows it with all cable by others | Kept; the owner may drop it with `labor set <job> --rate ipro.cabling.min --dollars 0` |

### KAL-612 fixes 104 (blind test set 6, round 4)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Where an AMAG M2150-ELEV hangs | **Changed: its own 20 x 20 x 6.8 in enclosure beside its panel, in the panel's closet, tagged per floor (ACP-ELEV-P1-01), with an Enclosure Schedule row.** `panel set --elevator-room` moves it to a closet or to a room with no wall layout | Schneider 550 Madison ACP-ELEV pages: SEC-G01 p.22, G03 p.24, G04 p.25 (20"x20"x6.8" enclosures beside the ACPs in the closets). Job 04 round 4 bug 2 |
| OC4/8 boards added by hand where an ELEV now buys the floor relays | **Changed: a "Floor relays bought twice" finding with `plot override clear <job> panel/board/<id>/added`.** Never removed on its own: the board may serve other relays | Job 04 round 4: the round 3 file's hand-added OC4/8 boards beside fixes 99's ELEV |
| A turnstile bank on the BOM | **Changed: master pedestal with its lane controller per lane, one end pedestal a bank, one power supply for two masters, the desk push button controller (all by the turnstile maker), and a 16C#22 control cable and a 3C#12 power cable to each master** | Schneider 550 Madison SEC-T01 p.73: PED 1 to 5 Master, PED 6 end, three supplies "(PED 1 and 2)", "(PED 3 and 4)", "(PED 5)", "(5) 16C#22", "Power Cable for PED (Max 75 feet), 3C#12". Job 04 round 4 gap 7 |
| The owner's rack nobody picked | **Changed: one plain "Rack (by others)" line, no maker or model**, for a closet on the owner's network with rack auto. A picked size or typed model still prints | Galaxy (job 02) round 4 rough 3: an EWR-12-17SD and an SRW18USDP "(by others)" for two closets whose Schneider wall layouts (SEC-G01/G02 Package 1) draw no rack |
| Patch panels where the owner has them | **Changed: `closet wall <closet>\|all --patch-panels others` writes "PP (By Others)", and `job check` gives the command as a hint.** Fixes 101's ruling stands: they follow the cable until he marks them | 550 Madison task "we run CAT6 to their patch panels"; Schneider p.27 buys none. Bellmawr (set 1) keeps its panels, so a hint, not a default |
| Library A50 and D4 | **Added.** A50: a strike door with an Aiphone IX-DA whose door release runs on E1 to a supervised panel input. D4: a long range reader opening an existing gate or overhead door operator on D1, no lock | 550 Madison SEC-K01 p.53 and the p.55 door schedule (IX-DA at strike doors); SEC-L09 p.63 (I1, ramp gate operator by others) |

### Owner's calls (fixes 104)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The turnstile "RS-232/422 link" to the first pedestal | The tester's note names one; Schneider's T01 (p.73) and T04 draw only the 16C#22 control cable from the desk controller to each master | The 16C#22 control cable to each master, as Schneider draws it; no RS-232/422 row |
| D4's long range reader model | The maker's long range reader data sheet could not be fetched (blocked download); 550 Madison names no model on L09 | "Long range card reader, OSDP (the job picks the model)": the BOM asks for the model rather than guess one |

### KAL-612 fixes 105 (blind test set 6, round 5)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Locks furnished by the door supplier, job wide | **Added: `job locks <job> others` marks every door Typical's lock, strike, maglock, exit device and power transfer by others, now and as each library Typical comes in; the BOM and labor drop them. `typical` puts the library's own back.** A job with no setting is unchanged; `job check` gives the command as a hint when one door Typical's lock is by others and another's is bought | Galaxy (job 03) round 5 bug 1: A2 (library A49) bought an HES 1006 strike allowance and labor priced "Lock: recessed strike" while A1's lock and the task say locks by the door supplier. 550 Madison (job 04) round 5 rough 3: library A50 did the same; the tester marked it by others with a wiring edit. Library A1 already draws its lock by others |
| A by-others row's words | **Changed: no "(allowance)"** (it printed "(allowance) (by others)"), and words that name their product print the maker and model once ("Electric Strike, fail secure" / HES / "1006-630 or equal") | Job 04 round 5 rough 3 |
| A hand-added Other Items line Plot now buys | **Added: "Turnstiles bought twice" (beside Type T1 lanes) and "Elevator controller bought twice" (beside an M2150-ELEV) at Issue, with the `plot bom remove` line.** Never removed on its own | Job 04 round 5 rough 4: the round 1 line "Optical turnstile, 5 lanes (6 pedestals)" beside fixes 104's bank (SEC-T01 p.73). Worded as fixes 104's "Floor relays bought twice" |
| Where a G1 cab's floor select cable ends | **Changed: on its M2150-ELEV's floor relays ("Red: Cab 1 floor relay NO, Black: Cab 1 floor relay C"), in the room it hangs in.** In a room named by `--elevator-room`, 10 ft from the elevator contractor's interface panel beside it | AMAG elevator controller data sheet (AMAG-5013): "one relay for each floor to be secured". Schneider 550 Madison SEC-I14 p.41 (ACP-ELEV-38-01 points list: Relay Boards 1 and 2, one floor per relay); SEC-C01 p.17 (EMR SC2-18: the ELEV and the "Elevator Demarcation Panel (By Others)" in one room, joined by "C1, 2C per floor") |
| How an ELEV joins the system | **Added: its own A1 to the network switch in the closet it hangs in** (Cable Schedule group "Elevator Controllers", bought with the job's A1) | AMAG data sheet: "NIC plug-in module to connect via a TCP/IP network". SEC-C01 p.17: the EMR's elevator panel has its own A1 to the Network Switch |
| An ELEV hung in a closet with its own panel | **Changed: it takes that closet's tag (ACP-ELEV-R-01), Panel Type and drawing** | Job 04 round 5 bug 1: after `--elevator-room 38-04` it kept ACP-ELEV-P1-01 and the P1 panel's type |

### Owner's calls (fixes 105)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Where a cab's reader lands | Schneider's SEC-I14 p.41 lands CR-ELV-F1 on the M2150-ELEV's own reader channel; Plot has landed cab readers on the home panel's door ports since fixes 99, and merged tests (fixes 99, 103 labor) count them there | The reader stays on the panel's door port; only the floor select cable moves to the ELEV |
| How ELEVs join the system | AMAG's data sheet offers a TCP/IP NIC or a 20 mA current loop chain from controller to controller; Schneider's riser draws an A1 to the switch | One A1 to the switch for each ELEV |
| Floor select length in the machine room | Schneider draws the C1 between the ELEV and the demarcation panel in one room with no length | A 10 ft estimate (the closet estimate), marked "Estimate" in Pathway |
| A reader that differs from A1's (A49's Schlage MT11 beside an HID Signo) | Galaxy round 5 bug 1 names it with the strike; no rule says which reader a job keeps | Not built: `typical edit` swaps it by hand. The lock half is fixed |

## KAL-612 fixes 106 (blind test set 6, round 5: turned plans, the pin check, CAT6 a camera)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Plans drawn turned against each other | **Changed: `sheet line-up` takes `--at` and `--to-at` twice (two spots both plans show, at least 10 ft apart, fix the turn and the scale together) or one spot and `--turn` (degrees clockwise).** One spot keeps fixes 102's map exactly (scale only, no turn); the reply gives the turn found, and warns when the two spots stand more than a tenth farther apart on one plan than on the other at the plans' scales | Battery Parking Garage: the original garage SE-100 (grid A to E across the page) and the addition SE-108 (grid 1 to 12 across) are drawn turned against each other; SE-100's key map draws the original garage tilted against the addition, and SE-110 draws the original garage's south wall level where SE-100 draws it about 9° off. Round 5 limit 1: one pin can't turn a plan, so the designer typed 400 ft for IDF 2 to MDF. On the round 5 file, a two-spot pin of the original garage's two columns on SE-110 against grid 7 C and D on SE-100 gives 9° clockwise and warns 50 ft against 65 ft, so that pick is not a sure match: the check works as meant |
| Where a pinned closet lands | **Added: the `sheet line-up` reply's `lands`**: each closet tag on either plan, where that spot falls on the other plan (Viewport inches), the closet nearest there and how many feet off, and `offPlan` when it falls off the page | Round 5 limit 2: the designer rendered the PDFs and worked the pin's Viewport inches out by hand. On the round 5 file the B04 to B03 pin lands IDF 5 14 ft from IDF 3, the closet below it, and IDF 4 off level 1's plan, flagged `offPlan` for the designer to judge |
| The hint for a backbone no plan measures | **Changed: says a pin needs a spot both plans show, and two spots when one plan is drawn turned**, in the `riser backbone edit` reply ("has no length" only), at Issue and `job check`, and in the fiber chain hint. The rise-only wording in the edit reply stays as fixes 102 pinned it (test/kal612-fixes-102.test.ts line 169 pins the whole string) | Round 5: the hint offered `sheet line-up ... B02 --at x,y --to B01` for two plans that share no spot; a pin there puts IDF 2 in the wrong place |
| CAT6 a camera (job 01: 112 ft against 61), looked at again | **Not changed** (a drawn run follows its drawn route from the point nearest the Device; an estimate goes straight to the nearest home run, then along it; 10 ft slack) | See below |

### Why the CAT6 length model stays (fixes 106)

The question was whether a camera's run should ride the drawn trunk only as far as its own drop point and then go straight, since the round 5 trunks zigzag through every camera on them and each run is measured along them on its own.

- **The real layout measures longer than the bid, not shorter.** The engineer's own drawings (Battery Parking Garage, SE-110 to SE-115, PDF p5 to p10) keep the camera and IDF layers. Measured off those layers at the plans' scale (about 20.5 ft an inch: the tester's 216 ft dimension, and 9 ft stalls), the 72 cameras on levels 2 to the roof sit on average 126 ft square across (94 ft straight) from the nearer of the level's two IDFs, before any slack. The bid's 6,000 LF (61 ft a camera) is the estimate's "CAT6E (50 LF x No. of Cameras) 5,000 LF" (Internal Estimate p12) plus a margin, set before any route was drawn, as its conduit is "~50 LF x No. of Cameras" (p11). It is not a take-off of a route.
- **No EDC or Schneider set prints a measured run length.** EDC buys cable by runs and reels: Battery Parking Garage 50 LF a camera; Hillsdale 3 x 1000 ft for 12 cameras (Verkada calculator 3.7); Red Bank 3 x 1000 ft for 8; Kuhl and Del Campo by run count (i-PRO calculator B8 "How many CAT6 cable runs"); Trenton's copper calculator takes a "best guess for average distance per wallplate" (200 ft) times the runs. Schneider's shop drawings (Rock Center SE-011 Rev2, 550 Madison, Galaxy, Columbia Site O) draw no route and print no length. So there is no real cable schedule to match a measuring rule against.
- **The one EDC drawing with routes agrees with Plot's model.** Hillsdale (set 2 job 06, EDC design p1) draws a 2.5 in trunk with junction boxes and 1.5 in branches to each pole: a pole's cable takes its branch to the trunk, then the trunk home. Plot measures a camera off a drawn route the same way: straight to the route's nearest point, then along it. A run never visits another camera unless the route the designer drew does.
- **A route drawn through every camera is a conduit through every camera's box, and the cable in it follows it.** `pathway gc` counts that conduit along the same lines: 5,488 ft on the round 5 file against the bid's 5,500 LF. Cutting each run short of the drawn conduit would print runs no installer can pull.
- **The zigzag is small.** On the round 5 file the 124 drawn cameras average 101 ft along their routes, 88 ft square across to the end of their own route, and 70 ft straight. Even dropping every bend would take about 13 ft a camera (1,630 ft) off 14,117 ft. The rest is the layout: 125 cameras against 98, 15 IDFs placed by the tester, and the garage's length.

Measured with one-off scripts kept out of the repo: Plot's own `routeLengthIn` and `squareAcross` over the round 5 PLT, and PyMuPDF on the answer drawings' "S-Security Devices" and "Z-VIDE-EQPM" layers.

### Owner's calls (fixes 106)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A pin's two spots disagree with the plans' scales | The spots are what the designer saw on both pages; a scale picked by eye on a page with no dimensions can be off as much (set 6 job 01: grade drawn at a guessed 1" = 30'-0") | The spots win, with a warning naming both distances |

### KAL-612 fixes 107 (blind test set 6, round 5: camera counts by room)

`camera coverage` with no `--area` lists under `rooms` the rooms that take a count by their size (src/document/camera-room-rules.ts). A suggestion only: Plot places nothing.

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Corridor | **One camera for each 50 ft of its length, one at least, aimed down it** | Schneider Galaxy office floors (job 03): SEC-B01W-P2 (p6) about 700 ft of corridor, 14 corridor cameras; SEC-B03E-P2 (p11) about 350 ft, 6; camera schedule p32 to p36, 69 corridor cameras. Axis corridor format (9:16): a 1080p dome at a 40° view holds Observe (62 px/m, IEC 62676-4) to about 78 ft and Recognize (125) to about 39 ft |
| Studio | **One camera for each 1,000 sq ft, one at least** | Schneider Galaxy cellar (job 02, p4, p5, schedule p18 to p19): Studio A about 6,700 sq ft 7 cameras, B 6,800 7, C 7,700 8, X and Y about 2,250 each 2 each. Job 03: studios of 600 to 900 sq ft one each |
| Rack room (CER, data center, server room) | **A camera at each end of each aisle, an aisle each 7 ft along its long side** | TIA-942 hot and cold aisles (4 ft cold, 3 ft hot) between rows of 42 in. cabinets: 7 ft a row. Job 03 3W.CER (p6): 58 pendant cameras in two rows on its long walls over about 195 ft (29 aisles); 3E.CER (p7) 22. Closets (MDF, IDF, TR) are left out: no set read puts a camera in one |
| Lockers | **One camera, at the lockers or at the door of a room where people change** | Job 02 (p7): one in each of three locker rooms; job 03: one a floor. Job 02's changing and dressing rooms (p4) have none |
| Open parking deck (on a garage's Sheet) | **One 360 camera for each 8,000 sq ft, over the drive aisles; domes at the stairs, ramps, elevators and ways in**. A plan with no words shows no deck: the reply says to outline one | MTA Battery Parking Garage (job 01, SE-110 to SE-114, p5 to p9): 8 i-PRO 360s on each deck of levels 2 to 6; level 2 measures about 60,000 sq ft by its stalls (8 ft 6 in. by 18 ft) and 72,000 by the test's grid scale, so 7,500 to 9,000 sq ft a 360 |
| A room read only from the plan's words | **Listed when no camera stands near its name (25 ft for a corridor, 15 ft else) or sees it; one with a camera near goes under `toOutline`, with the `paging room` step that outlines it for a count** | Plot reads no walls off a PDF: casting rays from the room's name to the drawn lines on job 03's plan hit the room tag's own box, door swings and hatching (tried, dropped) |

### Owner's calls (fixes 107)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Studio density | Job 02's five TV studios land on one per 1,000 sq ft; job 03's Studio 4E (about 3,600 sq ft, p11) has 2, one per 1,800 | One per 1,000 sq ft: five studios against one. Studio 4E reads 4 where Schneider hung 2 |
| Deck size per 360 | Job 01's plans print no scale; its stalls give about 7,500 sq ft a 360, the test's grid scale 9,000 | 8,000, within one camera either way on job 01's decks |

### KAL-612 fixes 108 (blind test set 6, round 6: camera room polish)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Outlining a room for a camera count | **`camera room` outlines a Location and replies in camera words (kind, takes, has); `paging room` stays for speakers. Either one, run again with a name the Sheet has, redraws that room under the same id (a high mark stays)** | Plot's model of a room is one Location (Zone) whichever system counts it (CONTEXT.md). Job 01, 02 and 04 testers read `speakersItTakes` on jobs with no paging; job 03 got two rooms named 3W.CER, both counted |
| A 360 camera | **One lens that sees 300° or more, or heads that do together (four 100° heads); the deck's camera name is the job's multisensor with the most heads before a fisheye** | Job 01: the roof's four-head WV-S8544Ls counted as domes, so the roof asked 4 more. The engineer's 360 is the four-head WV-S8544LG (SE-000 legend, bid sheet: 45) |
| Deck rule's reach | **Covered decks only. A deck at grade or on the roof (by its name, else the Sheet's floor, name or title) gets a hint and no count** | Job 01 asked 73 360s against 45. The design: 8 a deck on levels 2 to 6 (SE-110 to SE-114, p5 to p9); the open roof (SE-115, p10) hangs its cameras on the existing light poles (note on the plan; 4 pole domes, stair domes and 3 360s at the stair, elevator and ramp ends over about 74,000 sq ft); grade (SE-100 p2, SE-108 p3) hangs domes on columns and at the ways in and booths. On job 01's round 6 outlines the rule now asks 9 a level on 2 to 6 and 3 on level 1: 48 against 45 |
| Domes the deck rule makes extra | **Named under `extraDomes`: a non-360 camera inside a covered deck's outline whose Location or a plan word within 15 ft does not put it at a stair, ramp, elevator, way in, booth or lobby. Plot names them and takes none off** | The design puts domes only at those places on levels 2 to 6 and 360s over the aisles (SE-110 to SE-114). Round 5's level 2 lists 6 such domes; the tester took 46 off by hand across the garage |
| A camera on an outline's edge | **Counts within 1 ft outside the outline (about a partition's thickness)** | Job 03: C-4-11 and C-4-15 stood 0.02 in outside the corridors they watch |
| A view through walls nobody traced | **With no traced Walls a view counts for a corridor's name only from within 50 ft (one corridor spacing), and never for lockers (their camera must stand within 15 ft); studios and rack rooms keep any view** | Job 02: corridor and lobby cameras 22 to 24 ft away "saw" both LOCKERS words; Schneider hangs one camera in each locker room (SEC-N01/N02 p18 to p19) |
| A plan word for a room you outlined | **Inside or within 1 ft of the outline, or naming it ("CORRIDOR A  C-06" on a leader line, "EXISTING CORR. B", "STUDIO A -"), is that room; a one-room name outlined only on another Sheet of the same floor is that Sheet's** | Job 04 Cellar B03 (CORRIDOR A, CORR. B on leader lines); job 02 B01 (STUDIO A, B, C past the match line); job 02 B04 (CORRIDOR 0.02 in outside its outline) |
| The plan's own match line | **Read from a pair of "Match Line" labels within 1.5 in of each other: the line runs between them, along them. Words past it drop off, as past a match line you drew; a lone label reads none** | Schneider labels both sides: "Match Line (SEC-B01W)" and "(SEC-B01E)" (job 02 B01, B02). A lone label says too little about where its line runs |
| A room of the floor below, drawn open to below | **A one-room name whose number starts with another floor's number and a letter ("STUDIO 4E" on level 5's plan) is left off when the job has that floor's Sheet** | Job 03 B05, B06 print level 4's studios (4D to 4I) open to below. Schneider numbers every room by its floor (p6 to p11). It drew those studios' cameras on the level 5 plans, so either floor can carry them: a camera near the name on level 5 still covers it |
| View cones past a match line | **Cut at the Sheet's match lines (drawn ones and the plan's labeled pairs), on the desk and in print. A plain crop still does not cut a cone over a line drawing** | Job 02 B02: studio cones ran past the match line into the blank margin. The hub's Clifton B02 ruling (no flat cut at a crop with nothing to explain it) stands: the match line explains this cut |

Checked, no change:
- **Deck names print faint.** A room name prints in Schneider's arch gray (#999999) at 10 pt on Arch D, 4.6 pt on an 11x17 set, like every room name Plot prints (print-arch-ink.ts ARCH_ROOM_PT, over the 4.5 pt issue check). Darker or larger would change every room name on every set: an owner's call, left as is.
- **Ground floor lobby, facade and security desk (job 04).** 550 Madison's ground floor (SEC-B04, camera schedule SEC-N01) carries 41 cameras: a "Perimeter Envelope" ring of exterior domes and four-head multisensors on each face (N, NE, E, NW, SW), 3 pinholes and 2 door-top cameras at the lobby desk, turnstile lane cameras and cab cameras. Turnstiles, lobbies and ways in are already `mustSee`. No second EDC or Schneider set read so far, nor a maker's guide, sets a facade spacing or a desk count: Galaxy's reception (job 03, schedule p32 to p36) has no desk camera, and an interior plan does not mark the street frontage a facade ring follows. One job is not a rule, so Plot adds none.

### Owner's calls (fixes 108)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A covered deck with few cameras | Job 01's level 1 (SE-109, p4) is a covered deck with one 360, at its elevator; levels 2 to 6 carry 8 each | Count it like levels 2 to 6 (3 on level 1's outline): five decks against one |
| Room name gray on the plan | The tester found the deck names faint; Schneider prints room names in the same gray | Keep the gray |

### KAL-612 fixes 109 (blind test set 6, round 6: ELEV page, turnstile bank cables, IE 4000 supplies)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Elevator controller's CAT 6 page | **The plan its closet sits on (its tag's plan, else the one plan of its floor), once `panel set --elevator-room` names the room**; beside its panel, its panel's page as before | Job 04 round 6 rough 3: ACP-ELEV-R-01 in IDF R (38-04, roof, B12) printed B03, the Cellar plan of its panel ACP-P1-01 |
| Turnstile bank cables | **A "Turnstile Bank" group on the Cable Schedule for 2 or more lanes on a Sheet: each master pedestal's 16C#22 control cable from the desk push button controller (measured to the nearest desk station), its 3C#12 power cable from a supply shared by two masters (in the panel's closet only when the lane's run is 75 ft or less, else "within 75 ft, verify in field"), and the maker's 12C#24, 2C#18, 4C#22 interconnect to the next pedestal (by turnstile maker, 1 1/4 in. conduit)**. A lone lane is unchanged | Job 04 SEC-T01 (p73): "Cables to Master PED 1" and "2-5" tables, "Turnstile Control Cable, Push Button Controller, 16C#22", "Power Cable for PED (Max 75 feet), Turnstile Power Supply, 3C#12", "Manufacturer Supplied Cables, Adjacent Turnstiles, 12C#24, 2C#18, 4C#22", "Manufacturer recommends 1 1/4" Conduit for interconnect cables"; SEC-T04 (p76) "To Desktop Pushbutton Controller at Lobby Desk, 16C#22AWG" on each lane's Gunnebo DTC card |
| A serial link from the panel to the first pedestal | **None added** | SEC-T01 and T04 (p73, p76) run no RS-485 or RS-232 line to a pedestal: the panel reaches each lane by its reader cables, the valid relay pairs, the fire alarm pair and the general alarm input (T1's own cables). The Gunnebo interface module's RS-232/RS-485 ports are unused there |
| Turnstile wiring pages | **Unchanged: one T1 page** | Schneider's five turnstile pages (p73 to p77) are one bank system diagram (T01), entry and exit typicals (T02, T03) and two panel termination pages (T04, T05), not a page a lane. Plot's T1 covers T02 to T04 on one page; the bank diagram is left open |
| DIN-rail supply for a Cisco IE 4000 | **Each IE 4000 in an outdoor enclosure takes its own Cisco DIN-rail supply, PWR-IE240W-PCAC-L for up to 240 W of load (40 W itself plus its cameras' port watts), else PWR-IE480W-PCAC-L; a supply after the first takes his model on the first**. Other switches keep POE360s by port watts | Cisco IE 4000 data sheet c78-733058 (catalog.ts IE4000): 9.6 to 60 VDC in, fed from the PWR-IE240W-PCAC-L or PWR-IE480W-PCAC-L, 40 W itself. Job 01 round 6 bug 4: 15 supplies for 23 switches, Plot's watts count (one POE360 for up to 360 W) gave the second switch none; the round 1 hand-set supplies only changed the model |
| Lobby security desk elevation | **Left open** | Job 04 SEC-G05 (p26): plan and elevation of the lobby desk with 3 workstations, an IX-MV, the Gunnebo 5-lane push button controller, visitor scanner and printer, monitors, a 269R panic button. Plot's only desk view (av-wall-desk.ts) is one button under a desk top; Plot places none of the workstations, so no detail model fits |

### Owner's calls (fixes 109)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| One DIN supply a switch, or one for two | The IE 4000 data sheet names a supply for the switch; one 480 W supply could feed two lightly loaded switches' DC inputs | One a switch: each switch keeps its power if the other's supply fails |
| Where the turnstile supplies stand | Job 04 draws them in the Cellar Security Room with the panels, yet its lanes measure 115 to 130 ft to their panel's closet against the maker's 75 ft | The panel's closet when the run is 75 ft or less, else near the bank, verify in field |

### KAL-612 fixes 110 (blind test set 6, round 7: deck pendant, one room count, walls and crops, turnstile codes, crop units, speed)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A multi-sensor on a covered deck | **A WV-S8544L placed with no `--typical` inside an outlined covered parking deck, its Location naming no pole, wall, column, corner or parapet, takes R29: the camera on i-PRO's WV-QCL101-W pipe mount, a 1.5 in. pipe cut to length on site, and the WV-QSR503F1-W bracket, captioned "Pendant Mounted - Under Deck"**. The Block's own default stays R3, so a camera on a pole, wall or column, at grade or on the roof keeps it | Job 01 (MTA Battery Parking Garage), EDC detail C-1, p14: the 360 camera hangs from the concrete deck between the beams, "CUT PIPE TO DESIRED LENGTH", the lens "NOT LOWER THAN THE CONCRETE BEAMS". i-PRO's WV-S8544L page (read 2026-12-01) lists WV-QCL101-W (ceiling pipe mount) and WV-QSR503F1-W (bracket with a 1-1/2 in. ANSI female thread). Round 7: R3's 20 ft pole climb ran five CAT 6 runs past 295 ft on decks with no pole |
| Which cameras are a room's | **One rule for `camera room` and `camera coverage`: a camera inside the outline, or whose Location is the room's name; a camera within 1 ft outside counts unless a traced Wall stands between it and the room or its Location names another room**. With no traced Walls, the edge rule is as before | Job 02 round 7: Corridor C2R28 had 2 cameras by its Location in coverage and fewer in `camera room`. Job 03 round 7: C-4-19 ("Vestibule 04R24", 0.68 ft outside) counted for STUDIO 4D; job 02 C1N08 (locker room) stood past the wall |
| A plan word's camera | **A camera within 15 ft (25 ft for a corridor) counts for a room the plan names only with no traced Wall between them** | Job 02 round 7 gap: LOCKERS counted the corridor camera through its wall |
| Cones at a crop | **Cones stop at a plan's crop edge that stands within 1 in of the Viewport frame, as at match lines**; an edge farther in keeps them, as before | Job 03 round 7: B03's top crop stands 0.35 in under the frame and C-4-01's and C-4-03's cones ran up past the plan into the margin |
| Turnstile cable codes | **The control cable is D5 (22AWG – 16C) and the power cable F2 (12AWG – 3C), from Plot's library list when the job does not have them; the BOM buys their footage under Cables** (runs, feet, order length), not as TBD parts. A job that uses D5 or F2 for another cable keeps its own, and the rows print no code | Job 04 SEC-T01 (p73): "Turnstile Control Cable ... 16C#22", "Power Cable for PED (Max 75 feet) ... 3C#12". Round 7: the BOM listed both as qty-only TBD rows. D5 and F2 were free in EDC's list (cable-types.ts) |
| Where a turnstile supply stands | **The lane's closet when the run is 75 ft or less; else at the desk whose push button controller the control cable runs to, when that desk is within 75 ft; else "within 75 ft, verify in field"** | SEC-T01 (p73): the desk controller runs on a 24 VDC plug-in supply, so the desk has 120 VAC. Gunnebo SpeedStile FP operating manual: mains to the master unit, "three core, earthed", a breaker and a lockable disconnect upstream, the cable by the client. Job 04: lanes 115 to 130 ft from the closet, the lobby desk 35 to 50 ft |
| The elevator controller's Location | **The closet with its room, "IDF R (38-04)", as the closet column and the other rows print it** | Job 04 round 7: ACP-ELEV-R-01 printed "IDF R" alone |
| `page render` crop units | **`--crop` stays paper inches, and the help says so; `--viewport-crop` takes Viewport inches (11x17: 0.25 in + inches × 11/24; Arch D twice that)** | Job 02 round 7: a crop copied from Device spots "ran off the paper" on the 17 x 11 page |
| `job check` and `job issue` speed | **The panel layout is worked out once for the job, not once for each schedule's watched copy, when the `plot` command asks no later question; repeat marks of one plan cell are skipped when notes find their corner. Output byte for byte the same** | Job 04 profile: panelJob 30 times, 2.0 s of CPU, now 0.5 s; markSegment 1.6 s, now 1.0 s. The set schedules are still worked out twice, once as the job opens and once for the settled set: the job's Sections differ between the two (its detail and riser pages are added after), so sharing them needs proof that no schedule reads those pages |

### Owner's calls (fixes 110)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Which pipe mount under a deck | i-PRO lists both the WV-QCL101-W ceiling pipe mount and the WV-QCL501-W for the S8544L; EDC's C-1 names neither, only a pipe cut to length | WV-QCL101-W, the plain ceiling mount with the threaded bracket i-PRO pairs it with |
| The deck pendant indoors only | A covered deck is open-sided and damp; the WV-S8544L is an outdoor camera either way, and EDC's C-1 draws the same hang on every covered level | Every covered deck, any level that is not grade or roof |
| Where the turnstile supplies stand | Schneider draws them in the Cellar Security Room with the panels (SEC-T01), past the maker's 75 ft; the desk is in reach and has power | The desk when the closet is out of reach and the desk is within 75 ft |
| A Legend row for D5 and F2 | The Legend lists the job's own codes; D5 and F2 come from the library and are not yet in the job's list, so the Legend leaves them out | Left open: add them to the job's list when a bank is placed, in a later fix |

### KAL-612 fixes 111 (blind test set 7, round 1: makers and panels)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Software House iSTAR | **`panel set --model "iSTAR Ultra SE"` (G2, Ultra) draws a GCM and one ACM for each eight readers in the maker's kit, USTAR008-SE or USTAR016-SE; more than 16 readers take another panel. The BOM buys the kit once, never its boards. Locks take an Altronix lock supply; the kit's own supply runs the boards and readers, held to the 4.5 A a fully loaded unit draws** | Yonkers School 35 SE-300 to SE-302 (p12 to p14): "iSTAR Ultra SE & SPS-9900/UIB, 16 doors" in each closet. iSTAR Ultra SE installation guide: 8 readers an ACM, no lock power, GCM 12 VDC 1.5 A minimum, 4.5 A fully loaded; order codes USTAR008-SE, USTAR016-SE |
| Avigilon cameras | **Library Typicals for the nine models the St. Joseph bid names, each with lens data; a wall multisensor buys its arm and pendant adapter** | St. Joseph spec, unit prices p6 to p8 (CM1 to CM9); T401 legend; Avigilon H6A, H5A, H5DH and H5A multisensor data sheets |
| LifeSafety power | **Altronix stays the default; `panel set <ACP> --power lifesafety`, or `all` for the job, hangs the LifeSafety FPO supplies in an E8M2** | Galaxy levels 9 to 11 (Schneider), p14 to p21: FPO150 and FPO250 in E8M3 enclosures. EDC's jobs: Altronix (Isaiah, 2026-10-02) |
| A composite cable bought as its parts | **A composite Cable Type (L) with no maker and no part of its own is bought as its parts, each by its own maker and part** | St. Joseph T401 (p29) names a Belden cable for each door function: 5500UE DPS, 5302UE REX, 5304FE reader, 5300UE lock, 5541FE RS-485 |

### Owner's calls (fixes 111)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| One Lenel controller a floor, a subpanel in the floor's other closet | Galaxy (Schneider) runs floors 9 and 10 that way (subpanels P54, P57, P80 on RS-485, SEC-I04 p25), but gives 10E its own controller P78 and 11E its own; the set 6 Galaxy job has a controller in each enclosure | No bulk rule. `panel set <job> ACP-9-02 --model Lenel --controller ACP-9-01` makes the other closet's ACP a subpanel, with its RS-485 run on the riser |
| The LifeSafety parts in each enclosure | Galaxy hangs an E8M3 with FPO150 and FPO250, two M8, two M8P and an NLX network module (NL4 on the small DSNY01); Plot's LifeSafety pick draws the E8M2 with FPO250-M8 and FPO150-D8P, as EDC first chose it | Kept as is; the M8P boards and the NLX module are not drawn |
| Duress buttons on a Lenel input board | Galaxy lands duress buttons DB-IN1 to DB-IN4 on LNL-1100s (p23, p24); Plot has no Typical for a duress button on an access panel input | Left open: contact-only doors already land on LNL-1100s |
| Closet wire trough | Yonkers SE-300 notes 3 and 4 say to furnish a 6 x 6 x 48 in. and a 4 x 4 x 60 in. trough with screw covers (NEMA 1); Plot draws the trough on the wall layout and does not buy it | Not bought; add it with `bom add` until the owner rules |
| The iSTAR lock supply | Yonkers hangs the SPS-9900/UIB lock supply; Plot hangs its Altronix lock supply | Altronix, Plot's default lock supply |
| The H5A multisensor's dome cover and surface adapter | The H5A multisensor data sheet sells the camera alone, with the H5AMH-DO-COVR1 cover and H5AMH-AD-DOME1 adapter apart; the drawing does not show them, and keyed extras past the drawing wait on the owner (outdoor-run-key-extras, as Q18's SJBOX) | Not bought; add them with `bom add` |
| UPS | Yonkers puts the UPS in the electrical contractor's rack, not EDC's | No UPS bought for it |

## KAL-612 fixes 112 (blind test set 7, round 1: owner furnished and by others)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| An owner-furnished Device with no Typical (a master station placed as a desk station) | **Changed: listed "(owner furnished, install only)", not bought** | Job 02 gap 6: DS-1-01 status owner still printed "Aiphone IX-MV7-W, 1" as a purchase |
| Who furnishes the devices on the whole job | **Added: `job furnish <job> owner`.** Every New Device turns owner furnished, now and when placed later. Each one's Typical parts are the owner's, except boxes, conduit, wire and door hardware; an owner panel's boards, supplies and batteries are by others; a Typical's junction box by others is bought | Yonkers spec 28 00 00, 1.01 b: the owner furnishes "cameras, card readers, controllers, goosenecks, power supplies, door contacts, motion detectors and others"; 1.01 b.1: the contractor furnishes "all wire, conduit, supporting devices, boxes, connections, stub ups and rough in". Job 02's commands took 10 `gear set --by others` and 10 `typical edit --patch` lines to get there |
| One Device marked owner, with no job setting | Unchanged: the owner hands over that unit and its own maker's accessories; the contractor buys its other parts and a new lock supply beside an owner's panel | Paramus gap 4 (the camera's mounts), Clifton hub job 124 gap 3, South River hub job 116 gap 2. Yonkers is a different scope (install only), so it is a job setting, not a change to this rule |
| The owner's network gear in a new closet whose panels are by others | **Changed: "Owner's PoE switch", "Owner's rack PDU", "Owner's UPS", and the BOM's "the owner's PoE switch".** An existing closet (wall or rack marked existing) keeps "Owner's existing ..., field verify" | Job 01: six new telecom rooms on levels 9 to 11, "switches by others" (Schneider SE-014 Package 4, p.4 Note 1). `closet wall all --patch-panels others` wrote "PP (By Others)", which made Plot draw the owner's existing rack |
| Patch panels in a closet on the owner's network | **Changed: none bought when more than half the closet's new data drops serve owner-furnished Devices.** `--patch-panels edc` buys them again; the contractor's own Devices still buy them | On: set 1 Bellmawr, EDC's Verkada cameras on its own panels beside "PoE Switch (By Others)" (replay unchanged). Off: job 04 St. Joseph HS, owner procures most cameras (general note 4) and T405 (p.33) terminates on "existing patch panel by owner"; job 02 Yonkers, the contractor punches down to "the patch panel designated" (1.01 b.1) |

### Owner's calls (fixes 112)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| How many owner-furnished drops make the closet the owner's panels | Job 04 is about 95% owner cameras (its contractor-bought note 5 cameras land on the same owner panels); Bellmawr has none; no job shows a half-and-half closet | More than half the closet's new data drops |
| An owner-furnished row's words | Plot's Typical rows say "(owner furnished, EDC installs)"; words the app shows never name a customer | New rows say "(owner furnished, install only)"; the old Typical rows are left as tests pin them |
| A camera mount from another maker on an install-only job | Yonkers says the contractor furnishes "supporting devices"; Paramus had EDC buy the mounts of an owner's camera | The owner's, with the camera (as its own maker's are); only boxes, conduit and wire stay bought |

### KAL-612 fixes 113 (blind test set 7, round 1: labor, Plot Nightly)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Intrusion labor | **Each motion sensor or contact on an alarm panel is the access calculator's monitor-only point: 0.25 h, new wiring 2 h and its distance; a wireless one 0.25 h plus 0.33 h at the head end. Each expander or hub 2.5 h, each RS-485 bus run to an expander, keypad or siren 2 h, the keypad the reader rows (new 1.25 h, keypad 0.25 h), the panel 1.75 h and its CAT 6 1.5 h, set-up $75 a sensor** (`ac.alarm.*`, system Intrusion) | EDC prices alarms on its access LaborCalc: Mountainside's bw-alarms and df-alarms (41 and 61 points as "Door Type 4 MONITOR ONLY", hubs on "Number of Wireless PIMS/GWEs", hubs plus siren strobes on "Shielded Runs"); Clifton's "AC+Alarms V1.3" (five QC11-W as Door Type 4, DPI only); South River ES V1.3 LaborCalc H1 to H11, the DPI column's defaults (EXISTING, MONITOR ONLY 0.25, NEW WIRING 2, Normal 0.5); OWNCS V2.1.3 Labor Database CONFIG.PER_DPI $75 (Verkada), HEADEND.PIMS_GWE 2.5 h "Headend install only", WIRING.SHIELDED 2 h. Set 7 job 02: 64 MS, 9 SS, KP, BP and 11 BE under No rate |
| A lock-only door | **A door whose Typical draws a lock and no reader (A46), or an old door kept whole and tied to a new board (`--keep all`), takes its side (interior, exterior, marked exit) and counts as a door for the head end and set-up, not as monitor only** | South River's Door Type 3 takeover doors: EXISTING, EXTERIOR, lock N/A, REUSE WIRING; V2.1.3 J22 calls MONITOR ONLY the "sensor-only / ajar" point. Set 7 job 03 (kept EAC2 doors) and job 04 (AC2) priced them at 0.25 h monitor only. Set 6 job 04's ten stair doors on A3 move the same way |
| A lock-only door beside a reader door | **A Device on a contact Block whose own Typical draws a lock and a contact and no reader is its own door when the reader door beside it draws its own lock or contact** | Set 7 job 04 bug 3: D-1-05 (A46) was priced as part of the reader door next to it |
| A generic lock's row | **A lock part named only "Electric Lock" reads its Typical row: a strike there takes the strike rows (recessed unless rim or surface)** | Set 7 job 04: A3's row "Von Duprin, Electric Strike or Electric Retractor, 6000 Series" (T402 AC2) took the mortise row, 2 h |
| "Pendant" on a wall arm | **A camera Typical that draws its mounts is a pendant only when a view hangs it on a pipe (or its Location names one); a wall-arm or corner view is a wall camera, indoor or outdoor** | Avigilon and Hanwha call the dome on a wall arm a "pendant" (library Q22, Q23: SBP-300WM, SBP-300KM). Set 7 job 03: 41 wall and corner multi-sensors priced as pipe pendants. Hours are the same 2 h outdoors |
| Camera runs outdoors | **One row, now worded "Camera cable run, indoor or outdoor", 2 h** | CORP PRICE has only "Indoor Cabling Run"; Drinq Linq put all 18 runs on it, its 11 outdoor cameras' too. A separate outdoor row would also break labor-estimate.test.ts, which pins two runs (one outdoor) on `ipro.run` |
| VMS set-up with recorders by others | **No VMS set-up when every recorder is by others or owner-furnished** | Set 7 job 01 (Schneider: recording by others) priced 3 x 8 h. Set 6 jobs 02, 03, 04 drop 24, 48 and 32 h the same way |
| Owner-furnished Devices | **Install hours only: no access set-up (door, sensor, job), no elevator or intercom set-up and test, no VMS or Verkada camera set-up, no alarm set-up for them. Project management, head end and training stay** | Set 7 job 02 spec 28 00 00 1.01 b ("System commissioning, programming, and testing will be performed by owner's representatives") and 1.21 ("Programming ... is by others"); 1.22 still asks 8 h of training |

### Owner's calls (fixes 113)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Who sets up an owner-furnished Device | Job 02's spec: the owner programs. device-status.ts says EDC "mounts, cables and programs" an owner unit (Paramus, where the spec says only that the owner has the cameras) | Install hours only; a job where EDC programs owner units adds set-up with `plot labor set` |
| An alarm keypad's rows | No EDC sheet seen says where Mountainside's keypads went; the access calculator's Reader Type has KEYPAD (0.25) | The reader rows (new, keypad) plus its bus run |
| An alarm panel's row | No calculator row names one; the closet row (C25) is where EDC prices an enclosure and its supply | 1.75 h, and 1.5 h for its CAT 6 |
| Conduit past 2 in. | NECA (Champion Fiberglass, 2022) gives GRC 2-1/2" 15, 3" 20, 3-1/2" 25, 4" 30 man-hours a 100 ft | **Not built:** kal612-fixes-90-labor.test.ts pins a 3" conduit under No rate. Waits on the owner's OK |

### Owner's calls (fixes 114)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The cable an intercom station rides when the cameras ride CAT 5e | Community School 35 (blind test set 7 job 02): the plans tag every door station and master "1/I", the CAT 5e cable I that also serves the cameras (SE-100 p2, SE-000 p1). The same set's legend reads its intercom tag "XX-IC-ZZ 1/A", cable A, CAT 6. Aiphone's IX system runs on CAT 5e or better | The station follows the one indoor CAT cable every camera rides, when someone chose it by hand on a camera; a station on a Typical's CAT 6A or a typed cable keeps its own |
| A path of pins against a page match | St. Joseph High School (blind test set 7 job 04, T106A to T107E): lower floor B and main floor A share a page size and scale but show two parts of the school, and the path through that page match put a closet 380 ft off. Plans of one size and scale that do stack (Battery Parking Garage) still line up by page | A path of pins alone wins; a path that mixes a page match with a pin is used only when no path of pins joins the two plans |
| A page match against a path through someone else's pin | Community School 35 (blind test set 7 job 02, round 2, plans p.1, p.2 and p.6): the main first floor (p.2) stacks on the basement (p.1, the MDF), but the path went to the community wing's basement on p.6, through the pin between the wing's two plans and back to p.1, and the first floor's runs came out about 157 ft long until the designer pinned p.2 to p.1 by hand | Two plans of other floors that stack on their own pages measure by that page match when no path of pins joins them; a path that mixes page matches with a pin is used only when they do not stack (KAL-612 fixes 119) |
| Door tag against room number | Galaxy, 310 Hudson St (blind test set 7 job 01, plans p.3 to p.5): room tags print the name over the number ("THEATRICAL / AV CLOSET / 10N18"), door tags the number alone at the door; 9 of 28 readers placed by number landed on a room tag, up to 1.4 in off, and 10X39, 10J15, 10V09 print only as room numbers | A number with a name on its run, or a name right above it (within two lines, its box over the number), is a room number, never a door's spot; a door that prints only so gets no Device and comes back under `roomNumberOnly` (KAL-612 fixes 119) |

### KAL-612 fixes 115 (blind test set 7, round 1: coverage, bulk edits and small bugs)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A servery's cameras | **One dome for each 250 sq ft, one at least; the words add a wide view camera over each serving counter, which Plot can't see** | Job 01 (Galaxy levels 9 to 11), SEC-B02E p.7 and camera schedule p.27 to p.28: Servery North (about 70 by 28 ft) takes 8 P3245-LV domes plus 8 M3085-V in two rows of 4 along its counters; Servery South (about 34 by 30 ft) takes 4 domes. One dome each 250 to 260 sq ft in both |
| A store's cameras | **One camera for each 150 sq ft, one at least, one at its door, for a store whose name says whose it is (company, gift, school, book store)** | Job 01 p.7: the company store (about 24 by 24 ft) takes 4, C-50 at its door. Blind test 6 job 04 (550 Madison base building): no camera in a tenant's RETAIL, RETAIL NORTH or RETAIL SOUTH |
| A coffee bar's cameras | **2 wide view cameras along its counter** | Job 01 p.7: C-42 and C-49, both M3085-V, over the level 10 coffee bar. Blind test 6 job 03: no camera in the office floors' WORK CAFE |
| A kitchen's cameras | **No count** | Split, below |
| A stacked room name | **COMPANY over STORE, COFFEE over BAR, SERVERY over NORTH read as one name, for these three kinds only** | Job 01's level 10 plan prints each word on its own line |
| A Hanwha SBP mount is no clock | **Sapling's IP clocks are SAP-n and SBP 3xxx; a Hanwha SBP-300WM or SBP-329HM mount no longer reads as a 15.4 W clock** | Job 03 bug 1: the Hanwha SBP-300WM, SBP-329HM and SBP-300KM mounts on its Q cameras read as Sapling clocks, 46.2 W a camera filed under "Clocks (must fix)". Sapling's IP models in Plot's library are SAP-4BS-12R-0 and SBP 3100 |
| An owner's existing switch | **A switch by others in a closet whose wall is the owner's existing one is the owner's switch: no guessed 110 W budget; a new closet's switch by others keeps it** | Job 03 bug 1: owner's existing switches held to the TL-SG1016PE's 110 W. Fixes 73 item 6 keeps the new closet's budget (its test stays as it was) |
| A camera detail's cable label | **At least 4.98 pt, the size EDC's own camera details print it** | Job 03 bug 2: Schneider's traced 550 Madison scenes printed C-yy-zz at 3.88 pt, under job check's 4.5 pt; scenes/col-n1 to col-o2 print 4.98 |
| A51 strike door, no reader | **Contact on L3, Von Duprin 6000 Series strike (12/24 VDC, fail-secure) on L4 from a lock supply output** | St. Joseph Public Schools bid set (job 04 inputs), T402 "Door w/ Electric Strike" and "Door w/ Electric Hardware Riser", AC2; Von Duprin 6000 Series data sheet |
| E4 local door alarm | **A sounder and keyswitch in a 2-gang box at 48 in, the contact wired to its own input, one D2 (8 conductors) to the panel: power, alarm relay, bypass relay, shunt** | Yonkers Community School 35 conformed set (job 02 inputs), SE-705 p.24 "Intelligent Local Door Alarm" and its "D" cable; SE-100 p.2 puts one on each in/out exterior door |

### Owner's calls (fixes 115)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Does a kitchen take a count | Job 01 puts 4 cameras among 9 kitchen areas on level 10 (none in most back of house rooms); blind test 6 job 02 puts none in its KITCHEN; 550 Madison puts one in an existing kitchen | No count: the designer places them |
| The store rule rests on one job | Job 01's company store is the only owner-run store in the sets read | One per 150 sq ft; revisit when a second job shows one |
| The coffee bar rule rests on one job | Job 01 hangs 2 wide view cameras; the office floors' work cafes take none | 2 at a coffee bar named so; a work cafe or pantry takes none |

### KAL-612 fixes 116 (blind test set 7, round 2: panels and power)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| An FPO250-M8's lock outputs | **Two M8 boards of 8 outputs each, PDB1 and PDB2: lock 9 lands on PDB2 Output 1, never "Output 9"; the Distribution table has one row a board** | Galaxy levels 9 to 11 (Schneider), J04 p26: "F10-PDB1, F10-PDB2" under each FPO250; H01 to H08 each enclosure "FPO150/250-2M82M8PNLXE8M3", two M8 boards. Blind test 7 job 01 printed outputs 1 to 16 on one M8 |
| An E8M2 with more than six boards | **Six boards on the main backplate, the rest on the door backplate, drawn on the Door view; the band and battery words shrink to fit** | LifeSafety E8M mounting guide as summed up in docs/reference/products/panel-layouts.md (six board spaces over the band and batteries); Galaxy SEC-H03 p16 "Unified Enclosure w/door backplate". Blind test 7 job 01 H05 drew boards G and H over the Low Voltage band and batteries |
| An iSTAR closet past 16 readers | **A blank-Model ACP in the same closet as an iSTAR panel hangs another kit of the same model, and the doors past 16 move to it, those named to the full one too. The No port fix says so** | Yonkers School 35 SE-300 p12: the MDF hangs two "16 DOOR iSTAR" kits side by side; iSTAR Ultra SE installation guide: 16 readers a kit at most (two ACMs) |
| An iSTAR door alarm or monitor point | **Lands on I/8 inputs (8 a module) and an R/8 relay (8 a module) in a box beside the kit, not on a reader port: E4's Alarm and Bypass on two inputs, its Shunt on a relay, its power from the lock supply; E1's contact on one input. The modules print in the Door Alarm Interface box and on the typical's terminations** | Yonkers SE-705 p24 "Intelligent Local Door Alarm": ALARM and BYPASS to iSTAR inputs, SHUNT/SILENCE from an iSTAR relay, power from lock power; the same page draws Software House I8 and R8 modules in the iLDA termination box, fed RS-485 from the ACM, with boxes 1 and 2 mounted per SE-300. Blind test 7 job 02 printed "Not landed" for every E4 |
| iSTAR labor (Nightly) | **Each kit takes the Trove rows by the readers its ACMs run (8 an ACM, the GCM none); each I/8 and R/8 takes the I/O board row** | No EDC calculator prices iSTAR; AMAG takes the same rows (fixes 93). Blind test 7 job 02 listed 8 GCMs and 12 ACMs under No rate |

### Owner's calls (fixes 116)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| E8M2 slots | A web summary of the E8M data sheet says "(8) slots"; Plot's panel-layouts note and Galaxy's drawings show six over the band, with two more on the door backplate | Six on the main backplate, two on the door |
| iSTAR on the Trove rows | EDC's calculator has rows for Mercury and none for iSTAR; AMAG already rides the Trove rows (fixes 93) | The Trove rows by reader count, the I/O row for each module, until EDC sets iSTAR rates |
| A UPS in each closet | Yonkers' spec is silent, and SE-300 to SE-302 put the UPS in the electrical contractor's network rack; fixes 111 already chose no UPS, and the existing rack's by-others row is blocked on a merged test | No UPS part added |
| A NetLink schedule (Galaxy J04) | Schneider prints the PDB names and the NLX network module's notes on J04; Plot prints the Supply and Distribution tables on H01 (now with PDB1 and PDB2) and does not draw the NLX module (fixes 111 owner's call) | Not built: it needs the NLX module first |

### KAL-612 fixes 118 (blind test set 7, round 2: camera coverage)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A corridor's length with no outline | **Measured off the plan's own lines: from each CORRIDOR word Plot walks the strip between the two walls it finds (3.5 to 14 ft apart) both ways, past door gaps of 4 ft or less, round up to 4 corners, and stops where the strip opens into a room. A corridor named twice counts its feet once. One camera each 50 ft, as before** | Job 01 (Galaxy levels 9 to 11): every corridor asked for an outline by hand (plot-result-2 gaps.md row 3, score.md item 6). Schneider's SEC-B02E to SEC-B03E (p.5 to p.9) hang 34 corridor domes; Plot now gives 28 off the lines with no outline. Job 04 (St. Joseph High School) T106A: about 2,600 ft of corridor. The 50 ft rule is unchanged (fixes 107) |
| Cameras on the floor's other Sheets | **A camera on a Sheet of the same floor and Building that is lined up with this one (`sheet line-up`) counts at its spot on this plan; any other camera on that floor lends its Location** | Job 04, T106B to T107E (B03 to B06): coverage asked for cameras at VESTIBULE D214 and D215 on B03 that B05's C-2-50 and C-2-51 ("Vestibule D214", "Vestibule D215") cover, and the like on B04 to B06 |
| A room matched by its number | **A camera whose Location names the number printed under a room's name (CORRIDOR over E101; "Corridor E101") covers that room** | Job 04 T106A: C-1-39 "Corridor E101" sits in CORRIDOR E101, and coverage still asked for one there (plot-result-2 gaps.md) |
| A multisensor where corridors meet | **Where named corridors meet, 3 ways or more, coverage lists the spot under `crossings` with a multisensor of 3 or 4 heads, on a job that already hangs a multisensor; a spot with one within 10 ft is left out. A measured corridor also offers a dual head camera at one for each 100 ft (`or`)** | Job 03 (St. Joseph Elementary and Middle) T101 and job 04 T106A, p.22: CM3 dual heads along the corridors (36 on job 04), CM5 3-heads at each T, CM7 4-heads at each crossing |

### Owner's calls (fixes 118)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Corridor density | Job 01: Schneider hangs 4 domes in the level 9 west and east corridors where 50 ft spacing gives 8 each, and 8 in level 11 west where the plan names no corridor at all (Plot gives none there). Level 10 is close (Plot 10, Schneider 13) | One camera each 50 ft, as fixes 107 set; a corridor the plan does not name still needs an outline |
| A dome or a dual head down a corridor | Schneider's office floors (job 01, blind test 6 job 03) hang domes down every corridor and at its crossings; the engineer's school design (jobs 03, 04) hangs dual heads, 3-heads and 4-heads | The dome stays the camera named; a dual head (`or`) and the crossings' multisensor are offered beside it only on a job that already hangs a multisensor |
| A wide view camera count over a servery's counters | Job 01 Servery North (about 2,000 sq ft, two serving lines) hangs 8 M3085-V in two rows of 4 over its counters; Servery South (about 1,000 sq ft) hangs none. No other job read has a servery (blind test 6 jobs 01 to 04 none). Plot can't see a counter on the plan | **Not built:** one room with counters and one without is too little for a count. The servery keeps one dome each 250 sq ft and its words still say to add a wide view camera over each serving counter; revisit when a second job shows one |

### KAL-612 fixes 120 (blind test set 7, round 2: Typicals)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A52 intercom door with a mortise lock | **A48's door (reader, electrified mortise lock with built-in REX through a transfer hinge, contact, operator, push buttons) plus an Aiphone IX-DA whose door release runs on E1 to a supervised panel input** | Job 02 (Community School 35) conformed set: SE-100 p2 (video door stations at both main entry vestibules), SE-704 p23 detail A03 ("Schlage - Electrified L Series") and A06 ("ITG to program for door unlock event"), SE-703 p20 ("Single door with contact, card reader, electric mortise lock & built in RTE") |
| DSC wired alarm, I18 to I23 | **HS2128 panel, HSM2108 expanders on Corbus, HS2LCD keypad, Bosch ISC-PDL1-W18G motion on its own zone, 5.6k EOL on every zone; `job alarm <job> dsc` picks it** | Job 02 SE-300 p12 ("DSC - 128 Zone Panel, P/N HS2128E", "HS2LCD"), SE-705A p25 (each closet's "Zone Expander 9-16", 5.6K EOL, "Terminate unused zones with 5.6K EOL resistor", the ISC-PDL1-W18G detail). Facts: docs/reference/products/dsc.md |
| Avigilon ceiling multisensors | **R46 (15.0C-H5A-3MH) and R47 (20C-H5A-4MH), surface on a ceiling, a cone a head** | Job 04 (St. Joseph HS) gaps: interior multisensors on ceilings. Avigilon H5A multisensor data sheets |
| `typical new --from-library` words | **`--subtitle` and other edit words typed beside it land on the copy** | Job 04 bug 2 |
| `typical wiring` notes | **Says notes were edited only when they differ from the file, the Typical before, and the library's own** | Job 04 bug 3 |

### Owner's calls (fixes 120)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Where the intercom's door release comes from on A52 | Job 02 SE-704 p23 takes the release from an Aiphone IXW-MA relay adapter on the station's network. Aiphone's IX-DA has its own dry contact (N/O, COM, N/C, 24 V 0.5 A), and Plot's A50 and B12 already use it | The IX-DA's own contact, as A50 and B12; an IXW-MA is a part you add |
| How many sirens one DSC Bell output takes | HS2128 install guide p5: Bell gives 700 mA. Job 02 does not name a siren or count them a panel | Every siren on the panel's Bell output, with a note (not a fault) past 700 mA that names an HSM2204 or HSM2300 |
| Which siren | Job 02 names no siren model | DSC SD-15W (12 VDC, 404 mA), DSC's own 15 W siren |
| Corbus cable | Job 02 SE-705A p25 prints RED BLK YEL GRN; the cable code is not named | D3, Plot's 4-conductor alarm cable |
| The motion sensor's tamper | Bosch data sheet p3 gives an NC tamper; job 02 SE-705A p25 prints the screws as − + AL ... T T and calls for one zone per sensor | Not wired; one zone per sensor, alarm pair only |

### KAL-612 fixes 121 (blind test set 7, round 3: corridor camera counts)

Measured by reading each real design's camera tags onto the corridors Plot walks off the same plan (tag within half the corridor's width and 4 to 6 ft of its line), every corridor of jobs 01, 03 and 04:

| Job | Named corridor Plot measures | Cameras on it in the design | Heads on it | One a 50 ft asks |
| --- | --- | --- | --- | --- |
| 01 Galaxy (Schneider, SEC-B01W to B03E p.4 to p.9) | about 1,040 ft | about 20 domes | about 20 | 27 |
| 03 St. Joseph ES and MS (engineer, T101 to T105B p.16 to p.21) | about 2,820 ft | about 48 | about 85 | 73 |
| 04 St. Joseph HS (engineer, T106A to T107E p.22 to p.28) | about 2,600 ft | about 35 interior | about 75 | 72 |

| Rule | Plot now | Evidence |
| --- | --- | --- |
| What a measured corridor counts | **Heads, not cameras: each head whose view takes in the corridor's floor 10 ft or more away counts, from a camera on its line, on the stretch another name walked, or within a corridor's width (10 ft at the least) past its end. A camera hung in it counts once at the least, a dual head twice. One camera counts for each corridor its heads face. One head each 50 ft, as before** | Table above: the engineer's designs meet one head each 50 ft (75 and 85 heads where the rule asks 72 and 73) with half as many cameras, dual heads along (CM3) and 3-head and 4-head cameras where corridors meet (CM5, CM7). Schneider's level 9 hangs 3 domes down each core corridor of 100 to 130 ft (C01, C03, C02; C05, C06, C08 on p.4; C09, C11, C12; C13, C15, C16 on p.5), as one a 50 ft asks. Round 3 bugs: jobs 03 and 04 swapped in dual heads and stayed short; job 04's CM7 (C-2-28) at the end of Corridor C214 counted none |
| A camera hung on the corridor's wall | **Within half the measured width and 2 ft of the corridor's line** | Job 04 C-1-52 hangs 4.8 ft off the line of Hallway C181 (7.1 ft wide as read) |
| A stub | **A stretch of its own under 30 ft that opens off another named corridor takes no count** | Job 04: 10 of 12 named stretches of 13 to 29 ft carry no camera (B105 at 13 ft off South Corridor B103, round 3 gaps.md); job 01's 15 and 25 ft ones none; job 03: 3 of 4 under 30 ft none or only a crossing's multisensor |
| One corridor on both halves of a floor | **Counted on the Sheet that measures more of it; while the two are not lined up both rows name the `sheet line-up` step at the name, and once they are, that Sheet counts the other's cameras too. Two plan Sheets of one floor, Building and scale show the same place when 8 or more words that each plan prints once match at one offset, other than the offset at which the pages' own title blocks match** | Job 01: CORRIDOR (09P23) at B01 26.27,13.06 (92 ft) and B02 6.01,12.99 (50 ft) asked 3; the halves share 21 room numbers at -20.27,-0.06 in |
| A callout's title or a note | **No room: a name whose line above or below (or itself) says above, below, beyond, overhead or under, or names a floor (1st FL.); a name whose line under it leads on (TO GYM BLDG); a name with no room number under it within 4 text heights of a callout bubble (W1 over A301)** | Job 02 B01 "1st FL. MAIN / CORRIDOR / ABOVE"; B02 "LINK / CORRIDOR / TO GYM BLDG" over WB/A814 and "MAIN / CORRIDOR" beside W1/A301 (round 3 gaps.md bug 3) |
| Which cameras a row counted | **`counted` on each row, `corridors` lists every measured corridor, short or not** | Job 04 round 3: "D203 and C102 I left alone" for not knowing which cameras counted |

### Owner's calls (fixes 121)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A corridor inside a suite, past its card reader doors | Job 01 level 9: Schneider hangs no camera on the 92 ft corridor at the match line (09P23) or the 66 ft one along the east wellness rooms (4.8 ft wide), each past or between the doors CR-9-06 and CR-9-08 lead to, while the core corridors get 3 each. Blind test 6 job 03 (Schneider's lower office floors) hangs domes down every corridor round its cores | Counted as any corridor; the designer leaves it out. Once lined up, the 09P23 corridor asks 2 where Schneider hangs none |
| Narrow corridors | Job 01: the four named corridors under 5 ft wide (66, 58, 25 and 15 ft) carry no camera; job 04's 63 ft one at 5.4 ft has a fisheye at its vestibule | No width rule: one job, and a width read off the lines can be a foot out |
| Fixes 118's level 9 count | Fixes 118 read 4 domes in each of level 9's corridors; reading the tags onto the plan gives 3 down each of 4 core corridors (12) and 2 in the elevator lobbies, 16 in all as task-full.md says | 12, as above |

### KAL-612 fixes 122 (blind test set 7, round 3: which camera a coverage hint offers)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| The camera named for an indoor place | **The job's camera that hangs inside: one the job hangs inside, else one a job Typical hangs inside, else one Plot's library hangs on a ceiling. A model the job hangs outside counts last. A garage's Sheet keeps the job's first dome.** | St. Joseph bid set T401 camera legend (interior cameras on the ceiling, exterior at 144 in. AFF on the wall); T101 puts CM5 (9.0C-H5A-3MH) and CM3 at corridor crossings, CM1 domes indoors. Job 03 round 3 gaps 1 and 2, job 04 round 3 |
| CM4 indoors | **R48: the 10 MP dual head on the ceiling, as R40 hangs the 6 MP** | Avigilon H5DH data sheet: one housing and one direct surface mount for both models |
| Axis M3085-V | **N55: surface on the ceiling, on Columbia's N2 as N54 hangs the M3045-V; 102° by 55°, 1920 x 1080, PoE Class 2** | Job 01 (Galaxy levels 9 to 11) camera schedule SEC-N01 to N03: ten M3085-V, Indoor, Ceiling, detail N2, over the servery counters and coffee bar. Axis data sheet T10180059 (M32.2) |

### Owner's calls (fixes 122)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A fisheye or a dome at a stair or vestibule | The St. Joseph bid set (pages 16 to 28) hangs 30 CM9 fisheyes: about 11 in vestibules and foyers, about 7 at stairs, the rest in small rooms (nurse, media center), two gyms, a cafeteria and passages. The same pages hang CM1 domes in about 8 vestibules and at many stairs. Schneider's Galaxy floors (job 01, blind test 6 job 03) hang domes at stairs | The dome stays the camera named; a job that hangs a fisheye inside, or holds one on an indoor Typical, also gets `or` with that fisheye at each stair and way in |
| A fisheye in gyms, cafeterias and open rooms | The bid set hangs a few there; Plot has no room rule for a gym or cafeteria yet | No hint there yet |

### KAL-612 fixes 123 (blind test set 7, round 3: access control and power)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A door's in and out readers on iSTAR | **Both readers of a door stay on one kit: a door named to a kit with room for one reader takes its exit reader to the next kit in the closet** | Job 02 (Community School 35) SE-300 p12: two "16 DOOR iSTAR ULTRA SE" kits in the MDF, each door's IN and OUT readers on one kit (SE-702A p18 door details); the door's lock, REX and contact land on the controller that reads it. Round 3 bug 1: C103 and C103 Exit split across ACP-P1-01 and -03 |
| The second M8 on an FPO250-M8 | **FPO250-M8 is the supply and one M8; once a lock lands past output 8, the Distribution table, Components key and BOM add a LifeSafety M8 (8 fused outputs) as its own part** | LifeSafety Power model number decoder (lsp_model_number_decoder.pdf): modules follow the hyphen, "Multiples of the same accessory module are preceded by the quantity", "A quantity of one has no prefix" (FPO250-2M8 is two). M8 data sheet (ds_m8.pdf) ordering: "M8 8 Output, Fused", 6 x 4 x 1.5 in, 3 A. Job 01 (Galaxy) H01 to H08 p14 to p21: two M8 in each enclosure, bought in one unit "FPO150/250-2M82M8PNLXE8M3" |
| A door station Typical's data cable | **When every station on the Typical rides one CAT cable that differs from the Typical's own run, the run, its default cable and its PoE note take that code; the PoE run never prints in the panel's Cables column** | Job 02 SE-000 p1 and SE-100 p2: cable I, "23 AWG / 4 pair CAT5E", for "IP CCTV camera, network", and every intercom tag reads "1/I". Round 3 gap 14: A52 (L02) and H04 printed A1 while the Cable Schedule ran A5. Aiphone IX runs on CAT 5e or better |
| A spare blank ACP in an iSTAR closet | **No kit, no supply, no panel page while no door lands on it; the Blocks row says no kit is bought, and labor asks no hours for it** | Job 02 SE-300 to SE-302: a kit hangs only where doors land (one a closet, two in the MDF). Software House sells the kit by its readers (USTAR008-SE, USTAR016-SE). Round 3: a third MDF ACP came up as an empty USTAR008-SE kit |

### Owner's calls (fixes 123)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Buy the second M8 as a board, or the FPO250-2M8 unit | Galaxy buys both M8s in one unit (FPO150/250-2M82M8PNLXE8M3); LifeSafety sells the M8 by itself (ds_m8.pdf) | Keep the FPO250-M8 row and add an M8 row, so the job's own FPO250-M8 picks and tests stay as they are |
| A PoE note that names CAT words ("CAT6 (A1)") | Only the A52, A50 and B12 notes name the station's run, and they say "on PoE (A1, 802.3af)" | Only a PoE note with no CAT words takes the new code; one that names CAT 6 stays as written |
| A second M8 on an enclosure with 8 locks or fewer | Galaxy H01 to H08 buy the same unit (two M8) in every enclosure, the 3 and 4 door ones too; the drawings land no lock past output 8 there, and the brief asks for the board only where the drawing uses it | The second M8 only once a lock lands past output 8 |

### KAL-612 fixes 125 (blind test set 7, round 4: corridor cameras, kinds, counts and spots)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Dual heads along corridors | **On a job whose cameras include an indoor dual head (hung inside, or on an indoor job Typical), a measured corridor short of heads names the dual head first, with a spot and aim for each down the middle between the cameras kept, and the dome under `or`. A corridor of 50 ft or more whose hung domes a dual head can replace, keeping its count with fewer cameras, gets `swap`. A dome whose Location names a stair, lobby or way in stays.** | On the corridors Plot measures, job 04 (St. Joseph High School, T106A to T107E, pages 22 to 28) hangs 16 CM3 dual heads and 2 CM1 domes; job 03 (T101 to T105B, pages 16 to 21) 18 CM3 and 6 CM1. A corridor of 107 to 158 ft with a crossing camera at its end carries one dual head about its middle (T106A 94 of 107 ft, 76 of 158, 74 of 110; T107B 72 of 129 ft twice; T107E 81 of 161); T105A's 145 and 161 ft corridors carry two. Round 4 kept 26 domes in pairs down job 04's corridors and 3 CM3 against 36: the swaps name 9 there (156 cameras to 147) and 13 on job 03 |
| Short side stretches | **A stretch under 30 ft within 30 ft (wall to wall) of another named corridor is its stub: no count** | Job 03 T105B HALLWAY (19 ft, 21 ft from CORR.), job 04 T106A (29 ft, 4 ft off), job 01 p.7 kitchen corridors 10L08 and 10L04 (25 and 15 ft, 26 and 27 ft off): no camera of their own. The short ones that carry one stand 47 ft (job 04 T107A, a CM9) and 72 ft (job 03 T101, a CM1) from any other |
| Crossing aim | **Each crossing row gives `headsDeg`, a head down each way (a spare head into the widest gap), and `aimDeg`; the hint gives the `device view --heads` step** | Bid T401 and T106A: a CM5 at a T and a CM7 at a crossing look down each corridor. Round 4 job 03 placed crossing cameras unaimed |
| Wide view at the counters | **A servery row and `camera room` give the job's wide view camera under `counters` (one fixed lens 100° or wider, other than the dome, hung inside or on an indoor Typical); a coffee bar names it as its camera** | Job 01 SEC-B02E p.7 and schedule p.27 to p.28: 8 M3085-V over Servery North's counters, 2 over the coffee bar, beside P3245-LV domes |
| Fisheye in vestibules and foyers | **On a job with an indoor fisheye, `mustSee.fisheyeSwaps` names the indoor dome within 7 ft of each vestibule or foyer name, for the fisheye in its place** | Job 03: a CM9 within 7 ft of the name in 7 of 9 vestibules and foyers (B100, A100 twice, D108, Foyer B101, Foyer C100, unit B) |

### Owner's calls (fixes 125)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A fisheye at a stair that has a dome | Job 04 hangs a CM9 at 5 of its lower stairs (T106A, T107A) and a dome, a dual head or nothing at the rest (T107B's upper stairs have none); job 03 hangs CM1 domes at its stairs and no fisheye | No swap at a stair; a bare stair keeps its `or` fisheye (fixes 122) |
| A fisheye in a vestibule in job 04 | Job 04's vestibules mostly carry exterior dual heads at the doors and CM3s in the corridor past them, with a CM9 in one (D294); its domes stand 10 and 11 ft from the D214 and D215 names | Swap only a dome within 7 ft of the name, as job 03's stand |
| Fisheyes in small rooms | Job 04 hangs about 15 of its 30 CM9 in small rooms (instrument storage, conference rooms, concessions, vending, serving, custodial); job 03 in the nurse's room, media center, gym and cafeteria. Plot reads no size for a room named only by the plan's words | No offer in small rooms yet |
| How many heads a corridor takes | The bid's corridors carry a dual head (2 heads) plus crossing cameras, about one head each 50 ft, as Plot counts; T106A's 158 ft corridor carries 3 heads where Plot asks 4 | Keep one head each 50 ft |

### KAL-612 fixes 126 (blind test set 7, round 4: labor words, closet picks, siren load, cables between rooms)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Labor row words for iSTAR kits | **The Trove rows read "Controller, Software House iSTAR, up to 8 (16) readers", same hours** | Software House sells the kit by its readers (USTAR008-SE "8 Readers", USTAR016-SE "16 Readers"); job 02 round 4 rank 7 printed "Mercury 1502 with up to 3 sub boards" on iSTAR kits |
| A keypad on the reader rows | **Still counted there (EDC's calculator: C5 "Reader type: reader or keypad"); the row reads "Keypad, new" when all are keypads, "Reader or keypad, new" when some are** | EDC Access Control Labor Calculator V1.4 LaborCalc C4 and C5. The merged test kal612-fixes-113-labor pins the keypad on `ac.reader.new`, so it keeps that row |
| The alarm bus row's words | **Names the bus each run rides: Corbus (DSC keypads and expanders), Bell output (DSC sirens), RS-485 (Verkada)** | DSC HS2128 install guide pp2-3 (Corbus, Bell); Verkada BP52 install guide pp15-16 (RS-485) |
| The nearest closet past 295 ft | **When the nearest-closet pick for an Ethernet Device is past its 295 ft limit and another closet in the building reaches it, Plot picks the nearest one that does; a typed closet, a floor rule or a drawn home run stays** | Job 04 (St. Joseph HS) round 4 gap 3: C-2-100 measured 515 ft to TC-F and 75 ft to TC-D a floor down; the bid set's "CABLE TO TC-D" zone lines and rounds 3 and 4's hand picks send those cameras to TC-D. TIA-568 90 m permanent link (max-run.ts). Set 1 (02, 01), set 5 (01, 02, 04), set 6 (01 to 04) and set 7 (01, 02, 04) closet picks: none change |
| A run to a closet on another floor, no route drawn | **The shorter of "across to a closet on this plan, then backbone" and "down the riser on the stacked plan"** | Same job 04 gap. Set 6 job 03 (Galaxy levels 3 to 5): 7 level 4 cameras homed to 5W.TR now read "up 1 floor to 5W.TR", 0 to 65 ft shorter (350 to 285 ft on C-4-29), as Schneider's riser SEC-C01 runs each TR's cables up its own riser |
| Sirens past a DSC Bell output | **Type I24, the HSM2204 output module on Corbus with its transformer and battery: sirens past 700 mA land on its O1 and O2, two a module; the note names how many to add; the BOM buys it; labor takes the expander row (2.5 h)** | DSC Power Supply/Four High-Current Output Modules instructions v1.1 (AUX+ "not to exceed 1000 mA", O1 supervised as the Bell output, 1000 Ω EOLR-1); dsc.com HSM2204 page ("500mA @ 12vDC per PGM", 1 A in all). Job 02 round 4 rank 10 |

### Owner's calls (fixes 126)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| RS-485 (G1) and 18/2 lock power (F1) between rooms on Schneider's Galaxy jobs | Job 01's gap read "Schneider runs F1 18/2 lock power from the M8 boards and G1 RS-485 between TRs". Schneider's own pages say otherwise: G1 and F1 appear only in the cable legend (SEC-A02-P4 p2; set 6 job 02 SEC-A02-P1 p2, job 03 SEC-A02-P2 p4). F1 is in door type N only ("L1, L2, L3, L4, F1 ... Door with Request to Exit PIR": the PIR's power), and the lock rides L4 (16 or 14 AWG). The risers (SEC-C01-P4 p10, SEC-C01-P1 p8) draw only A1 per TR and the door cables, no cable between TRs; each enclosure has its own NLX network module (SEC-J05, J04 p26) | No new cable between rooms. A door with a PIR REX on its own 18/2 is a door Typical's cable, not a riser cable; left for a later fix |
| The keypad's own labor row | A row of its own would read cleaner; the merged fixes 113 test pins the keypad on the reader row | Keep the row, change its words |

### KAL-612 fixes 127 (blind test 8 job 01: an analog head end kept, a Bogen amp added, volume controls, clocks)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Speakers chain on every zone | **A zone no amplifier lists chains its speakers too: one run from the head end (or the zone's volume control) to the first speaker, then speaker to speaker. The Cable Schedule, the BOM's wire and labor follow** | Job 01 round 1 gave all 127 speaker and VC runs their own home run, 22,202 ft of U5 (13,720 ft chained). The loop rule itself is the one zones on an amplifier already took (EDC's V11 and V20 loop from the device before; Bogen's speaker line wiring, library V9) |
| The owner's head end kept | **A PA marked existing, or an existing amplifier of no model Plot knows, runs one line to each zone it lists: no channels warning, no Nyquist controller hours, no UTI1 beside it** | Job 01 spec 27 51 16.10 3.02 G: field wiring lands on 66 blocks beside the rack, "labeled to indicate final architectural room number"; plans E5.01 to E5.03 extend the existing Bogen Multicom 2000 room by room (48 room zones on PA-1-01 in round 1) |
| Volume control Block | **`device add --block "volume control"` makes VC on V9 (Bogen speaker line attenuator: 70 V in, speakers out, common); a VC takes its zone's line first and its speakers loop after it; `--model AT10A` buys the AT10A** | Job 01 E5.01 to E5.03: about 17 Bogen AT10A and AT35A in offices, cafeterias, library and gym side, legend "VOLUME CONTROL ATTENUATOR FOR PUBLIC ADDRESS SPEAKER(S)". Kent Place (ClickUp rebuild 08): Bogen's own plan sets 11 AT10A |
| A volume control's home run words | **"25 V Zone Output" on a 25 V zone, from the zone's line voltage, not the Typical's "70 V Zone Output"** | Job 01 round 1 gap: every VC row read 70 V on 25 V zones (spec J.2 taps at 25 V lines) |
| A typed amplifier model | **A typed model with a number in it that Plot has no figures for is its own amplifier ("Bogen M300"): no Nyquist parts from the Typical, no NQ-C4000CCLX licence, no LENSNQ2USHELF; a typed maker other than Nyquist (Bogen, Multicom, Quantum, Rauland, Telecenter, Dukane, Valcom) is no Nyquist head end** | Job 01 round 1 typed "Bogen M300" and still bought the Nyquist licence and shelf until `typical swap-part` |
| A legend with both speaker kinds | **A plan legend listing a 2x2 lay-in speaker and a round ceiling speaker, with no room's ceiling words, keeps every new speaker round (V11) and says to type `--ceilingType "2x2 grid"` per room. A plan whose own room words name a grid, or a legend with the lay-in speaker alone, reads as before** | Job 01 E5.01 schedule box: "RECESSED LAY-IN 2X2 PUBLIC ADDRESS DROP-IN CEILING SPEAKER", "MODEL #CSD2X2" and "RECESSED CEILING MOUNTED PUBLIC ADDRESS SPEAKER"; no ceiling plan in the set. Round 1 made all 118 speakers 2x2; the engineer's answer uses CSD2X2 in suspended ceilings and round recessed speakers elsewhere |

### Owner's calls (fixes 127)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A new amplifier beside the owner's analog head end | An analog school intercom's page and program amplifiers feed its station switching, one port a room, so the amplifier's own outputs are not the zones; a new Nyquist amp's outputs are its zones (Bogen NQ-A manual, fixes 43) | A new amp of no model Plot knows, typed to the closet of the owner's head end, feeds every zone it lists; a Nyquist amp, or one in another closet, keeps its channels |
| Hours for a volume control | No EDC calculator has a row. The LENS tool gives one device on the speaker line (a ceiling speaker, P92) 1 hour | `lens.volume`, 1 hour of the LENS crew |
| Hours for an amplifier on an analog job | EDC's Nyquist calculator prices each amp 1 hour set-up and 1 hour install (C4000 E51:F51, "Analog SB/Matrix Mixer/IO Cont/Amps - Per Device"); the LENS tool has no amp row | `nq.amp`, 2 hours, under whichever paging calculator is on |
| A clock's labor in hours or dollars | The LENS tool prices a wall item $250 (J94:K94); its install crew is $300 an hour (F107) | 5/6 hour of the LENS crew, the same $250, so a company can type its own hours |
| Speaker kind with both kinds in the legend and no ceiling plan | Five school jobs buy 2x2 drop-ins where the plan names no ceiling (fixes 41); this legend names both, so the plan itself says some rooms are not grid | Keep V11 (round, fits either ceiling) and ask for `--ceilingType` per room |

### KAL-612 fixes 129 (blind test set 8, round 1: intercom, door and panel Typicals)

| Rule | Plot's default | Evidence |
| --- | --- | --- |
| Aiphone IX-MV7-HB-L master station | **K3: on its desk stand, on a patch cord from a one-jack outlet beside the desk (as K2), PoE Class 0 4.32 W; a DS Block with that Model takes K3; no Verkada desk station license** | Set 8 job 03 (Harrison Rec Center) security spec item 3 (p.27): "Master Station - IX-MV7-HB-L", "Door Station - IX-DVF", "Relay Module - IXW-MA". Aiphone IX-MV7-HB-L specification (aiphone.com): 802.3af Class 0, 4.32 W, 8-1/16 x 11 x 2-3/16 in, desk stand included |
| Aiphone IXW-MA relay adapter | **A closet wall box (`gear add ... IXW-MA`, tag ICR), PoE, bought on the BOM; added by hand only** | Job 03 SE300 (IXW-MA on a box with a CAT 6 drop) and SE704 A06 (relay output 1, two conductors to the IDF, program Door Unlock). Aiphone IXW-MA sheet: PoE Class 0 6.48 W, 7-1/2 x 9-5/8 x 13/16 in, 10 relays, 4 inputs |
| Grandstream GSC3570 and GDS3710 | **K4: the indoor station on its wall bracket, center 48 in AFF; A53: A41's strike door with the GDS3710, its lock relay (NO2, COM2) to a supervised panel input** | Set 8 job 02 (Washington Irving) spec p.2 item 5 ties the existing Grandstream intercom to the access system for door release; TY001 legend. GSC3570 Quick Installation Guide (wall bracket in the box, J1 COM1 NO1 NC1); GDS371x User Manual (J3 NO2 COM2 NC2 lock relay, 30 VDC 2 A) |
| Lenel intercom door, mortise lock | **A54: Schlage L9092EU-RX through a transfer hinge, HID RPK40 on Wiegand, Aiphone IX-DV output 1 to a panel input** | Set 8 job 04 (DEP Waterfowl) spec 17440 2.08 F, 2.09, 2.14 B (p.62, 65); SC1-100 notes 5 and 18; SC1-104 detail F |
| Mercury door, electrified crash bar | **A55: A28's Von Duprin QEL with RX through an EPT-10, on a Mercury reader port and an Altronix lock supply** | Job 03 SE500 D01 ("electrified crash bar w/built-in REX switch ... to DGP panel"); SE300 (Mercury head end). Von Duprin Electrical Options (24 VDC, 1.0 A inrush) |
| Reader alone; command keypad | **A56: an RPK40 with no door hardware (arm, disarm or time clock); I25: Lenel LNL-CK on RS-485, 12 VDC 175 mA** | Job 04 spec 17440 p.54 (arm and disarm reader), p.64 (LNL-CK). Lenel LNL-CK sheet: 2-wire RS-485 to 4000 ft, 6.75 x 5 x 1 in |
| HID VertX panel | **A V1000 and a V100 for each two doors in an Altronix Trove2V2; a Model naming the V100 alone draws the V100s only, for a V1000 already on site; Altronix lock and board supplies** | Set 8 job 01 (Fox Lane) spec 281500 1.01 A and 1.04 (an R40 and a V100 for each door, tied to an existing server). HID V100 Installation Guide (two doors, or one door in and out; 12-16 VDC, 450 mA with two R40; dry relays 2 A at 30 VDC); V1000 sheet (12-18 VDC, 140 mA); Altronix TV2 (Trove2 backplate for V100 and V1000) |

### Owner's calls (fixes 129)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| One V100 per door, or per two doors | Job 01's spec buys one V100 for each door (281500 1.04). HID's V100 guide says one board runs two sets of door devices | Two doors a V100, as the maker says. `panel board --add V100` buys more by hand |
| The door station on A54 | Job 04's spec names the Aiphone IS-IPDV (2.14 B, p.65); Aiphone discontinued it with no direct replacement (dealer listing, read 2026-12-01) | Aiphone IX-DV, the IP video door station Plot already carries |
| A54's lock on a fire alarm | Job 04's notes say the locks release on a fire alarm; the spec's L9092EU is fail secure (EU: electrically unlocked) | Fail secure: the lock stays locked from outside, and you can always leave from inside. A fail-safe lock is a Typical edit |
| GSC3570 on the wall or a desk | Job 02 names a "Video Intercom Station" and a "Master Station" with no mounting; the GSC3570 ships with a wall bracket, its desk stand is extra | On the wall, on its bracket |
| A license for VertX doors | Job 01 ties the V100s to the district's existing server, already licensed | No software license row for a VertX panel |

### KAL-612 fixes 130 (blind test set 8: camera kinds, panoramic views, outdoor labor)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Axis multi-head cameras | **R50 (P3737-PLE, four heads, 99° to 37° each) and R51 (P4705-PLVE, two heads, 107° to 39° each) on a ceiling. Each head draws its own cone and counts as a head in the coverage hints. The P4705-PLVE was a stitched 180° panorama in Plot; it is two aimed heads** | Job 01 E9.02: 7 P3737-PLE over the cafeterias and commons, 4 P4705-PLVE at corridor corners. Axis datasheets T10191133 (P3737-PLE) and T10178523 (P4705-PLVE, "two varifocal camera heads", each panned and tilted on its own) |
| Pelco Optera 270 | **R52 (IMM12027-1EP on WMVE-SR with IMM-CM on a corner; its IMMBB0-EP back box keyed, not bought) and R53 (IMM12027-1EI in a ceiling or soffit, with IMM-DF5). The lens is one stitched 270° view** | Job 04 spec 16852 2.03 (schedule: 1EI and 1EP, wall corner), 2.04 (270°, WMVE-SR, IMM-DF5); real design SC1-104 detail A (exterior corner mount). Pelco spec sheet C4015 |
| A view angle the lens cannot draw | **`device view` and `act` keep drawing the lens's own angle and now say why (`angleNote`, `notes`): a fixed panorama, a lens range, or Plot's 90° stand-in for a camera with no lens figures** | Job 04 bug 5: a 270° view drew about 90° with no word (the Pelco camera had no lens figures, so it took the stand-in) |
| Outdoor cameras named by the room behind them | **A Location naming the building's face, corner, side, wall or facade reads Outdoor; so does an outdoor Typical whose Location names a room only in brackets ("North wall (Gym)")** | Job 02 TY111A/B, TY113A hang the 360 heads on the building faces; Plot priced C-G-30 to 32 ("Building Face, West (Cafeteria)", "Building Corner, Northwest (Gym)") on the indoor row because "cafeteria" and "gym" are room words |

### Owner's calls (fixes 130)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| IMM-DF5 on a new ceiling camera | The bid names IMM-DF5 for "Ceiling Mounted Cameras" (job 04 spec 16852 2.04 A.5). Pelco's C4015 says the DF5 kit is for an existing indoor DF5 enclosure | R53 buys it, as the bid does. Take the row out of R53 if new work never reuses a DF5 enclosure |
| The 1EP's pendant back box | C4015 sells IMMBB0-EP alone and lists the 1EP as a whole pendant camera (1.7 kg); it does not say in words that the box comes with the camera | Keyed "(included with Camera)", not bought |
| P3737-PLE and Optera sizes | Neither maker prints the size as text (drawings only) | Drawn at the P3727-PLE's and PNM-9080VQ's sizes |

## KAL-612 fixes 131 (blind test set 8: pathways, runs and head end)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A home run to another floor's closet | **Drawn part, feet typed off the Page, Plot's riser and the leg on the closet's floor, each once; `pathway list` shows the parts** | Set 8 job 02 gap 4: the first `--beyond` values took in the riser and Plot added it again. A part of a page holding several plans (A110-AB: sub-basement and basement areas) or another area's page no longer stacks by page spot on the ground floor's page; `sheet line-up` measures it. |
| Pathway by others, `--size none` | **Its conduit leaves labor and the BOM** | Set 8 job 03: the electrician furnishes the conduit; EDC's bid pulls cable only. |
| RGS conduit, pull boxes | **Material on a pathway; BOM in 10 ft lengths plus 3/4" drops to the Devices; pull box 1.25 h** | Set 8 job 04: SC1-101 note 10 (all cabling in RGS, 3/4" to each device, 1" trunks), SC1-100 notes 5 to 9 (pull boxes 1 to 6). NECA Manual of Labor Units 2019-2020 p.197 (12 x 12 x 4 box, 1.25 h). |
| Paige GameChanger | **A10 plenum 258300310, A11 indoor/outdoor 258950306, 656 ft** | Paige GameChanger brochure and the 258300310 sheet (2.5 Gbps and 100 W PoE to 656 ft); set 8 job 02 spec. |
| Existing Mercury panels | **New doors on them take the Mercury set-up and PM rows** | Set 8 job 02 gap 9: 19 doors on two existing LP1502s priced no set-up and no PM. |
| Hoffman A48H36DLP, MaxFit3F8AP | **Enclosure and supply choices** | Set 8 job 04 specs 17420 and 17430; Altronix data sheet DS_MaxFit3F8AP (eFlow6NB, 6 A, ACM8 and PD8UL, 20.5 x 16.5 x 6.25 in.). |

### Owner's calls (fixes 131)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Who furnishes the phone modem | Set 8 job 04 shows a MODEM in the security panel and note 7 has the contractor furnish two POTS lines, but no sheet names a modem model or says who buys it | `MODEM` lands by others; type the model with `gear set` |
| A Sheet's area read from its name | Sheet.wing is the real field, but no command sets it yet; set 8 job 02 names its areas only in the Sheet titles ("Area A", "Area B") | A one-letter "Area X" or "Wing X" in the name counts as the wing for stacking; "Wing 1" does not, since it may name a floor |
| OSDP reader reach (item 8) | HID Signo guide: RS-485 1,640 ft between nodes; Verkada wire guide: power 1,500 ft on 18 AWG. Set 8 job 03 failed a 258 ft OSDP reader on composite L. The merged bughunt-35 test pins "A card reader on 22 AWG stops at 250 ft" for a Mercury reader on L | Not built: waits on the owner, since the merged test pins 250 ft |
| The telephone backboard and the interposing relay (R1) | Set 8 job 04 SC1-103 shows both; neither names a part | Left open: no catalog part |

### KAL-612 fixes 132 (blind test set 8, round 1: bugs)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A large plan PDF | **Decodes with a check that never recurses: a 6 MB PDF places and draws** | Job 04 A1-101 (6.0 MB, about 8 M base64 characters) placed "ok" and drew blank: V8 threw "Maximum call stack size exceeded" on the old regex |
| `swap-part --as` words | **The row drops the old model, the old maker and the old mount words ("surface mount"), keeps the old voltage words; a heading names the new maker; note sentences that name the old model, or the old maker when no other row is that maker, go** | Job 04 Q23 to Pelco and A1's reader (Issue then said "No voltage"); job 03 A41 to IX-DVF (Aiphone sells the IX-DV surface mount and the IX-DVF flush mount); job 02 K2 to Grandstream GSC3570 |
| A Ground Floor cable tag | **CR-D-G-05, as the Device tag prints G; LL, M1 and R likewise** | Job 02 bug B1 printed CR-D-P0.25-05 |
| Riser floor names from the plans | **"Sub-Basement" reads as its own name; two floors of one building never share a name (both keep Plot's)** | Job 02 B01 "Sub-Basement Plan - Area B" (P2) and "Basement Plan" (P1) both printed "Basement" |
| A Lenel E1's Cable Schedule To | **Names the board the contacts land on (LNL-1100-S3), as H01 and the E1 detail do** | Job 04 bug 3 |
| A panel's run on the riser | **A panel with no cable typed takes the one data cable its Cable Schedule row runs (A1), not the closet's most common field code** | Job 04 bug 4: four A7 cameras made C01 label PP to ACP-1-01 "A7" |
| A cable's words on the parts list | **The use prints once when the typed words already open with it** | Job 03 bug 5: "Fiber Optic Backbone, Fiber Optic Backbone, 12 Strand" |

### Owner's calls (fixes 132)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A new job's paper | The code (model.ts `printPaper: "ansiB"`), `job issue --help`, the 2026-10-02 and 2026-10-04 rulings ("11x17 for the whole set"; "Lay every page out for 11x17 at Schneider's sizes") and EDC's and Schneider's shop drawing sets say 11x17. The engineers' bid sets in set 8 are larger: job 02's TY sheets 30 x 42 in, job 03's SE sheets 42 x 30 in, job 04's SC sheets 34 x 22 in. The plot skill said "Arch D unless the Project picks 11x17" | 11x17 stays; the skill and plot-for-agents.md now say so, and `--paper arch-d` prints the same page scaled up |

### KAL-612 fixes 128 (blind test set 8: intrusion and panic)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A wired panic button on a DSC or Bosch zone | **Types I32 (DSC) and I31 (Bosch): a Potter HUSD-15BL on a zone, N.C. (Red) and COMM (Black) with the panel's EOL at the button; on Block PB or DB it lands on a zone, lists on the Intrusion Zone Schedule ("Door Contacts, Motion Sensors and Panic Buttons") and takes the alarm point rows, "Panic button"** | Set 8 job 03 (spec: one wired panic button at the front desk on the DSC panel) and job 02 (Bosch); Potter data sheet 8880126 Rev B (Form C, supervised loop, colors) |
| A DB on a wired panic Typical | **A wired sensor: no "No wireless hub" finding; I14 lands on the AX11 input** | Job 02 gap B5 and job 03 gap: DB on I10 or I14 read "pairs with nothing" |
| DSC and Bosch expanders as zones fill | **When no placed expander has a free zone, the panel takes one more (HSM2108 or B208) in the closet the point's cable runs to, up to the panel's limit (HS2128 15, B9512G 59, B8512G 9); schedule, wall layout, BOM and labor count it** | Set 7 job 02 Yonkers SE-705A p25: ZE#1 to ZE#6 in one enclosure beside the DSC panel ("do not wire any field device to this panel"); job 03 gap: 11 points "No free zone" until two BE Blocks were placed by hand. DSC install guide p6 (15 HSM2108); B208 manual (addresses 01 to 59) |
| Bosch B Series / G Series | **Types I26 to I31 from Bosch's documents; points numbered address x 10 + 1 to 8 on each B208; `job alarm <job> bosch`** | Job 02 spec extends an existing B9512G with B208s. docs/reference/products/bosch-intrusion.md |
| Tamper switch on a cabinet door | **Type E5: a GRI TS-20 on the enclosure or rack frame (its back box is the cabinet), on one access panel input (L3), titled "Tamper Switch", "To Tamper Switches" on the riser, each switch an alarm point in labor, not a door** | Job 04 SC1-100 note 1, SC1-101 note 14, SC1-103 note 4: tamper switches on the security panel, both racks and the fiber patch panel, "2#18 shielded" to the Lenel controller; GRI TS-20 manual ("Closed loop, N/O") |
| gear set on an alarm Block | **`--model` (with `--maker`) sets the Device's Model; the box draws the part a swapped Typical or the Model names (B208, not BE32)** | Job 02 rank 10: `gear set ... BE-G-01` refused, and the gear list kept BE32 after `typical swap-part ... --as "Bosch B208"` |

### Owner's calls (fixes 128)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Where a Bosch motion takes its power | Bosch's on-board points diagram powers detectors from +AUX POWER; a B208 has no AUX output of its own (B208 manual: SDI2 PWR, A, B, COM and 8 points) | From the panel's +AUX POWER and COMMON (D4) |
| A Bosch siren | Job 02 asks for none; Bosch's QIG gives Outputs A and B, 1 A at 12 VDC, and names no siren model | No Bosch siren Typical: a siren keeps its Typical and lands on Output A |
| Which panic button | Job 02 and 03 specs name a wired panic button with no model; EDC's other jobs use the LENS LD2 (I10) or a Verkada AX11 input (I14) | Potter HUSD-15BL, dual button and latching, as hold-up buttons at a front desk usually are; any wired N.C. button lands the same |
| When Plot adds an expander | Yonkers hangs every expander beside the panel; job 03's engineer placed one in each IDF | Only when no placed expander has a free zone; it goes in the closet the point's cable runs to. A placed BE Block always wins |
| A tamper switch on an access input or an alarm zone | Job 04 lands its tamper switches on the Lenel controller; a DSC or Bosch job could take them on a zone | On an access panel input (E5); an alarm job uses a contact Typical (I23, I30) on a zone |
| The bus run to an added expander | The real designs draw the Corbus or SDI2 run from the panel to each expander; Plot adds no Device for it | Labor counts the run (bus row); the Cable Schedule and riser do not list it yet. Place a BE Block for a run with its own row |

### KAL-612 fixes 133 (blind test set 8: paging words)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Speaker details on a 25 V job whose taps differ by zone | **When every Device on a speaker or volume control Typical runs one voltage, the printed samples, leads and line home take it, each sample keeping its own watts; V11's tap note reads "Every speaker on the zone uses 25 V taps."** | Job 01 (Fox Lane HS) gap 7 and bug 1: every speaker tapped 1/2, 1 or 2 W at 25 V, details printed 70 V; spec 27 51 16.10 sets 25 V taps |
| A speaker detail on the owner's analog head end kept | **No amplifier or wall cabinet drawn; the line goes "To Existing Head End, 25 V Zone Output"; the existing head end pages each zone on its own line; new cable drops the head-end swap's existing-wire words** | Job 01 E5.01 to E5.03 and spec 3.02 G: the Bogen Multicom 2000 stays, each room's line lands on the 66 blocks by the rack |
| Amplifier Schedule for that head end | **Input and Power read "Existing"** | Job 01 bug 2: every row read "Bogen NQ-E7010" and "Wall cabinet UPS" |
| `swap-part --as` to a model named by its watts | **The old model's watts become the new model's in the row and notes (AT35A to AT10A: 35 W to 10 W)** | Bogen names its attenuators and amplifiers by watts (AT10A, AT35A, AT100A; TPU35B, TPU60B, TPU100B); job 01 bug 3 |
| `swap-part --as` to another product line | **"IX Series" and the old line's figures and features leave; the kind, stand or mount and voltage stay** | Job 04 gap 4: K3's IX-MV7-HB-L swapped to an IS-IPMV kept "IX Series ..., 7 in Touchscreen, T-Coil Handset" |
| A typed row description and the next wiring write | **Kept when `spec from` wrote it beside an unchanged part** | Job 01 bug 4 |
| Speakers on the classroom station cable (U5) | **Land on a speaker Typical's speaker line with no wiring edit; the detail prints the job's cable (West Penn 25357B, U5)** | Job 01 bug 7: the spec runs every speaker on West Penn 25357; three Typicals needed hand edits in rounds 1 and 2 |

### Owner's calls (fixes 133)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The volume control's lead on a 25 V line | Bogen's attenuator drawing labels the input lead "70V RED"; the AT series is sold for 25 V and 70 V lines on the same leads | The lead keeps Bogen's "70V RED" words; only the line home and the speakers' taps say 25 V |
| What a speaker detail draws for an analog head end | The engineer's set draws no head end detail; a tie-in detail already draws the line with no amplifier | No head end drawn, the line's home words name it, as the tie-in detail does |

### Owner's calls (fixes 134)

Blind test set 8 round 2, Plot Nightly labor. No EDC calculator gives hours for these; each default below is labelled.

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Mercury and Lenel set-up and project management in hours | Every EDC access calculator gives them in dollars only: V1.3 (Linden, 07/01/25) and V1.4 LaborCalc B45 `J2*300 + K2*100 (+1200)`, B46 `J2*50`; V2.1.3 (OWNCS) Labor Database CONFIG.PER_DOOR $300, CONFIG.PER_DPI $100, CONFIG.BASE $1,200, PM.PER_DOOR $50, all "DollarsPerDoor" or "DollarsFlat". But V2.1.3's B45 adds its other set-up work as hours at the head-end rate, `+(M27+M29)*B40`. Jobs 02 and 04 (Washington Irving, Waterfowl) left $7,850 and $3,800 of set-up out of the hour total | **The same dollars as hours of the head-end tech (B40, $250): 1.2 h a door, 0.4 h a monitor-only door, 4.8 h a job, 0.2 h of project management a door.** Dollars do not move. Verkada's rows stay dollars (merged tests pin them) |
| HID VertX V100 boards | No calculator names VertX. The calculator's vendor list is i-Pro or Verkada; i-Pro's rows price every non-Verkada board (Mercury, Lenel, AMAG, iSTAR in Plot). A V100 runs two readers (V100 Installation Guide), like an MR52. Job 01 (Fox Lane) put 4 V100s on the district's V1000 and listed them under No rate | **The Trove row each enclosure's doors fill (two doors a V100, none for the V1000), set-up on the i-Pro (Mercury) rows, and a job of V100s alone priced as an add-on to the owner's system (C23 EXISTING, as Beaufort's add-on to Verkada)** |
| Lenel LNL-CK command keypad | No calculator names it. EDC prices an alarm panel's keypad on the reader rows (C4 NEW, C5 KEYPAD) and its bus on the shielded run row (fixes 113). The LNL-CK is a keypad on the controller's RS-485 (LNL-CK data sheet; Waterfowl SC1-100 note 19) | **Reader new 1.25 h, keypad 0.25 h, and its RS-485 run on the alarm bus row, 2 h** |
| Intercom set-up for many stations | V2.1.3 M29 is 2 h a job, entered by hand; OWNCS used it for one IX-MV7-W master and one IX-DV door station (B34: 2 CAT 6A runs). Harrison (job 03) has 4 IX-DV door stations and an IX-MV7 master on the same 2 h. Each Aiphone IX station is set up one by one in the IX Support Tool (address, call list, door release) | **2 h for a master and one door station, then 1 h for each station past those two** (`ac.intercom.station`). Training stays one half day a site, as C35 has it; a spec that asks more changes `ac.training`'s hours |
| New cameras on the owner's existing NVR | Fixes 113 dropped the VMS set-up when every recorder is by others (Galaxy L9-11: Schneider's recording by others). Washington Irving (job 02): the district's existing Avigilon ACC is by others, but its spec says "Contractor shall tie in the new and existing cameras to the Town's headend (NVR) at the High School" (28 00 00, Video management system basis of design), 89 new cameras | **An NVR by others whose words say existing (or an existing NVR Device) takes `ipro.vms.add`: the VMS set-up row's 8 h for each 32 new cameras, a quarter hour a camera.** A new NVR by others keeps no VMS hours |

### Owner's calls (fixes 135)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A PB Block on a DSC or Bosch job | Job 03 placed its panic button on the PB Block, and the guide says I32 sits "on the PB or DB Block"; a PB can also be a door release button at a desk (job 03 SE101 front desk) | After `job alarm dsc` or `bosch`, a new PB is the wired panic (I32, I31). A release button takes `--typical` with its door Typical |
| The telephone backboard's size | Job 04 SC1-101 draws "TELEPHONE BACKBOARD" with a CAT 6 run to the rack and gives no size | A 4 x 4 ft sheet of 3/4 in. plywood, by others (TBB); `gear set --size` changes it |
| Which closet gear the riser names | Job 04 SC1-101 draws its NVR, modem and backboard in the closet; Plot's other risers draw only panels, patch panel and switch | Only the recorders, modems and backboards you add or type a model for; Plot's own untouched picks stay off |

### KAL-612 fixes 136 (blind test set 8: sheets and catalog)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| A plan too small to read on its paper | **Added: a plan at an architect's scale that prints under 1/16" = 1'-0" on the set's paper gets a hint (`sheet plan` and `job issue` `paperHint`, `job check` `checks.planScale`): on 11x17 it names the Arch D scale and `job issue --paper arch-d`; on Arch D it says to cut the plan into two Sheets. Never a fault; a site plan at an engineer's scale never counts. The 11x17 default stays** | SE-011 (the set Plot copies) prints every floor plan, SEC-B01 to B25, at 1/16" on 11x17 (pp. 5 to 29), and Columbia Site O prints its floors at 1/16" on 11x17 too (pp. 5 to 35, 38 to 40). Set 8's engineers print floor plans at 1/8" (Fox Lane E5.01 to E5.03, Washington Irving TY110 to TY114) and at the least 3/32" (Fox Lane E9.02) on 42 x 30 sheets. Jobs 01 and 02 (round 2): the 1/8" plans went on at 3/64" on 11x17 with no word of Arch D |
| A closet floor leg on area plans | **Added: the run's `note` names the plans to pin (the closet floor's plan of the run's own area, then the closet's plan where the areas meet) with the `sheet line-up` steps, and `job check` lists the runs under `checks.closetFloorLeg`. The pins chain, so the leg measures. With `--beyond` typed, `closetFloorFt` stays 0 (kal612-fixes-131 pins it) and the guide now says so** | Job 02 round 2: Sub-Basement Area B (a crop of a three-plan page at 3/16") runs to IDF 1 on Ground Area A (a whole page at 3/32"); the pages share no spot, so no page match can place the riser, and the leg was typed with `--beyond` |
| A Genetec head end's boxes | **Added catalog boxes: Streamvault SV-2040E-R12-96T-12-410 (NVRSV2040, 2U) and SV-2030E-R6S-D480-336 (NVRSV2030, 1U), Cisco C9300-48P and C9300-24P (SW48C, SW24C), Tripp Lite B020-U16-19-IP (KVMIP16, 1U, 1.73 x 17 x 27.1 in, 0.8 A)** | Job 03 spec 28 00 00 pp. 25 to 27 (the part lines, dual 715 W supplies, the IP KVM) and SE301 (Genetec archiver, Cisco switch, IP KVM in IDF-1); Cisco Catalyst 9300 data sheet Table 10; Eaton's B020-U16-19-IP page; CDW and KPS for the SV-2040E-R12 (2U, 12 bays) |
| i-PRO WV-S2552L | **Added: N45, the S2552L on N9's wall mount, library only; `block find WV-S2552L` gives the block add line** | Job 03 spec part 2 item 1 (WV-S22500-V3LG and WV-S2552L); i-PRO WV-S2552L US data sheet R3 (2024-07-12): 5MP, 2.9-9 mm, 103° to 33°, 802.3af Class 0, 12.5 W, Ø154 x 103 mm, PWM485W wall mount |

### Owner's calls (fixes 136)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The smallest readable plan scale | SE-011, Columbia Site O and the engineers' sets print floor plans at 1/16" on 11x17 or larger (1/8" and 3/32" full size). Schneider's Galaxy sets print at 3/64" on 11x17: Fitout Package 2 pp. 6 to 11, core and shell pp. 6 to 53 | A hint under 1/16" on the set's paper, never a fault, so a 3/64" set still issues |
| A new WV-S2552L Block in every new job | test/device.test.ts and new-project-defaults pin a new job's default Blocks | Library only (N45), as the Axis, Avigilon and Pelco cameras: `block find` makes the Block in one step |
| Catalog sizes for the Streamvault and Catalyst boxes | Neither maker's page read here gives H x W x D | Plot draws their rack units (2U, 1U) at 19 x 12 in until a data sheet gives the size |

### KAL-612 fixes 137 (blind test set 8 round 3: riser, intrusion and panel words)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Expanders Plot adds on the riser | **Each added expander is drawn in the closet its zones' cable runs to, the zones land on it, and one in another closet than its panel runs its bus (D3) on to the panel's closet** | Job 03: the Intrusion Zone Schedule and wall layout put BE-2-01 in IDF-2, but C01 drew IDF-2's zones "To BP-1-01 (IDF-1)". EDC's Yonkers SE-705A p25 hangs zone expanders in enclosures in the closets |
| A modem, phone board and storage on the riser | **The modem ties to the panel on A1, the phone board to the modem ("Phone Lines"), storage to the recorder its description names; none hangs off the patch panel** | Job 04 SC1-101 draws the modem inside the security panel with a CAT 6 to the main control board, the POTS lines in from outside, and the recorder beside its storage |
| Part words in the DSC zone schedule | **Motion sensor, siren and contact rows name the Typical's lead part: "Motion Sensor (Bosch ISC-PDL1-W18G)"** | Job 03 SE-705A schedule names each point's device; fixes 135 named the panic button only. The panic button keeps "Wired Panic Button": kal612-fixes-135 and -128 pin it |
| An overhead door contact on a DSC zone | **I33: GRI 200-36, floor mount, 2-1/2 in gap, 36 in armored lead to a junction box, 5.6k EOL at the splice (L3)** | George Risk 200/250 series data sheet (floor mount, closed loop, 2-1/2 in gap, 36 in armored cable). The GRI 4532 is a miniature set with a 1/2 in gap, too tight for a coiling door. Job 03's spec names GRI MS180-12 for doors only |
| The IXW-MA relay's System | **Intercom** | Aiphone IXW-MA is an IX Series relay adapter (catalog) |
| A MaxFit on a Lenel panel | **The MaxFit's PD8UL powers the boards and the locks, so Plot buys no AL400ULPD8 board supplies; the budget counts each board at 24 VDC (LNL-X3300 250 mA, LNL-1320 330 mA, LNL-1100 220 mA, LNL-1200 450 mA). The Hoffman box's words name no board maker** | Job 04 SC1-103: one "24 VDC Lenel power supply" feeds six Lenel boards and the lock sets through 2.5 A fuses. Altronix MaxFit3F8AP data sheet (PD8UL, fused outputs). LenelS2 LNL-X3300, LNL-1320-S3, LNL-1100-S3, LNL-1200-S3 data sheets (read 2026-12-02) |
| E1's heading on a Lenel job | **`typical list` gives `headingAsPrinted` with the Lenel input board; the stored heading stays as typed** | Job 04: the printed E1 names LNL-1100-S3, the list showed MR16IN |

### Owner's calls (fixes 137)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Does the telephone backboard take a cable on the riser? | The brief says a backboard takes no cable. Job 04 SC1-101 draws a CAT 6 from the telephone backboard to the network switch | The backboard ties to the modem with "Phone Lines" (the POTS lines the modem needs); with no modem it takes no cable. Neither draws a CAT 6 to the switch |
| The budget table's "Load at 12 VDC" header on a 24 V MaxFit | beat-schneider-schedules pins the header words; the MaxFit runs at 24 VDC | Header kept; the 24 VDC board draws are used in the sums |
| The recorder's own run on the riser | Job 04 C01 runs NVR-1 from the patch panel on the closet's A7 code; SC1-101 does not show the recorder's cable | Left as it is; out of this fix's scope |

### KAL-612 fixes 139 (blind test set 8, round 3: words on details and hints)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Volume control detail's sample speaker | **Named by the Typical the speakers on the controls' zones use (two at most, "Type V2 or V4"; with more, the one most use)** | Job 01 (Fox Lane HS) round 3 bug 2: after `typical renumber` the V9 detail became V1 and its library label "Ceiling Speaker (Type V1)" named the control itself; the speakers were V2 and V4 |
| Volume control lead on a 25 V zone | **The red input lead reads "25V RED" when every control on the Typical runs a 25 V zone; landings keep the terminal** | Bogen AT10A/AT35A installation sheet 54-2126-01A ("Attenuators for 25V/70V Speaker Line"): one red hot lead takes the cable from the amp or zone output on either voltage, black COM, green to the speakers. Job 01 bug 3: "70V RED" beside "25 V Zone Output" |
| Labor note on speaker wire | **Home runs and speaker-to-speaker legs counted apart** | Job 01 bug 4: the Cable Schedule had 61 home runs and 66 legs; the note said "127 runs". Hours do not change |
| `ceiling` hint after a mixed batch | **Counts the rows that typed a grid (2x2) and the rows that stay round** | Job 01 bug 1: 59 rows typed "2x2 grid" and got V20, 59 typed none; the hint said "the speakers stay round" |
| Master clock on the owner's clock system | **A plan note or a clock's words that say "existing ... clock system" (or master clock) turn the must fix into an info line** | Job 01: the engineer's E5.01 to E5.03 hang about 30 wireless clocks to "match the district's wireless clock system" and draw no master clock; task-full.md lists none |
| HID Signo reader by its order number | **20KTKS-00-000000 reads "Signo 20K Mullion Card Reader with Keypad", plus the wire the drawing lands** | Job 03 (Harrison) bug 4; distributor listing "Synercard SIGNO20K, Mullion W Keypad" for 20KTKS-00-000000; Signo 20 and 20K are mullion size, 40 and 40K wall switch size |
| A reader whose wire differs from the drawing | **`swap-part` replies `readerWire`; `plot check` fails the Typical until a matching door Typical is used or the row names the wire set** | Job 04 (Waterfowl): spec 17440 2.09 buys the RPK40 as Wiegand, and the real set wires its RPK40 doors on Wiegand L5; A1 still landed it on RS-485 and `plot check` passed |

### Owner's calls (fixes 139)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The volume control's lead on a 25 V zone (overrules fixes 133) | Bogen's Speaker Line Attenuator drawing prints "70V RED"; Bogen's AT10A/AT35A sheet sells one lead set for 25 V or 70 V lines, and the tester read "70V RED" on a 25 V job as a wrong word | "25V RED" on a 25 V zone, "70V RED" otherwise (the library drawing keeps Bogen's words) |
| Is the HID 20KTKS a mullion reader? | The tester called it "HID's keypad reader, not a mullion reader"; HID's distributor listing names it "Signo 20K, Mullion with Keypad" | Mullion with keypad, as HID names it |
| iCLASS SE words on a typed swap | Fixes 132's test pins "HID, Card Reader, +24 VDC, RPK40" for an RPK40 swapped over A1 | Only Signo numbers bring their own words; iCLASS SE models keep the row's words and only drive the wire warning |

### KAL-612 fixes 140 (blind test set 8 round 3: catalog, schedules and labor)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Axis M4216-LV | **Added: N46, the M4216-LV on N2's surface ceiling mount, library only; its lens draws 100° to 45° at 2304 px; `block find M4216` gives the block add line** | Job 01 (Fox Lane) camera schedule names the M4216-LV; Axis datasheet T10170907/EN/M36.2/202609: 3–6 mm, 100°–45° horizontal, 2304 x 1728, PoE Class 3, 9.7 W max, IP42, IK08, Ø121 x 71 mm |
| CAT 6E cable | **Added: A12, on demand (joins a job only when a run uses it), Southwire I99997-1A "Ethernet, Data (CAT 6E), 23AWG – 4P". It reads as CAT 6E, runs 295 ft and lands on the rack's CAT 6 patch panel** | Job 01 E9.02 calls the camera cable CAT 6E; Southwire Category 6E CMP-LP SPEC 13146: 23 AWG solid, 4 pair, 550 MHz, UL 444 CMP. TIA-568 channel length 100 m (295 ft as Plot's other copper data codes) |
| Intercom Schedule page | **Added: when the K section holds intercom details, the Intercom Schedule prints on its own K01 page ahead of them (K02 Intercom System Details) instead of riding the G schedules page, and drops its Tap column when no row has a tap. A job with no K details keeps the schedule on G (bughunt-11 pins it)** | SE-011 K01 (p. 76) and Rock Center K01A print their system schedule as the first page of their own section, ahead of the details; job 03 (Harrison) round 3 printed the intercom schedule only under G01 "Schedules", which the Drawing List never names |
| Genetec SVW-305E | **Added catalog box WSSV305: Streamvault SVW-305E-T3-S2000-I7 tower workstation (Quadro 2000 series GPU, Core i7, 16 GB, 500 W supply)** | Job 03 spec 28 00 00 part 2 item 9 names the part line |
| VMS camera licenses off Verkada | **Added: a job whose words (closet contents, typed BOM items, the title block's systems, a device's model or description) name Pelco VideoXpert buys one VXP-1C-3Y a camera EDC buys (VXP-1C on a 1-year term); Milestone XProtect and Avigilon ACC buy one device or camera license a camera, part per quote. A typed license part stands in Plot's place, as it does for Genetec** | Job 04 (Waterfowl) names a Pelco VideoXpert recorder and left the camera licenses off; Pelco VideoXpert licensing C4050S-F.a (01/07/19): one VXP-1C channel license a camera, -3Y with three years of upgrades; Milestone "Licenses explained" (one device license a camera); Avigilon ACC 7 data sheet (one camera channel license a camera) |
| Intrusion set-up and video minimums in hours | **Changed: `ac.alarm.setup` is 0.3 h a sensor at the head-end rate ($75, as before); `ipro.cabling.min` is 8 h of the cabling crew ($1,400, as before); `ipro.pm.min` is 0.2 h of the head-end tech ($50, as before). Dollars do not move; Verkada's rows stay dollars (merged tests pin them)** | V2.1.3 Labor Database CONFIG.PER_DPI $75 a sensor, and its B45 adds set-up as hours at B40's $250 (fixes 134's rule). Job 02 (Washington Irving) round 3 left these out of the hour total |

### Owner's calls (fixes 140)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The rate behind the video project management floor | The calculator gives $50 flat, no crew; PM elsewhere is priced at the head-end rate (fixes 134) | 0.2 h at the head-end tech's $250 |
| The rate behind the video cabling floor | The calculator gives $1,400 flat; the floor stands in for cabling work | 8 h at the cabling crew's $175 |
| The SVW-305E's size | Genetec publishes no size for the 305E; the SVW-300E tower is the nearest tower with a published size | The SVW-300E tower's 13.8 x 6.1 x 10.8 in |
| Milestone and Avigilon license parts | Each maker sells several license tiers (XProtect Essential+ to Corporate; ACC Core, Standard, Enterprise); the job rarely names the tier | One license a camera, part "per quote", until a typed item names the part |
| When the Intercom Schedule gets its own page | SE-011 and Rock Center give each system schedule its own section page; the sample school's short intercom schedule rides G with no K sheet (bughunt-11) | Its own K01 page only when K already holds intercom details |
| VideoXpert term | Pelco sells VXP-1C (1 year of upgrades) and VXP-1C-3Y | VXP-1C-3Y on any term longer than 1 year; VXP-1C on a 1-year term |

### KAL-612 fixes 141 (blind test set 9 jobs 02 and 03: intrusion)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Burglary area | **Added: the `alarmArea` field and an Area column in the Intrusion Zone Schedule, printed once a point has one** | Job 03 answer E401 p12 lists AREA 1A to 2D BURG per point; Bosch's word is area, DSC's is partition |
| Kept sensors on a new panel | **Added: `new --keep device` on an alarm Device; Qty 0 "(existing, kept)", cable bought unless kept; `existing --keep` refused on alarm Devices** | Job 03 keeps and tests 48 door contacts and rewires each to the new panel from a ceiling intercept (input E101 note 1, answer G001 p1) |
| Panel power budget | **Added: a `job check` note and B520 (or HSM2300) sets in the BOM when keypads, modules and detectors draw past the panel's own supply** | B9512G quick installation guide: 1.4 A on +AUX POWER and SDI2; B520 data sheet: 2.0 A, 15 mA from SDI2, 8 a panel; HS2128 install guide p3: 700 mA; HSM2300 instructions v1.1: 1 A |
| Cellular on the panel Typical | **Added: B444 on I26 with a CAT6 run to the panel's Ethernet port (A1); TL880LE on I18** | Job 03 answer E401 p12: the riser asks for a network path and a backup path |
| Glass break, monitor point, key switch, POPIT | **Added: I34 to I40** | Job 03 and job 02 device lists; DS1101i, D9127, B299 and KP1 documents in docs/reference/products/bosch-intrusion.md |
| Points in their own closet | **Changed: a point with no free module point in its own closet gets an added module there, not one in another closet** | Set 9 round 1 summary, item 6: in job 03, 39 of 114 points landed on modules in other closets; Yonkers SE-705A p25 hangs each expander beside its own points |
| Alarm-only closets | **Changed: a power supply, cabinet, communicator or battery added to a closet takes no data drop, so an alarm-only closet gets no patch panel, switch, rack or UPS** | Set 9 round 1 summary, item 7: alarm-only closets got a patch panel, switch, rack and UPS the design does not have |

### Owner's calls (fixes 141)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The B942 keypad's draw in the budget | The B942 data sheet gives a lower standby draw and 300 mA in alarm; Bosch's battery sheet sizes the supply on alarm draw | 300 mA, the alarm draw |
| Cellular or phone backup on I26 | Job 03's design backs the panel up on an RJ31X phone line; the round summary asks for a cellular communicator when the Typical lacks one, and a phone line is often gone on a replacement | The B444; type the RJ31X when a job keeps its phone line |
| E6 and E7 | The brief frees them for this round; nothing in jobs 02 and 03 needs them | Left unused |

### Fixes 142 (blind test set 9: buttons, doors and gates)

| Rule | Evidence | Plot's default |
| --- | --- | --- |
| A door release button and a lockdown button land on an access control panel input, not on an intrusion zone | Baxter ES E501 device schedule: "Door release pushbutton", connection "Local release ..."; "Lockdown button", connection "Access control system"; one-line note 7 "Lockdown pushbutton, connect to input on door controller, typical of (3)", note 12 "door release pushbutton, typical of (2) at each position" | A57, A58 on one supervised panel input each (E1); no door port, no door license |
| A PB that says door release or lockdown is an access button, not the panic button fix 135 gives the PB after `job alarm dsc|bosch` | Baxter E501 as above; fix 135's DSC panic (set 8 job 03) said "panic" | Description or hardware words: door release, lockdown; panic, duress or hold-up keeps the panic |
| A key switch on a controlled door closes a panel input | Baxter E502 details 1 and 3 "Electric key switch on the inside of the building"; E501 "Key switch ... connect to system such that lockdown activation will override local lock state"; E402 to E405 note 5 "new key switch for each set of doors" | A59: maintained key switch, 48 in to the top of its box, E1 to a supervised input; the panel holds the door unlocked and a lockdown overrides it |
| A 2N gate pedestal is the gate's own controller | Fox Lane E9.02: "EC to wire CAT6 back to gym IDF ... video phone with HID card access and keypad mounted on pedestal ... 2N"; only CAT6 runs to the IDF | D5: 2N IP Verso (9155101C) with 9155086 reader and 9155031 keypad in a 9155023 frame; Relay 1 on E2 to the arm's OPEN 1 and COMMON (LiftMaster MegaArm manual p.9); no panel port |
| An intercom door takes no panel port when its wired cables all land on parts of its own Typical | D2 and D3 (TD53, TD33) already did, keyed on the Verkada model; Fox Lane bug 1 (a 2N station swapped onto D2 took a V100 port) | The rule reads the wiring, not the maker |

### Owner's calls (fixes 142)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Which button and key switch models to buy | Baxter names none; LENS jobs use the STI Stopper for a lockdown station | Key rows say what to buy (momentary, normally open, labeled; mushroom under a hinged cover; maintained keyed switch) with no part number |
| The door release button's status light | Baxter's door release connection names a "latch/strike monitor indicator"; the one-line draws one cable per button | One E1 for the contact; no light run |
| A key switch wired into the lock power instead of a panel input | Baxter's connection point reads "Local electrified lockset", but its note asks that a lockdown override the key | Panel input, so the lockdown wins |
| The arm's control wire | The MegaArm manual asks 600 V rated, 18 AWG or larger; Plot's E2 is 18/2 | E2 (18/2), with the 600 V rating in the detail's notes |

### KAL-612 fixes 143 (blind test set 9: paging, clocks and intercom)

| Rule | Evidence |
| --- | --- |
| Primex Bluetooth clock (Z11), bridge (Z12) and Wi-Fi clock (Z13) | Baxter ES E504: "Clock Bluetooth hub, typ." on a PoE switch, clocks that "utilize Bluetooth infrastructure to synchronize with server", "option to use WiFi clocks, in which case Bluetooth modules will not be required". Primex Sync Bluetooth Bridge 141-000001 spec (802.3af PoE, indoor, 4.7 x 3.7 x 1.3 in); Primex Bluetooth FAQ ("one Bridge per floor in multi-level facilities", 200-250 clocks a bridge, about 50 ft clock to clock, about 5 year battery); Primex clock 142-DC110W01 |
| Bluetooth clocks need a bridge on their floor, not a master clock | Primex Bluetooth FAQ, above; Wi-Fi clocks join the school's Wi-Fi (Primex Wi-Fi clock page) |
| V38 (held out of the library): NQ-GA10P and an 8 Ω speaker on the existing back box | Bogen spec sheet 750-00020: "any low-impedance analog speaker", 8 ohm output, 10 W, 802.3af, in-wall or in-ceiling, CAN block "5V CH CL G" for the NQ-E7020, analog call switch input; Bogen S86 is the 8 in cone with no transformer |
| V39 and V40 (held out of the library): the call switch alone, and a vandal-resistant one | NQ-E7020 (750-00027): decora plate, single gang box, no vandal plate sold; AtlasIED VPB-1A: 11-gauge stainless plate, momentary SPST N.O., 4-1/2 x 2-2/3 x 1-3/8 in |
| An amplifier on existing wiring holds what its four outputs carry | Bogen NQ-A4060-G2: four channels, a 70 V zone on a bridged pair; Baxter ES's four existing zones on one amp failed Plot's own channel check |
| An existing head end moved and reconnected stays existing | Fox Lane MS E5.01: the existing PA rack moves and every existing line is reconnected; relocate bought a new Nyquist bundle |

### Owner's calls (fixes 143)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Plain CSD2X2 or the CSD2X2VRU | EDC's own jobs buy the volume-control model (OWNCS, Eastern Regional HS: V20); Fox Lane MS's speaker schedule names the plain CSD2X2 | The 2x2 grid ceiling keeps V20; a typed CSD2X2VR takes V20; the plain CSD2X2 waits for V37, held out of the library until the V roster test may grow |
| Which maker's Bluetooth and Wi-Fi clocks | Baxter ES names no maker; Primex sells both kinds on one server and publishes the bridge's spec; Sapling sells 900 MHz | Primex, only when the clock's Model or Typical says Bluetooth or Wi-Fi |
| The NQ-GA10P's size | Bogen and its sellers print none | Drawn about 6 x 6 x 2 in and never dimensioned |
| Adding V37 to V40 to the library | test/systems-paging.test.ts pins the V list at V36; a builder may not change a test's expectation | Built and circuit-checked (av-speakers-2.ts, av-nyquist-retro.ts), not in the library until the owner says so |
| Hours for Bluetooth and Wi-Fi clocks and the bridge | Labor counts Sapling wireless clocks and repeaters (lens.clock); labor is another builder's lane | Not counted yet: left open for the labor builder |

### KAL-612 fixes 144 (blind test set 9 round 1: labor, Plot Nightly)

| Rule | Plot now | Evidence |
| --- | --- | --- |
| Your own labor line | **Added: `labor line <job> --task ... --hours 8 [--crew ...\|--perHour ...]` or `--dollars 950`, with `--qty`, `--system`, `--note`; `--id` changes, `--id --remove` takes off. It prints and exports with the other lines, its note in Source** | Job 01 (Fox Lane): PA rack moved and reconnected (E5.01 key note 3), gate trench and hand-holes (E9.02); job 04 (Anchorage): a week's lift for three sites. `labor set` only edited rates |
| Demolition | **Added: each Device on the Demolition List (Remove, or a Replace's old unit) takes 0.5 h (`demo.device`), a head-end box 1 h (`demo.headend`), on the cabling crew, under a "Demolition (no EDC calculator)" entry a job can turn off. A replaced reader or keypad (C4 UPGRADE) and a takeover controller (C23 EXISTING) are left out: those rows already take the old one off** | Jobs 01, 03, 04 priced no demolition (04: 31 cameras, 4 bridges, 3 head ends); job 02's 93 replaced speakers and clocks none. EDC's calculators have no removal row (see "Removing the old access system") |
| Kept alarm sensors | **Added: a sensor kept on a new or replaced panel (status Existing on its point, or a worked one with kept parts) takes `ac.alarm.keep`, 0.25 h, and its point's set-up; the new wiring rows only for a new cable to it** | Job 03 (Begich): 48 kept door contacts took nothing (input E101 note 1); job 02 (Baxter): kept sensors took 0.25 h mount plus 2 h new wiring each. EDC's Mt. Holly Brainerd calculator prices kept doors as EXISTING with REUSE WIRING (LaborCalc B3, B8: 0 h); the DPI ONLY column's MONITOR ONLY is 0.25 h (H6) |
| Alarm-only job: programming and training | **Added: with no access set-up or training counted, a new alarm panel takes the base set-up once (`ac.alarm.setup.job`, 1.5 h) and one training half day a site (`ac.alarm.training`)** | Job 03 had neither; spec G001 p1 asks for training. V2.1.3 B45 adds CONFIG.BASE once; LaborCalc A35 "Training Half Days (Required per Site)" |
| Training half days | **Added: `labor set <job> --training 2` sets the half days for each system that trains; 0 drops training** | Job 03's spec asks for manufacturer training; EDC's default is one half day a site (Mt. Holly and Hoboken calculators, A35 = 1) |
| Desk master on Category Intercoms | **Changed: a device whose Typical draws a master station and no door station, reader or door part is a master station whatever its Category: one CAT 6A run each, one mount and set-up a job** | Job 01: each 2N Indoor Touch on K2 ("2N Master", Category Intercoms) took a new reader (1.25 h) and the intercom reader type (2 h) |
| The owner's recorder | **Changed: a recorder by others in a closet whose rack is existing and whose network is by others is the owner's: the new cameras take `ipro.vms.add`** | Job 01: the district's Milestone server in IDF 1 (`closet wall --rack existing --network others`, NVR by others) dropped the VMS hours for 6 new cameras. A new recorder another trade buys (Galaxy L9-11, set 7 job 01) sits in a rack Plot sizes and keeps none |

### Owner's calls (fixes 144)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Hours to take out an old device | No EDC calculator has a removal row. EDC's Trenton McKnight book prices "WAP removal & reinstall" at 32 h for 57 WAPs (Bill of Materials D29, 0.56 h to take down and put back). Estimators start demolition at half the install, or 0.5 h a device (Mike Holt forum, "Labor units for demolition"); half of CORP PRICE's indoor camera (1 h) is 0.5 h | 0.5 h a device, 1 h a head-end box (half the NVR rack and mount row), on the cabling crew ($175, the Trenton line's rate) |
| Rate behind the alarm base set-up | V2.1.3's CONFIG.BASE is $375 on Verkada and $1,200 on i-Pro; Plot's per-sensor alarm set-up already takes Verkada's $75 | Verkada's $375 as 1.5 h at the head-end tech's $250 |
| Default crew for your own line | A line no calculator covers has no crew | The cabling crew's $175 an hour unless you name `--crew` or `--perHour` |
| Plain Existing sensor on a new panel | Fixes 141 keeps a rewired sensor as New with kept parts (its cable new); a plain Existing one keeps no cable | Both take the reconnect and test hours: the point is landed on the new panel either way. New wiring only with a new cable |

## KAL-612 fixes 145 (blind test set 9: replacement jobs, cameras and sites)

| Rule | Evidence | Plot's pick |
| --- | --- | --- |
| Add alternates on the BOM | RSA Anchorage support sites (set 9 job 04) prices Student Nutrition's eight interior cameras as an add alternate; SN-E201 reads "base bid: no work required" | A Device marked `--alternate N` stays on the plans; the BOM lists it after the base bid under "Add Alternate N". Labor split by alternate left open |
| Old closet gear on the Demolition List | Job 04 FM-E201, SN-E101 and PU-E201 notes take the analog recorders, encoders, power supplies and fiber housings out of each TR1 | One row per item at its closet, after the Devices, "Disconnect and remove ... Turn it over to the owner." |
| Where the recorder or owner's storage goes | Job 04 FM-E401 note 5 keeps the owner's storage in each TR1, where TR2 and TR3 back up; Wildwood (hub job 71) one NVR in the MDF | The MDF or the riser's main closet (the one backbones run to) before the closet with the most cameras |
| Patch panels in the owner's existing rack | Job 04 spec 27 10 00 2.05 makes the patch panels the contractor's; the owner keeps the rack and switches | `--patch-panels edc` holds in an existing owner rack |
| Schedule import key with a status word | Job 03 (Begich MS) prints existing points as "DPC-1-01 (Existing)"; the owner's list has the bare tag | A bare tag matches its row when only the status word differs; an exact match still wins |
| View number before a scale note | Job 04 FM-E001 and PU-E001 "ZONE PLAN - FIRST FLOOR 1 1/16"=1'-0"" | A mixed number that is no standard scale, whose fraction is one, reads as the fraction; 1 1/2" stays |
| Axis P3267-LVE (N47) | Fox Lane MS (set 9 job 01) drawings p.4 "EC to provide and install Axis P3267-LVE camera", p.3 key note 6 at 10 ft above grade; Axis datasheet 487409 | On the Q2 outside wall detail, as N53's P3247-LVE (same housing). Only a wall mount: no set shows another |

## KAL-612 fixes 147 (blind test set 9 round 2: intrusion and POPITs)

| Rule | Evidence | Plot's pick |
| --- | --- | --- |
| One panel point number each | Bosch B9512G manual p258: a B208 at address N holds N x 10 + 1 to 8; B299 guide 2.1: address 0 is points 9 to 99, then 100 a module. Set 9 job 03 printed zones 11 to 35 twice | POPIT numbers skip every number a B208 holds |
| Where a B299 hangs | B299 guide 3.4 measures all data loops from the B299; job 03's IDF POPITs drew loops into closets with no module | A B299 in each closet its POPITs' loops run to; the panel's closet uses the panel's own |
| B299 loop length | B299 guide 3.4: 1,800 ft at 22 AWG to 11,650 ft at 14 AWG, all loops combined. Job 03 had 4,610 ft on one B299 | A closet past the limit splits its loops over another B299 there (up to six on a B9512G); `job check` says so, and warns when none is left |
| A kept sensor on I38 | I38 draws the kept sensor as "Existing Sensor" by others; the D9127U is the new part (D9127 data sheet) | `--keep device` keeps the sensor and still buys the D9127U |
| Bus run of an added module | Job 03 EDC E401 p12 runs the bus to each module; placed BE Blocks already got one | Each added B208, B299 or HSM2108 gets its run, chained in its closet as placed BE Blocks are |
| Keypads under Intrusion | Job 03 is alarm only; EDC prices keypads on the access calculator's reader rows (fixes 37) | Same rows and hours, listed under Intrusion |

### Owner's calls (fixes 147)

- Job 03's labor (about 517 h before, about 532 h now with three added B299s) is kept. Its biggest part, 228 h, is the
  EDC calculator's DPI "NEW WIRING" rate (2 h a point) plus its distance adders, so it has a source. Change the rate if
  EDC prices POPIT points lower.
- A B5512 or B4512 is taken as one B299, as the B8512G. Bosch's B299 guide names the B9512G and B8512G only.
- An added module's first run between two closets with no backbone length and no shared plan stays blank, not guessed.

## KAL-612 fixes 148 (blind test set 9 round 2: paging, clocks and gates)

| Rule | Evidence | Plot's pick |
| --- | --- | --- |
| How far a gate pedestal stands from the barrier arm | Fox Lane MS (set 9 job 01) E9.02: "Distance can not exceed 12' from gate arm". LiftMaster MegaArm manual p.5: controls for users "at least six feet (6') away from any moving part of the gate"; p.15: "Do not allow control devices to be within 10' of gate or operator" | The station-to-arm run (D5's E2) is measured as 12 ft at the gate plus slack and the job's allowances. The 6 ft and 10 ft minimums against the engineer's 12 ft maximum are an owner's call |
| Primex wire guard on a gym clock | Primex Accessories sheet: 100-000345 "Sync 18" X 18" Analog Clock Wire Guard (for 12.5" and 16" clock)"; Plot's Bluetooth clock is Primex's 12 in 142-DC110W01 | Z14 (Bluetooth) and Z15 (Wi-Fi) hang behind 100-000345. Whether the 12 in clock takes the same guard is an owner's call |
| Labor for Bluetooth and Wi-Fi clocks and the bridge | No EDC calculator prices them; Plot's other clocks take the LENS tool's per-item wall install (lens.clock) | The same lens.clock install, one per clock and one per bridge |
| A zone's home run and its loop share one tag (item 1) | Blind test set 9 job 01 asks for a tag each; merged tests (bughunt-17, bughunt-28, existing-speaker-wire, cli-e2e-2, kal612-fixes-143) pin one zone tag on every speaker of the loop and no clash in `job check` | Not built: waits on the owner's OK |

## KAL-612 fixes 149 (blind test set 9 round 2: sites, radios and alternates)

| Rule | Evidence | Plot's pick |
| --- | --- | --- |
| A radio sent to a closet by hand is the near end of its link | Job 04 zone plan FM-E001 puts the east-wall radios in FM TR3 and TR2; FM-E102 feeds the gates over new bridges about 300 ft out; Ubiquiti NS-5AC quick start powers each radio from its own PoE adapter | The radio aimed with it, with no closet of its own or homed in the same building, is the far end: its cable ends at its PoE adapter and its cameras draw at the near radio's closet. Not when the pinned closet is a pole or outdoor box (Paramus, Englewood) |
| An add alternate's cable | Job 04: no backbone serves only the alternate's cameras (SN-E201 note 2 runs the SN fiber for the base bid) | Add Alternate N Cable lists only the alternate Devices' runs; backbones, pre-amp and elevator drops stay in the base bid |
| Which bid a Device schedule row is in | Job 04 SN-E302 (camera schedule) and SN-E201 (plan): one General Note, "Base bid: no work required. Additive alternate #1: provide all work as shown on this sheet"; no column, no mark at the tag, nothing on the G001 legend | A Bid column on a Device schedule with an alternate, since Plot's tables hold both bids. Plan tags and the legend stay unmarked |
| Labor for an alternate | Job 04: the owner prices the alternate apart (the bid form's Add Alternate 1 line) | `labor show` gives the base bid's totals and each alternate's added lines (what its Devices add over the base) |
| Site words on a building's own-site plans | Job 04 SN-E101, SN-E201 and SN-E302 print one site and address on every Student Nutrition sheet | An own-site Sheet's site or address edit reaches that building's other own-site Sheets that read the same |
| Old head-end gear in a room that is no closet | Job 02 (Baxter ES) E102 takes the old intercom program rack out of Main Office 101 | `demo add --room` puts the row at that room, with `--sheet` for its Page, floor and building |

### Owner's calls (fixes 149)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A removed camera's tag | RSA's demolition plans (job 04 SN-E101, FM-E201, PU-E101) draw the cameras to remove dashed with no tag, keyed by a sheet note. EDC's River Edge set prints a removed Device's tag alone in its ring (test/bughunt-25.test.ts pins it). Bellmawr's Removed box lists only the old set's tags | A Device marked Remove goes back to its old tag (`--oldTag`) when it has one; one with no old tag keeps its tag, as River Edge. Printing no tag waits for the owner, since it breaks bughunt-25 |
| A plan note for the alternate | RSA writes the alternate as a General Note on its own plan sheet; Plot's plans mix base and alternate Devices and Plot writes no plan notes of its own | No plan mark; the Bid column and the BOM say it. A designer can add the note as a Keynote |

## KAL-612 fixes 150 (blind test set 9 round 2: catalog and labor)

| Rule | Evidence | Plot's pick |
| --- | --- | --- |
| `block find` by maker or model | Fox Lane MS (set 9 job 01) round 2 bug 4: `block find Axis` listed five Typicals (N2, N50 to N53) and cut N46 and N47; the designer found no M4216-LV Typical | A word that starts a part's maker or part number (or a maker the heading names, "on a Bosch Point") lists every library Typical by it; loose words stop at five. With Blocks found, the reply lists the library's other Typicals by that maker. The Typicals pane's Search reads makers and part numbers |
| Axis P3737-PLE | Fox Lane MS task-full: one P3737-PLE on the ceiling of the elevator vestibule | Already R50 (fixes 130, Fox Lane HS E9.02), surface ceiling, four heads. No second Typical (N48 stays free); the gap was the search |
| Lockset door with a key switch (A60) | Baxter ES (set 9 job 02) E501 device schedule: "Electrified lockset", connection point "Door power supply"; "Key switch", connection point "Local electrified lockset", "Connect to system such that lockdown activation will override local lock state", 48 in AFF near the door; perimeter "X2" lockset pairs with a key switch per set of doors. Sets 1 to 8 name no key switch door | A1's lockset door with a maintained key switch on its own E1 to a supervised panel input, as A59 |
| The key switch's model | Securitron KP1 catalog (read 2026-12-02): KP1 momentary, KP1A alternate action ("maintained or latching"), SPDT 7 A, 12/24 VDC bi-color LED, stainless plate. Plot's I39 buys the KP1 | Securitron KP1A, LED left off |

### Owner's calls (fixes 150)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Key switch with a tubular key or the owner's cylinder | Baxter names no model. A59's row asks for a mortise cylinder keyed to the owner's system; the KP1A takes Securitron's tubular key | A60 buys the KP1A; a job that wants the owner's cylinder types another model on the row |
| Video labor of 20 h for one camera on the owner's recorder (Baxter round 2, not changed) | 2 h mount, 2 h run, 8 h `ipro.cabling.min` (i-PRO 3.4 Labor Calculator C24 = IF(G22 < E24, E24, G22), E24 = $1,400 under 5 cameras: the calculator's own small-job floor) and 8 h `ipro.vms.add` (one 8 h for each 32 cameras, though fixes 134 wrote it as "a quarter hour a camera"). A quarter hour a camera gives 0.25 h for one camera; merged tests pin 8 h for 3 cameras (kal612-fixes-134-labor "adds the cameras to the existing VMS", kal612-fixes-144-labor item 6) and the full $1,400 for one i-PRO camera (kal612-fixes-38 item 4) | Unchanged until the owner says: `ipro.vms.add` at 0.25 h a camera would make Baxter 12.45 h |

## KAL-612 fixes 152 (blind test set 9 round 3: words, readers and clocks)

| Rule | Evidence | Plot's pick |
| --- | --- | --- |
| A renamed terminal renames the cable's home landing | Fox Lane MS (set 9 job 01) round 3 bug 1: after `swap-part D5 OP --as "DoorKing 1601"` and the `renameTerminal` its `leftover` hands out, E2 still printed "Red: OPEN 1" on D1, the Cable Schedule and the Access Control Point Schedule ("IC(E2)-OPEN 1/COM") | `renameTerminal` moves the name in each `homeTerminals` of a cable whose home part is the renamed part |
| A reader's cable follows its wire | cable-codes.md: L1 is the 4-conductor OSDP reader cable (SE-011), L5 the 6-conductor Wiegand cable (Schneider's L1 on 550 Madison and Columbia), composites L and LW. A2's own L5 lands Orange and Brown on the LEDs (HID Signo install guide PLT-03704 p.3). Fox Lane round 2 bug 5 and round 3 bug 2: A5 swapped to A2's Wiegand reader kept L1 and the BOM's "(OSDP)" composite | A swap that moves a reader from RS-485 to Data 0/1 terminals recodes L1 to L5 (adds the LED leads) and the Typical's L to LW, with each Device that rides the default; the other way recodes back and drops the LED leads. A job's own codes stay |
| A car lane's view words | Fox Lane E9.02 "new traffic barrier gate"; LiftMaster CSL24UL manual p.32 opens the gate "from inside" on the exit loop; D5's notes raise the arm for "a car leaving". Round 3 bug 4: D1 printed "Entry (Unsecured Side)" under a barrier arm | A barrier arm, and a vehicle gate (D2, D3), print "Approach (Outside the Gate)" and "Exit (Inside the Gate)". Schneider's cage gate (SE-011 B4) keeps its door words (fidelity rule) |
| A speaker Typical in `block find` | Fox Lane round 3 bug 5: `block find CSD2X2` listed V20 with no model and an Other, EQ Block; every job ships the SPK and HRN Blocks | A speaker or horn Typical lists its model ("Bogen CSD2X2VRU"), the speaker figure, Paging and SPK (HRN for a horn); the hint places it on the job's SPK Block with `--typical` |
| A clock in an "MPR" | Baxter ES (set 9 job 02) EDC E401 note 10: wire guard clocks in the gym and in 407 MPR. Dover annex (hub job 175): two plain clocks in its multipurpose room | "MPR" and "all-purpose" read as a multipurpose room: the check asks about a guard (a note, as for "multipurpose"). The guard named is the clock maker's: Primex 100-000345 (Z14's note) or Sapling SAG-1200. A typed model with "analog" in it no longer counts as guarded |
| `demo list` Sheet | Baxter round 3 bug 2: `demo list` said "B5" where the Demolition List prints B05 | Drawing number, as the list prints it |

### Owner's calls (fixes 152)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A wire guard in a multipurpose room: must or ask | Baxter guards both MPR clocks; Dover's multipurpose room has two plain clocks | Ask (a note), as before; a room named gym still must |
| The existing PA head end's cable "A1,(30)U1" in `device list` (Fox Lane round 3 gap 3) | `device list` prints every Device's own cable list, existing or not (an existing camera reads "A1" and has no schedule row either); the schedules and BOM carry no row for an existing head end | Not changed: hiding it for one kind of Device breaks the one rule `device list` keeps |

## KAL-612 fixes 153 (blind test set 9 round 3, item 153)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| Marking an add alternate on a plan | RSA Anchorage (set 9 job 04) SN-E201 general note A: "Base bid: no work required. Additive alternate #1: provide all work as shown on this sheet." The symbols carry no mark. No other bid set in sets 1 to 9 marks an alternate on a plan (set 2 job 08's "alternate" is a product alternate, not a bid) | A plan that holds an alternate's Devices gets one bid note; where base bid and alternate share the plan, the note names the alternate's tags. The Cable Schedule takes the Device schedules' Bid column |
| Owner's switches on the BOM | Anchorage round 2 and 3 BOMs: a closet with no PoE+ camera printed its own "SW-TR1 Warehouse Purchasing" row beside "Network Switch (9)" | One "Network Switch" line for the owner's switches of a kind (existing or new); its PoE+ check names every camera that needs it |
| A far radio on the riser | Anchorage round 3: each gate radio drew as "To Cameras ... over Wireless Link PTP-1-04 to PTP-1-02" and again as "To Point-to-point radio PTP-1-04; Wireless Link" | A far radio that cameras ride draws once, on their branch; a far radio with nothing on it keeps its own branch (hub job 151) |

### Owner's calls (fixes 153)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| The lift rental on an add alternate | EDC's Copper Calculator rents the lift by the job's count of drops that need one (C22:D22: a day to 10, a week to 50). The tester: "the alternate should get the day, or nothing past the base bid's week". An alternate the owner may buy alone needs its own lift; one bought with the base bid shares the base bid's | Each bid by its own count: the base bid's cameras up high set its tier, the alternate's its own (Anchorage: base 10, a day; alternate 2, a day) |

## KAL-612 fixes 156 (blind test set 9 round 4, small bugs)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| A clock moved onto the CWG Block | Clock tags name the kind, a G for the wire guard (docs/reference/clock-design.md 4a); Primex's guarded clocks are Z14 and Z15 (Z14's note, Primex 100-000345). Baxter ES round 4 moved CW-1-08 onto CWG and fixed the tag and Typical by hand | `device block` gives a clock the new Block's tag, and a plain clock on CWG the guarded twin of its Typical (Z2 to Z3, Z11 to Z14, Z13 to Z15) |
| Where an intercom's door release lands on the panel | EDC OWNCS (set 2 job 09) SEC-K01 p.8: "IX-DV contact ... MR52 supervised input". Fox Lane MS (set 9 job 01) 2 Door Access Control Diagram, detail 8: "Existing door control panel. Tie in relay to the REX inputs for each door" | The first spare input on the door's board (IN5, IN6 on a 2-door Mercury board); on a board with none (V100, LP1501) the door's REX input, marked "shared with the REX" |

### Owner's calls (fixes 156)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A release on a board that has a spare input: spare input or REX? | OWNCS lands it on an MR52 input; Fox Lane ties it to the REX inputs, on an existing panel whose inputs are not shown | The spare input where the board has one (the A41, A49 and A50 notes say "a supervised input on the panel"); the REX only where none is left |

## KAL-612 fixes 157 (blind test set 9: the held-back paging, intrusion and wording items)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| The plain CSD2X2 and the Nyquist retrofit Types | Fox Lane MS (set 9 job 01) E5.01 speaker schedule names the CSD2X2; Baxter ES (set 9 job 02) E402 note 3 ("provide new paging speaker, IP module and wireless clock at existing location") and note 9 (vandal-resistant call switch). Makers: Bogen CSD2X2/CSD2X2VR model page, NQ-GA10P (750-00020), NQ-E7020 (750-00027), AtlasIED VPB-1A | V37 to V40 are in the library. A speaker typed CSD2X2 takes V37; one typed CSD2X2VR(U) keeps V20 |
| Reading Bogen's wire loss chart between columns | Bogen's chart (cablcht.pdf): each gauge's row is feet x watts = one constant (16 AWG: 7,000 x 10 = 2,300 x 30 = 1,400 x 50 = 700 x 100 = 70,000; 18 AWG about 41,500 to 45,000); the 14 AWG row from Biamp's table at 1.6 times is 112,000 | A load between two columns reads the next column's constant over its own watts, held to the column below (24 W on 18 AWG: 1,750 ft, was 1,400). Below 5 W the 5 W feet stand |
| Paging amplifiers past the head end cabinet | EDC's OWNCS Nyquist PA Option A (set 2 job 08) p.1: "Wall-mount all five amps on the adjoining backboard with maker heat/ventilation gaps. Keep SYSCTRL in the SR25UB cabinet"; parts list "(3) Supplied NQ Wall Mounts", "(1) PA Wall Backboard". Brigantine (set 4 job 04): 2 amps on shelves in the head end's wall rack; Simon and Schuster (set 3 job 03): amps in the existing MDF rack. No EDC design buys a second cabinet for amps | In a closet with a head end cabinet, one amplifier rides its spare space and the rest hang on the backboard on Bogen's wall mount; no second cabinet is bought or drawn. An amplifier in a closet with no head end keeps its 10U cabinet (no design shows otherwise) |
| Words that name a customer or job | The rule: app words never name a customer, a job or a school | The iron gate hint, the full PIM note and the closet with no panel note give the rule in plain words; the jobs stay in code comments |
| The glass break's Block figure in `block find` | Plot draws a glass break with its own GB symbol (fixes 151); the hint still handed out the motion figure | `--figure alarmGlass` |
| The readerMount hint's ready line | Set 9 round 4: one reader printed `plot device set <job> ...`, which does not paste | The line names the job, as it does for several readers |

### Owner's calls (fixes 157)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A zone's home run and its loop sharing one cable tag (ZN-01-11 twice) | For a tag each: the set 9 job 01 tester; Plot's own plan note says to label both ends of each cable with its tag, so a shared tag names several cables. For one tag a zone: the 2026-10-03 entry in docs/spec/v2/typicals-decisions.md ("1, 2" is two lines, ZN to zone 1 and ZN to zone 2, on the cable schedule and the labels); EDC labels "zone wires" (Simon and Schuster, set 3 job 03; the 2026 warehouse design in docs/reference/paging-design.md). No EDC or engineer's set shows a tag for each leg of a loop | Not changed: the evidence splits and no real design shows per-leg tags. bughunt-17, bughunt-28, existing-speaker-wire, cli-e2e-2 and kal612-fixes-143 keep their pins |
| V18's own detail beside a full head end cabinet | OWNCS wall-mounts the extra amps; V18's detail still draws its 10U wall cabinet, as the AMP Block's 2026-10-03 entry says | The wall layout and BOM follow OWNCS; V18's detail is unchanged |
| The labor calculator's source names (East Rockaway in labor/rates.ts) | They cite EDC's own calculator in Plot Nightly, not a hint | Left as they are |
| The owner records the cameras, as a job setting | Set 10 job 01: the task says the cameras record "on the city's system", yet Plot put a recorder on the BOM for the new i-PRO cameras until the tester typed `gear set ... NVR-1 --by others` (gaps.md, "An NVR is added by default"). Plot's own default (it buys a recorder for new cameras that are not Verkada) stays: EDC's i-PRO and Hanwha jobs carry one | `job recorder <job> owner` draws each closet's recorder "(By Others)", off the BOM, asks no model and drops the job check hint; `contractor` puts Plot's way back. A closet's own `gear set NVR-1 --by edc` still wins |
| Kept horns outside count toward the job's outdoor horns | Set 10 job 03: 11 horns kept on Exterior Locations (`device status ... existing`) and `paging outdoor --horns 11`, yet job check said none hang outside (gaps.md). A kept horn still hangs on the wall outside; one coming off (`remove`) does not | The outdoor horn hint counts new and kept horns on an Exterior Location, placed on the plan; a horn marked remove is left out |
| A desk or counter top is a Mount Height | Set 10 job 03: `device set PH-1-01 --mountHeight Desk` was refused, though the NQ-ZPMS-G2 stands on a desk (Bogen information sheet: desk stand, 40 or 50 degrees; OWNCS set 2 job 08, the main office's paging mic) | `Desk`, `Desk top`, `On desk`, `Under desk`, `Counter top` (and table) are places, as `Above ceiling` is; words Plot can't read are still refused |
| Closet gear the owner furnishes and you install | Set 10 job 03: the head end (E504) has a "PoE switch (ASD furnished, contractor installs)"; `gear set --by` took only others or edc, so the switch could be neither shown nor labored that way (gaps.md item 7). Yonkers (set 7 job 02, Section 28 00 00 1.01 b) has the contractor install and terminate the owner's units | `gear set ... --by owner`: drawings say "(owner furnished)", the BOM lists it unbought as "(owner furnished, contractor installs)" (no company named), and labor counts its row. Any other `--by` takes it off |
| **Owner's call:** an owner-furnished switch or recorder takes its full row | EDC's i-PRO calculator prices a switch in one row, "rack, mount and set up" (C8), and Verkada's as 90 % install and 10 % project management (H9, J9); no EDC calculator has a row to install one apart from setting it up. An owner-furnished recorder Device already takes the full NVR row (labor/estimate.ts) | The owner-furnished box takes the same row as your own, and labor says so in a note. The VMS set-up stays the owner's, as for a recorder by others |

### Old tests updated with the owner's OK (2026-12-02)

Fixes 157 changed these merged tests. Each changed line carries a comment with its evidence and "owner OK 2026-12-02".

| Test (file:line) | Old | New | Evidence |
| --- | --- | --- | --- |
| test/systems-paging.test.ts:34 | V roster ends at V36 | V37 to V40 added | Fox Lane MS E5.01 (CSD2X2); Baxter ES E402 notes 3 and 9 |
| test/kal612-fixes-143.test.ts:95 | V37 to V40 not in AV_TYPICALS | in AV_TYPICALS | as above |
| test/kal612-fixes-152.test.ts:129 | `block find CSD2X2` hint `--typical V20` | `--typical V37` | Fox Lane MS E5.01 schedules the plain CSD2X2 |
| test/systems-paging.test.ts:56-58 | maxRunFt 24 W/18 AWG 1400, 96 W/18 415, 96 W/16 700 | 1750, 432, 729 | Bogen's chart: feet x watts = one constant per gauge |
| test/kal612-fixes-41-wire.test.ts:31-32 | 20 W at 25 V: 14 AWG 460, 16 AWG 287 | 690, 431 | as above |
| test/kal612-fixes-41-wire.test.ts:44, 54, 57, 65, 67, 72 | scales 20, 40, 60 ft; 460 ft | scales 30, 60, 100 ft; 690 ft (each test keeps its wire band: 16/2, 14/2, split) | as above |
| test/kal612-fixes-41-paging.test.ts:63, test/kal612-fixes-43-paging.test.ts:70 | scale 1" = 20'-0" | 1" = 30'-0" (still the 16/2 band) | as above |
| test/kal612-fixes-47.test.ts:44 | scale 1" = 40'-0" | 1" = 60'-0" (still the 14/2 band) | as above |
| test/systems-paging.test.ts:219-220 | AMP-1-02 and AMP-1-03 paired "in a 10U Wall Cabinet" | each "on the backboard on Bogen's wall mount" | EDC's OWNCS Nyquist PA Option A p.1 |
| test/bughunt-19.test.ts:150 | a third AMP buys a second cabinet ("2") | "1" | as above |
| test/kal612-fixes-50.test.ts:156, 170 | notes named Hillsdale GGW and East Rockaway | the rule in plain words | app words never name a customer or job |
| test/kal612-fixes-36-typicals.test.ts:34 | hint named Ringwood | "An existing electrified gate often keeps its hardware." | as above |
| test/kal612-fixes-147.test.ts:152 | glass break hint `--figure alarmMotion` | `--figure alarmGlass` | Plot's own GB plan symbol (fixes 151); set 9 job 02 gap |
| test/kal612-fixes-75.test.ts:105-106 | one reader's line `plot device set <job> ...` | `plot device set "Doors" ...` | set 9 round 4: a literal `<job>` does not paste |

test/typical-gen-av.test.ts gained rows for V37 and V38 in its box-label table; no old row changed.

## KAL-612 fixes 158 (held-back access control and power items)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| OSDP reader reach on a Mercury panel | RSA's Baxter ES set (blind test set 9 job 02, E002 access distances): reader C33-1 runs 352 ft to the new panel in TR1. HID Signo install guide PLT-03704: OSDP bus 4,000 ft, 1,640 ft between nodes (24 AWG); Wiegand 500 ft on 18 AWG, 300 ft on 20 AWG. Mercury LP1502 install manual: RS-485 reader pair 2,000 ft on 24 AWG, reader port 12 to 24 VDC at 300 mA. Plot's L1 carries power on 18 AWG; Verkada's wire guide rates power 1,500 ft on 18 AWG, 600 ft on 22 AWG | A reader drawn on RS-485 on a door with no Verkada part stops where its power pair stops: 1,500 ft on 18 AWG (600 ft on 22 AWG), never past 1,640 ft. "e.g. Verkada AD34" in a reader row is an example, not a Verkada door. Verkada doors and Wiegand readers keep 250 ft on 22 AWG |
| The ninth closet hub | South River ES sizes its closet AL600ULACMCBs by amps ("Estimated 2.5/6A Total Draw", design p.3) and buys no AL175ULX for an ENGAGE hub; East Rockaway asks "an individual 12VDC feed" for each GWE from local AL600s; Altronix's ACM8CB has 8 outputs | Every lone hub joins the closet's hub supply once the closet has one, so a ninth hub buys a second AL600ULACMCB, whatever the panel split; a closet with no other hub supply keeps a lone hub's AL175ULX |
| PIM hubs past the first | South River ES design p.1, p.2: AD400 gateways on "12V + RS-485" from the closet AL600; New Hanover SOW Rev B: "18/2 unshielded (12 V power) cable runs between remote PIMs and the AC12". New Hanover's page asks "each additional PIM" its own 12 VDC supply (one fused AL600 output a hub gives each its own feed); Norwood bought an AL175UL for its hubs | ACCX-HUB-PIM joins the closet AL600ULACMCB as the ENGAGE hub does: E2 home-runs to "Hub Supply in <closet>", H01 and the BOM follow. The split is logged as an owner's call below |
| A far hub's Cable Schedule words with no route drawn | New Hanover's South ES hub: AC12 in the IDF, hub in the corridor, nothing drawn; it read "Estimate: to the controller at the door" | "Estimate: no route drawn to the closet", as a plan with a route elsewhere already says |
| Hours for an AL175ULX by a hub (Nightly) | New Hanover's calculators buy Murrayville's 3 hub supplies and price none (head end: system 3 h, closet 1.75 h, AC12, 4 PIMs 10 h, doors); South River ES has no supply by a hub, its 4 AL600s ride on C25 (closets x 1.75 h) | No hours; the hub's own 2.5 h and the closet row cover it. A closet hub supply in a closet with no controller keeps its 1.75 h, and a Mercury gateway's own "at door" supply keeps its row |
| G01's hub supply part | Schneider names the AL600ULXB board on its board schedule only with the ACM8CB on its own row (Columbia SEC-J07); the hub supply row has no distribution row; the BOM, Enclosure Schedule, G02 and H01 name the kit | "Altronix AL600ULACMCB" on the hub supply row |
| A 16-door Mercury enclosure's lock supply | Schneider's 550 Madison: a Maximal33D (16 outputs) on its 16-door panels, an AL600ULACM on 8-door ones (SEC-G02, G04); Galaxy: one LifeSafety FPO250 (16 outputs, two M8) a box. Altronix Maximal33D data sheet: two AL600ULXB, two ACM8CB, 16 outputs on 2.5 A PTCs, 11 A at 12 VDC, 26 x 19 x 6.25 in, four 12 Ah batteries | A Mercury or Lenel panel with 9 to 16 dry locks takes one Altronix Maximal33D (Altronix stays the maker, the owner's 2026-10-02 ruling), four batteries; 8 or fewer keep the AL600ULACM. AMAG panels are not changed (amag-and-schedules pins two AL600ULACM on a 14-door CAB5, outside this fix) |
| The UPS words' capital E | docs/ui/writing-rules.md (the owner's rules, 2026-10-02): the app's own words in plain, normal case | "1500 VA UPS, indoors, feeds the enclosure"; a job saved with the old capital still counts as the default |
| A wired panic button's zone row | Set 8 job 03 SE-705A names each point's device; the other DSC and Bosch rows already name their part (fixes 137) | "Wired Panic Button (Potter HUSD-15BL)" |
| The intercom RFI's words | Ringwood (blind test 2 job 07, round 3 bug 1): A03 printed "Plot gives each a new reader", the app speaking on the contractor's set | "This set gives each a new reader." |

### Owner's calls (fixes 158)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| PIM hubs on the closet AL600 or a 12 V supply each | South River ES feeds its PIMs from the closet AL600 (design p.1, p.2); New Hanover's SOW runs 12 V power from the AC12 to remote PIMs, while its page asks "each additional PIM" its own 12 VDC supply; Norwood bought an AL175UL for its hubs | The closet AL600ULACMCB, one fused output a hub, so each PIM still has its own feed |
| The DSC keypad on a labor row of its own | EDC's Access Control Labor Calculator counts a keypad on the reader rows (C4, C5 "Reader type: reader or keypad"); a row of its own would only read cleaner | Not changed: the calculator itself prices keypads there, so kal612-fixes-113-labor stands |
| The L6 hub cable's maker | Isaiah's own ruling of 2026-10-02 (cable-codes.test.ts) | Not changed: it rests on the owner's ruling |

### Old tests updated with the owner's OK (2026-12-02)

| Test | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/bughunt-35.test.ts:113 and :134 (both tests now run on a `wiegand()` copy of the Sample School, where L1 reads "Card Reader (Wiegand)") | The Sample School's OSDP reader on L1 (Mercury A1) held to "A card reader on 22 AWG stops at 250 ft" | The same lengths and words, on a Wiegand reader pair; the OSDP reader itself runs to 1,500 ft (test/kal612-fixes-158.test.ts) | Baxter ES E002 (C33-1 at 352 ft); HID Signo guide; Mercury LP1502 manual |
| test/kal612-fixes-80.test.ts:133 to :140 | 3 + 3 + 2 + 1 hubs: 1 AL600ULACMCB and 1 AL175ULX (title "stays on its AL175ULX") | 2 AL600ULACMCB, no AL175ULX (title "buys a second AL600") | South River ES design p.3; East Rockaway "an individual 12VDC feed" for each GWE |
| test/kal612-fixes-59.test.ts:67 to :76, :81, :88 | Each next PIM on "Supply at GW-" under 15 ft; 2 AL175ULX; riser "(3) L7, (1) E2"; hubs in one room share 1 AL175ULX | E2 to "Hub Supply in IDF", longer than 15 ft; no AL175ULX; riser "(3) L7, (3) E2"; the room's hubs share 1 AL600ULACMCB | South River ES design p.1, p.2; New Hanover SOW Rev B |
| test/kal612-fixes-70.test.ts:107 | 3 "Supply at" rows on H01 | 1 "Hub Supply in" row | South River ES design p.1, p.2 |
| test/kal612-fixes-73.test.ts:75 to :90 | PIM hubs: 2 AL175ULX and 2 supply labor lines; lone hub: [[1, 1.75]] on GW-1-02 | No AL175ULX, 0 supply labor; lone hub: no hours | South River ES design and C25; New Hanover calculators (no hub supply row) |
| test/kal612-fixes-68.test.ts:134 | "Estimate: to the controller at the door" (twice) | "Estimate: no route drawn to the closet" | New Hanover South ES: AC12 in the IDF |
| test/kal612-fixes-82.test.ts:71 | "Altronix AL600ULXB" | "Altronix AL600ULACMCB" | Columbia SEC-J07 pairs AL600ULXB with an ACM8CB row; the hub supply has none |
| test/kal612-fixes-88.test.ts:127 | ["AL600ULACM", "AL600ULACM", "AL1012ULXPD8"] | ["Maximal33D", "AL1012ULXPD8"] | 550 Madison SEC-G02, G04; Galaxy FPO250; Altronix Maximal33D data sheet |
| test/kal612-fixes-79.test.ts:148 to :150 | "Wireless lock hub power supply, no battery, mount and wire", [2, 1.75] | no line (undefined) | New Hanover calculators: no hub supply row |
| test/kal612-fixes-76.test.ts:114 to :120 | 3 "Supply at" rows over two panels; the shared page lists "Supply at GW-1-02", "-03", "-05" | 2 "Hub Supply in" rows (one a panel); the shared page lists "Hub Supply in IDF", which reads "3 hubs" | South River ES design p.1, p.2 |
| test/bughunt-16.test.ts:139, :146 | A 10-lock panel on an AL600ULACM shrunk to 2.8 A: "carries 2,400 mA of the 2,800 mA" | The same panel on a Maximal33D shrunk to 3.5 A: "carries 3,000 mA of the 3,500 mA", same 86 percent | 550 Madison SEC-G02, G04; Galaxy FPO250; Altronix Maximal33D data sheet |
| test/kal612-fixes-74.test.ts:69, kal612-fixes-77.test.ts:124, kal612-fixes-78.test.ts:117, kal612-fixes-81.test.ts:121 | "... feeds the Enclosure" | "... feeds the enclosure" | docs/ui/writing-rules.md (owner's rules, 2026-10-02) |
| test/kal612-fixes-135.test.ts:60, kal612-fixes-128.test.ts:255 | "Wired Panic Button" | "Wired Panic Button (Potter HUSD-15BL)" | Set 8 job 03 SE-705A |
| test/kal612-fixes-39.test.ts:115 | "... Plot gives each a new reader. ..." | "... This set gives each a new reader. ..." | Ringwood round 3 bug 1 (blind test 2 job 07) |

## KAL-612 fixes 159 (held-back camera, rack, labor and words items)

| Rule | Evidence | Plot's pick |
| --- | --- | --- |
| The File menu's open row and the Open dialog | CONTEXT.md: "Project: one job"; the same menu says New Project, the Open dialog's list is labelled Projects and its empty note says "No Projects yet". The 2026-10-14 choice of "job" was Claude's, open to overrule (docs/spec/v2/typicals-decisions.md) | "Open another Project…" (desk, phone, Search; Search still finds it by "job") and "Open a Project" |
| `gear set --by` asked for what is already true | Amity round 5's command list: four `gear set ... --by others` stopped the replay once the closet's default became by others (fixes 44 owner's call). No design is at stake: the box reads the same either way | `--by` alone succeeds with `changed: false` and "PDU-1 is already furnished by others. Nothing changed."; a request with other flags that changes nothing still fails, and `--amps` asked again still fails (test/typed-part.test.ts:101 unchanged) |
| `closet wall --rack 6` | EDC's Hillsdale Memorial Park Verkada Calculator 3.7 (Parts Calculator rows 46, 47) buys "ECHOGEAR 6U, 6U Compact Wall Rack"; Echogear's only 6U wall rack is the EGAV-PRE6U600D (fixes 38). Middle Atlantic makes no 6U EWR, so "6" bought an 8U (KAL-627). Isaiah's ruling "takes his 6U" (test/wall-fields.test.ts, 2026-10-02) asks for a 6U | `--rack 6` stores the true 6U pick (6e, EGAV-PRE6U600D); `--rack 8` buys the EWR-8-17SD. A closet saved with the old "6" keeps its EWR-8-17SD; the override list now calls that "8U wall rack" and 6e "6U wall rack" |
| The owner's existing rack on the Bill of Materials | Eastern Regional HS's calculator buys MA-EWR-10-17SD 0 for its head end in the school's own rack; New Hanover (hub job 107) and Linwood (112) list none; Battery Parking Garage (set 6 job 01 round 2 bug 6) printed "Existing Rack (by others)", qty 1, no part. Plot already prints no row for an existing Device or head end | No BOM line for the existing rack Plot drew (the rack a closet set `--rack existing`, an existing closet on the owner's network, or the owner's small site). G01 and the rack elevation still name it; a rack he types on that box, and a new rack by others ("Rack (by others)"), still list |
| Title of a wall page with no rack (any network) | Schneider, Project Galaxy SE-006 Package 1: SEC-G01-P1 and SEC-G02-P1 "Security Wallfield Layouts", enclosures and supplies, no rack. Drinq Linq (set 2 job 04 round 4 gap 3): a shelf recorder closet, switch on the wall, G01 still "Wall Layouts and Rack Elevations". Fixes 96 changed only `--network others` pages | A page of walls with no Rack Elevation on it is "Wall Layouts" (counted among its own kind: "Wall Layouts 1 of 2"); pages that draw a rack keep "Wall Layouts and Rack Elevations". A page of pole or outdoor enclosures alone keeps the old title (no design names it) |
| `gear list`'s shelf UPS part | EDC's camera and access calculators write LENSUPS1500a (Drinq Linq i-PRO 3.4 Bill of Materials C13; Hillsdale Verkada 3.7 row 42); G01 and the BOM already print it (shelf-ups.ts). Drinq Linq round 4 gap 2: `gear list` still said LENSUPS1500, one part with two numbers | `gear list` prints the same part as G01 and the BOM: LENSUPS1500a outside a paging closet, LENSUPS1500 in one |
| Q18 (CB63-TE on a wall) and its square junction box | Verkada's mount matrix (help.verkada.com 10706965) pairs the bullet with ACC-MNT-SJBOX-1; Q7 (CB62-TE, the same mount) already buys and keys it (hub jobs 119 to 121); the Kuhl CB63-TE hangs on a wall | Q18 buys ACC-MNT-SJBOX-1, keyed past the drawing as row 3; its Ditek stays unbought, as Q7's |
| Avigilon H5A multisensor's dome cover and adapter (R42 to R47) | H5A multisensor datasheet: the camera is sold "camera only"; H5AMH-DO-COVR1 clear dome cover and H5AMH-AD-DOME1 outdoor surface adapter sold apart; the pendant adapter (R43, R45) takes the same cover | Each buys and keys H5AMH-DO-COVR1; the surface ceiling ones (R42, R44, R46, R47) also H5AMH-AD-DOME1. R46 and R47 are the same cameras on the same ceiling, so they follow R42 and R44 |
| POE360 beside a switch with its own AC supply | Altronix DS_POE360: a 56 VDC, 360 W supply for the NetWay boards; Carteret INT p.3 feeds three NetWay boards from three POE360. An NVT Phybridge CLEER (NV-CLR-024-10G) takes 120 VAC and powers its own PoE ports (CLEER24 data sheet), so nothing in the box would take the POE360's 56 VDC | An outdoor enclosure buys no POE360 for the cameras on a Phybridge CLEER switch (`ownsPoeSupply`), as a DIN-rail switch takes none; the UPS still counts the cameras' port watts at 120 VAC |
| A lot spot's words | Fixes 78 counts a parking lot spot as no new pole (newPoles 0); Red Bank's lighting sheet and Carteret's design hang lot cameras on the lot's light poles. The words still said "on a light pole there or a new pole", against the count beside them | "at \"HMA PARKING LOT\" (the plan's words), on a light pole there, at ..." |
| Conduit labor past 2 in. (Nightly) | NECA Manual of Labor Units as Champion Fiberglass's NECA Labor Units sheet (2022) lists galvanized rigid steel: 2-1/2" 15, 3" 20, 3-1/2" 25, 4" 30 man-hours a 100 ft, the same table fixes 90 took 3/4" to 2" from | `cabling.conduit.25`, `.3`, `.35`, `.4` at 0.15, 0.20, 0.25 and 0.30 h a foot under the cabling calculator; past 4 in. stays under No rate |
| A second library copy's code (`typical new --from-library --again`) | Plot's own library holds N2 (an Axis camera); a second N1 copy took N2, so `--typical N2` hints and library N2 named the copy, not the library Typical. No real design gives two Typicals one code (every EDC and Schneider legend numbers each Typical once). | The copy takes the next number past every library code of its family (N62 today); the label reads "Add Typical N62, a second copy of library N1". |

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/ui-audit-29.test.ts:59 | `<span>Open another job…</span>` | `<span>Open another Project…</span>` | CONTEXT.md glossary word Project; menu's New Project |
| test/ui-audit-29.test.ts:61 | `row("Open another job"` | `row("Open another Project"` | Same |
| test/ui-audit-34.test.ts:47 | `>Open a job</h2>` | `>Open a Project</h2>` | Same |
| test/gear-overrides.test.ts:195 | `gear set ... PDU-1 --by others` rejects "already reads that way" | succeeds: `{ changed: false, note: "PDU-1 is already furnished by others. Nothing changed." }` | Amity round 5 commands.log (fixes 44 owner's call) |
| test/rebuild-gaps-152.test.ts:38 | `/rack holds 8U/` | `/rack holds 6U/` | Hillsdale Verkada Calculator 3.7 row 46 (Echogear 6U) |
| test/closet-choices.test.ts:88 | `rack: "6"` | `rack: "6e"` | Same |
| test/fiber-backbone-kal612.test.ts:130 | `["EWR-10-17SD", "EWR-8-17SD"]` | `["EGAV-PRE6U600D", "EWR-10-17SD"]` | Same |
| test/gear-overrides.test.ts:206 | `/--rack is auto, 8, 12, 18 .../` | `/--rack is auto, 6, 8, 12, 18 .../` | Same (merge 52: the true 6U joins the --rack list) |
| test/kal612-fixes-146.test.ts:35-60, 108-116 | the `--again` copy is "I30", "I31", "I32" | the copy's code read from the reply (`changes.added`) | Same as kal612-fixes-115:244: a copy takes a code past every library I code (merge 52) |
| test/kal612-fixes-66.test.ts:132 | `["Existing Rack (by others)"]` | `[]` | Eastern Regional HS calculator (rack 0 in the school's rack); Battery Parking Garage round 2 bug 6 |
| test/kal612-fixes-66.test.ts:133 | `racks[0]!.cells["Part Number"]` is `""` | `racks[0]?.cells["Part Number"]` is `undefined` (no row) | Same |
| test/rebuild-gaps-162.test.ts:40 | `Existing Rack (by others)` row `true` | `false` | Same |
| test/kal612-fixes-124.test.ts:56 | `["Existing Rack (by others)"]` ("Old") | `[]` | Same |
| test/kal612-fixes-124.test.ts:58 | `["Existing Rack (by others)"]` ("Small") | `[]` | Same |
| test/kal612-fixes-117.test.ts:108 | BOM matches `/Existing Rack \(by others\)/` | does not match | Same |
| test/wall-fields.test.ts:136 | `["Schedules", "Wall Layouts and Rack Elevations 1 of 3", "... 2 of 3", "... 3 of 3"]` | `["Schedules", "Wall Layouts and Rack Elevations 1 of 2", "Wall Layouts", "Wall Layouts and Rack Elevations 2 of 2"]` (the new MDF's page draws no rack) | Galaxy SEC-G01-P1 "Security Wallfield Layouts"; Drinq Linq round 4 gap 3 |
| test/recipes-reconcile.test.ts:92 | `"Wall Layouts and Rack Elevations 2 of 4"` | `"Wall Layouts and Rack Elevations 2 of 3"` (IDF 3, empty, draws no rack) | Same |
| test/recipes-reconcile.test.ts:100 | `"Wall Layouts and Rack Elevations 4 of 4"` | `"Wall Layouts"` | Same |
| test/shared-schedule-sheets.test.ts:175 | `"G2 Wall Layouts and Rack Elevations"` | `"G2 Wall Layouts"` (an access closet: panels, no rack) | Same |
| test/shared-schedule-sheets.test.ts:195 | `"G2 Wall Layouts and Rack Elevations"` | `"G2 Wall Layouts"` | Same |
| test/shared-schedule-sheets.test.ts:202 | `"G2 Wall Layouts and Rack Elevations"` | `"G2 Wall Layouts"` | Same |
| test/kal612-fixes-33.test.ts:41 | `model: "LENSUPS1500"` | `model: "LENSUPS1500a"` | Drinq Linq i-PRO calculator 3.4 Bill of Materials C13 |
| test/kal612-fixes-38.test.ts:71 | `model: "LENSUPS1500"` | `model: "LENSUPS1500a"` | Hillsdale Verkada calculator 3.7 row 42 |
| test/outdoor-run-key-extras.test.ts:83 | keyed-extras list without Q18 and the Avigilon H5A Typicals | adds lib-camera-vk-q18, lib-camera-av-r42 to r45, lib-camera-avc-r46, r47 | Verkada mount matrix (SJBOX for the bullet); H5A multisensor datasheet (camera only) |
| test/kal612-f111.test.ts:64 | `["15.0C-H5A-3MH", "H5AMH-AD-PEND1", "WLMT-1001"]` | adds `"H5AMH-DO-COVR1"` | H5A multisensor datasheet |
| test/kal612-fixes-45.test.ts:94 | three `ALT-POE360` boxes (with the typed NV-CLR-024-10G switches) | `[]` | Altronix DS_POE360 (NetWay supply); NVT Phybridge CLEER24 (120 VAC, own PoE) |
| test/kal612-fixes-45.test.ts:97 | BOM `ALT-POE360` Qty `"3"` | no row (`undefined`) | Same |
| test/kal612-fixes-78.test.ts:103 | `on a light pole there or a new pole, at` | `on a light pole there, at` | Carteret (light pole cameras); Red Bank lighting sheet |
| test/kal612-fixes-90-labor.test.ts:96 | `noRate` holds `Conduit 3"` with the run's feet | `cabling.conduit.3` line, the same feet at 0.2 h a foot | NECA Labor Units (Champion Fiberglass 2022): 3" GRC 20 h a 100 ft |
| test/kal612-fixes-115.test.ts:244 | `["Typical N2"]` | `Typical N` + the next free number past the library's N codes | The library's own N2 Typical (code clash); one code per Typical on every EDC and Schneider legend |

## KAL-612 fixes 155 (blind test set 9 round 4, item 155: intrusion)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| Fire alarm relays on an input module | Begich MS (set 9 job 03) E401 p12 note 2: "Provide fire alarm input module F8ZCPIM. Reconnect fire alarm control panel to new security control panel"; the riser draws "Input from fire alarm F8ZCPIM" beside the panel. Bosch's own 8-input module is the B208, DSC's the HSM2108 (makers' manuals) | I41 (B208) and I42 (HSM2108) beside the fire alarm panel: alarm, trouble, waterflow and supervisory on its first four points, one bus run back, no other point on it. I36 and I37 stay for building alarms |
| Wire guards on alarm sensors | Begich E001 legend: "MS WG, motion sensor - ceiling mounted w/ wireguard" and "GB WG, glass break detector w/ wireguard", in the gym (E203), kitchen and stage (E204). STI makes wire cages for both (STI-9621 wall mount PIR guard; STI-9604 mini flush mount) | `--wireGuard yes` on a motion or glass break: the BOM buys STI-9621 or STI-9604 and the zone schedule says "with wire guard". `job check` warns on a bare sensor in a room named gym, and asks (a note) in a multipurpose room, stage, kitchen, cafeteria, commons or auditorium |
| Areas on the riser and System Diagram | Begich E401 p12 lists AREA 1A to 2D BURG beside the panel; round 4 printed them only on the zone schedule | Each alarm riser group adds "Area 1A" or "Areas 1A, 1B"; the System Diagram prints them under each alarm box and every area under the panel; none when no point has an area |
| No switch in an alarm-only closet | Begich C01 (round 4): "SW (by others)" in IDF 1 and IDF 2, where every cable lands on an alarm module; the answer's riser E401 shows no network gear outside room 203 | A closet whose Devices are all alarm points and modules, with no data cable, no new backbone and Plot's own Inside words, drops "SW (By Others)" and "PP (C6)" |
| The B520 has a home | Begich BOM (round 4) bought a B520 "in B8103 Enclosure" for the 1.8 A over, on no wall layout; the B8103 enclosures printed "AP-1" with no System. B520 data sheet: the module mounts in a B8103 enclosure with its own TR1850 transformer and D126 battery; E401 draws the power supply beside the panel in room 203 | Each B520 or HSM2300 the power check buys hangs beside its panel (APS-1 and on), one hung by hand stands for one; its rows print the panel's Typical; an added enclosure prints "Enclosure" under Intrusion. A Location ending in the closet's room number ("Communications Room 203") is that closet |
| Alarm labor words | Begich labor (round 4): "Reader type: reader or keypad" and "CAT 6 run to a controller" on an alarm-only school. EDC's access calculator C5 lists KEYPAD as its own reader type; C34 is the panel's CAT 6 | The keypad's type row reads "Keypad type: alarm keypad" and the panel's drop "CAT 6 run to the alarm panel"; a line shared with access doors keeps the calculator's words. Hours unchanged: the expander's 2.5 h and the DSC keypad row are pinned by merged tests (fixes 113, 126, 154) |
| Alarm group words on the riser | Begich C01: glass breaks and fire alarm points read "To Intrusion (Typ. of 25)" beside "To Motion Sensors"; E401 names each device kind | Glass breaks, monitor points, key switches and panic buttons name their kind; a POPIT keeps its Block's word ("To Door Contacts", kal612-fixes-147) |

### Owner's calls (fixes 155)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A wire guard on a kitchen or stage sensor: must or ask | Begich guards its kitchen and stage sensors; Plot's clock check asks only, outside the gym, since a multipurpose room may see no ball play (fixes 152) | Ask (a note) outside a gym; a gym sensor warns, as a gym clock fails |

## KAL-612 fix 160 (blind test set 9 round 5, the last bugs)

1. App words name no contractor. Begich (job 03) round 5 gaps.md item 4: I5's title read "owner furnished, EDC installs" and `block find` said "the EDC library has I41, I42". Plot is sold to any contractor (builder rules), so the owner status reads "Owner furnished, contractor installs", the industry's OFCI (Owner Furnished, Contractor Installed). Hints, refusals, help, printed notes (the network rack note, the closet wall key, the Pending RFI Log's "Contractor RFI Number" where Schneider SE-011 prints its own "SE RFI Number") and desk labels ("Library", "Keynotes library") drop "EDC". Left as is: maker names on EDC's own LENS parts, the `--edc-visio` reader and the color symbol set (both read that contractor's own files), Nightly labor (EDC-only), and the riser's "SW (By EDC)" a job saved from the closet card's By EDC choice (stored in the job; a rename needs a data change).

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/agent-cli-e2e.test.ts:77 | `or the EDC library` | `or the library` | Begich round 5 gaps.md item 4; Plot is sold to any contractor |
| test/decisions-audit-3.test.ts:83 | `or the EDC library` | `or the library` | Same |
| test/kal612-fixes-64.test.ts:95 | `but the EDC library has Q3` | `but the library has Q3` | Same |
| test/device-status.test.ts:123 | `(owner furnished, EDC installs)` | `(owner furnished, contractor installs)` | Same; OFCI |
| test/kal612-fixes-117.test.ts:52, 55 | `(owner furnished, EDC installs)` | `(owner furnished, contractor installs)` | Same; OFCI |
| test/rail-followup.test.ts:77 | `From the EDC library (adds it to this job)` | `From the library (adds it to this job)` | Same |
| test/bughunt-24.test.ts:68 | `From the EDC library (adds it to this job)` | `From the library (adds it to this job)` | Same |
| test/kal612-fixes-41-paging.test.ts:118 | `EDC puts one in each stair, toilet, small office and closet, so a page is heard there.` | `A page is heard only where a speaker is, so put one in each stair, toilet, small office and closet.` | Same |
| test/kal612-fixes-35.test.ts:186, test/hf-licence.test.ts:58, 101 | `so EDC pulls` | `so you pull` | Same |
| test/kal-677-nvr-by-edc.test.ts:30, test/kal691-round2-bugs.test.ts:80, test/rebuild-gaps-135.test.ts:114 | `so EDC supplies it` | `so you supply it` | Same |
| test/audit-ui-3.test.ts:95 | `/EDC RFI.*Number/` | `/Contractor RFI.*Number/` | Same; Schneider SE-011 heads it with its own initials ("SE RFI Number") |

2. A lone call switch (V39, V40) lands on its room speaker. Baxter ES (job 02) round 5 bug 1: the gym's V40 ran its U3 to SW-TR1, drew a speaker, counted a 2 h Nyquist device, and the gym's V38 still bought its NQ-E7020; bug 2: C01 drew "(26) U2" into TR1. Bogen NQ-GA10P spec sheet 750-00020: the module takes the NQ-E7020 on its CAN block and an analog call switch (Bogen CA15C or equivalent) on its call input; AtlasIED VPB-1A: a momentary normally-open push button. Baxter E402 notes 3 and 9 put a vandal-resistant call switch in the gym in place of the classroom one. Labor: the Nyquist calculator counts per device (C4000!E51), and the room speaker's device already covers its call switch, so a paired V40 adds none. No old test changed. Baxter round 5 replayed: U3 To "SPK-1-10 IP Speaker Module, Call Switch Input", NQ-E7020 44 to 43, U2 runs 44 to 43, no U2 on C01, labor 864.15 h to 862.15 h. Set 1 jobs 04 and 05 replay unchanged.

3. The fire alarm input module (I41) buys what its note asks. Begich MS (job 03) round 5 gap 2 and bug 1: note 1 calls for the B208's own enclosure and an ICP-EZTS, which the BOM never bought; the relay row read "by Others (by others)" and one relay where note 2 lands four. B208 Installation Manual (9007203929316619): "Mount the module into the enclosure's 3-hole mounting pattern"; the ICP-EZTS (F01U009269) supports "one module in an enclosure" on the module's tamper connector. B11 data sheet (9007209941296011): "B11 Steel enclosure, small, white", 10.9 x 10.2 x 3.3 in, houses "many Bosch control panels and modules", takes an ICP-EZTS. The B208 data sheet names no enclosure, so B11 is Plot's pick (B10 medium and B8103 also house modules; the small one fits one module). I41 now buys one B11 and one ICP-EZTS, its relay row reads "Fire Alarm Panel Relays (Alarm, Trouble, Waterflow, Supervisory), Normally Open (by others)", Qty 4, and I36's monitored relay loses its doubled "by Others". The System Diagram names "Alarm Monitor Points", "Fire Alarm Input Modules" and "Arming Key Switches" by their role, as the riser does (gap 3), so the panel count is the panels alone. A job that already holds I41 keeps its copy; `device set <job> FAI-2-01 --typical library:I41` brings the new one (checked on Begich round 5). I42 (DSC) keeps its own cabinet note: not in this brief. No old test changed.

4. A card reader typed with another maker's model leaves the Verkada door. Fox Lane MS (job 01) round 5 bug 2: `device add --block CR --model "HID R40"` stayed on the CR Block's A6 and the BOM bought ACC-AD-BP, ACC-EV3-1 and LIC-AC-5Y-CAP, parts that serve only a Verkada AD reader on a Verkada controller (Verkada AD34 data sheet). The tester moved the doors to A5 by hand. So a reader typed with an HID, Schlage, Lenel or other maker's model on a Verkada door takes the library door with the same parts and a reader that names no maker (A6 gives A5); a door wired for the typed reader's own wire wins when one has the same parts. A5 lands OSDP and HID's iCLASS SE R40 ships on Wiegand (OSDP needs HID's set-up card, reader-models.ts), so `device add` says so (`readerWire`). Bug 1 (open since round 2): `device list` showed an existing head end's kept cable spec "A1,(30)U1"; a Device that is not work now lists no cable and a `cableNote` that it runs none, as the Cable Schedule and BOM already did. No old test changed.

5. The BOM Total row and a lone closet's building. Anchorage (job 04) round 5 items 1 and 2: the Total row, printed last, said the add alternates were "listed below" though their groups print above it; it now says "listed above". The one TR4, in Warehouse Purchasing, read "TR4 (101C)" in job check and "TR4" on the Cable Schedule's BB-07 beside "TR2 (122), Warehouse Purchasing": a closet named its building only when another building had one of its name. In those two lists (the Cable Schedule's backbone rows and job check's patch panel hints), once any closet's name needs its building, every closet now names its own, so the list reads evenly (set 1 Bellmawr replay: its one IDF 5 now reads "IDF 5, Bell Oaks Elementary School" beside the four schools' IDF 1 to 4). A closet's own label elsewhere keeps the bughunt 15 rule (a building only where a twin needs it): bughunt-15, bughunt-16 and bughunt-nov17b-backbonelength pin "MDF (120)" and "IDF 1, Gym to MDF", and no design proves those wrong (the Anchorage drawings print no closet's building), so they stand. No old test changed.

6. Labor (Nightly). Begich (job 03) round 5 gap 1: the alarm keypads' "Keypad, upgrade" line counted per "reader"; a line that counts only keypads now reads per "keypad", hours unchanged (the calculator's C4 and C5). Left as is, for want of a source: (a) the one-camera video minimums (Baxter, job 02: 8 h cabling plus 8 h VMS set-up). They are the EDC IP Pro calculator's own minimums (C24, $1,400 as 8 h; C7, 8 h a VMS), Baxter's gaps.md marks them the owner's, and no calculator or earlier set's labor file prices a one-camera job lower. (b) Begich's alarm hours (500 h against "about 380 to 450 h by sense"): the range is the tester's sense, not a priced job, and Bosch's B9512G and B208 manuals give no install times, so the per-point rows (owner's calls, fixes 113 and 144) stay. No old test changed.

## KAL-612 fixes 161 (blind test set 10: the NAPCO Gemini line)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| A NAPCO panel beside Bosch and DSC | Set 10 job 04 (Ptarmigan) E401 notes 1 to 8: GEMC-BURG256KT, GEMC-NL-MOD on CAT6, GEMC-BK1 keypads, GEMC-FK1, F8ZCPIM, RM3008 to the DDC; set 10 job 03 (Ravenwood) E505: NAPCO GEMC on two CAT6 LAN drops, burg bus keypads, single-point modules; set 9 job 03 (Begich) E401 p12: the same parts. GEMC-255 data sheet WI1886 and spec A593B (docs/reference/products/napco-intrusion.md) | `job alarm napco` moves the job to I43 to I52: GEMC-BURG256KT with its NL-MOD, dialer and batteries, GEMC-EZM8 and GEMC-BK1 on the burg bus, GEMC-F8ZCPIM with GEMC-FK1 |
| Every point on its own single-point module | Ptarmigan E401 notes 4 and 5: "each non-addressable device shall be connected to a single point zone module which shall then be connected to the BSLC bus"; Ravenwood E505 note 7. GEMC-BSLC-1PT WI1718: terminals 1 zone, 2 ground, 3 and 4 the loop, 2.2 kΩ EOL | Each I46 to I51 point buys a GEMC-BSLC-1PT and takes the next free zone on BSLC 1 (126 points), then BSLC 2 (the BOM buys a GEMC-BSLC); none past 255 |
| Loop cable and powered points | Ptarmigan cable schedule: cables 1 and 2 "multi-drop RS-485 communications cable - 1 pair"; Ravenwood cable 1 "multi-drop communications/power cable"; the motion and glass break need 12 V (Bosch data sheets) | Contacts, panic buttons, key switches and monitor relays take 22/1P (G1); motions and glass breaks 22/4 (D4), loop pair plus aux |
| Fire input on four zones | Ptarmigan E401 note 1 and Begich E401 p12 note 2 (F8ZCPIM); fixes 155 put the fire relays on a module's first four points | I52 takes zones 1 to 4 before any BSLC point |
| Relay outputs to the building controls | Ptarmigan E401 note 6: "Provide relay output module RM3008 for outputs to the DDC. Reconnect DDC panel to new security control panel"; its riser lands Security Arm/Disarm, Security Alarm and Phase Loss on "Output to DDC System" over cable 4, "interconnect cable". Ravenwood E505 note 5: Security Arm/Disarm and Security Alarm to the DDC. NAPCO FAQ 850: the GEMC needs an RM3008 for an output that follows arming. Bosch's relay module is the B308 (data sheet) | I53 (B308 on SDI2) and I54 (GEMC-RM3008 on the burg bus) at the panel, the Device at the DDC panel, 18/6 (C1, RO-xx-yy) to it: relay 1 armed, 2 alarm, 3 spare. No zone; riser "To DDC Relay Output" |

### Owner's calls (fixes 161)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Rating of the added NAPCO supply | A593B lists the GEMC-12V2APS-R as "2A or 1.75A" | 1.75 A, the lower figure |
| How many added supplies a NAPCO panel takes | No NAPCO document read gives a limit; Bosch's limit in Plot is 4 B520s | 4, as Bosch |
| Burg bus wire colors | NAPCO names the bus terminals by number (error E23-00 checks 11 and 12), no colors | RED and BLK for power, GRN and YEL for data, as Plot draws the Bosch and DSC buses |
| Zone order on the BSLC | The designs number zones on the schedule, not by rule; NAPCO programs each module's factory ID to any zone | Fire input first, then points in floor and tag order |
| BSLC as a chained loop | Ptarmigan and Ravenwood call it "multi-drop"; Plot measures alarm points as home runs (the loop chaining work is fixes 162's, for the Bosch POPIT bus) | Each BSLC point is its own run to the panel; the 750 ft loop limit is not checked yet |
| Relay output cable | Ptarmigan names cable 4 "interconnect cable" with no conductor count; three outputs at C and N.O. take six conductors | 18/6 (C1), the catalog's 6-conductor cable |

## KAL-612 fixes 162 (blind test set 10 round 1, item 162: intrusion points and bus)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| A by-others relay is by others | Ptarmigan ES (set 10 job 04) E401 A1: the boiler, generator, fuel oil, phase loss and freeze relays are existing, reconnected through single point modules. Round 1 printed them "owner furnished, EDC installs" | A Typical whose key row is by others (I36, I37) prints "(by others)" on the Bill of Materials; an owner-furnished Device prints "(owner furnished, contractor installs)" |
| App words name no contractor | Plot is sold to any contractor (owner's rule). SJPS bid set (set 7 jobs 03 and 04): "procured by owner ... require labor of install and configuration only", no company named | The owner status reads "Owner furnished, contractor installs" on the desk, the Legend, the CLI and the BOM |
| POPITs ride one data loop | Ptarmigan E401 A1: five "1PT" modules on one line "TO ADDITIONAL DEVICES"; cable 1 "multi-drop RS-485 communications cable"; E202 note 9 "connect single point zone module to the BSLC bus". Begich (set 9 job 03) E401 p12 the same. B299 guide 3.4 counts "all data expansion loops combined" (1,800 ft at 22 AWG) and 2.1 gives each B299 its points (address 0: 9 to 99) | Each closet's POPITs chain nearest first from the B299; one nearer the closet than the chain's end starts its own loop. B299s are counted by the loops' combined length and free point numbers; points number in tag order. The Cable Schedule runs each POPIT's leg from the one before ("Estimate: POPIT data loop from DPC-1-02") |
| The riser draws the alarm modules | Ptarmigan E401 (a NAPCO design) draws the relay output module (RM3008, note 6) beside the panel with its line to the DDC panel, and the single point modules on the panel's bus. Round 1 C01 (Bosch) left out the B299s, the B520 and the B308 the BOM bought (gap 9) | A panel's B299s in its own closet and the B520s the power check buys show in that closet on the riser and its wall; an output or relay module added as gear shows on the riser, off the network |
| A new powered detector gets its own POPIT | Ptarmigan E201 note 6: "all new non-addressable security devices shall each be connected to an addressable single point zone module ... located as close as possible to the device"; E401 A1 draws "1PT" at the glass break and the motion. D9127 data sheet: the POPIT powers nothing; DS1101i 23 mA, ISC-PDL1-W18G 25 mA at 12 VDC | I55 (DS1101i) and I56 (ISC-PDL1-W18G) on a D9127U in a 4" box by the detector, one 22/4 (D4) for the data loop and the panel's +AUX POWER. Codes I43 to I54 are fix 161's |
| A pair of doors' contacts share one point | Ptarmigan E201 general note 5: every device is its own point "with the exception of door contacts installed on double doors"; E201 and E202 plan notes: "double door contacts shall be daisy chained together and connected to (1) single point zone module"; E401 note 9 the same | A door contact set to 2 leaves buys a contact (4460A, BR13-HW) for each leaf on one point; an old pair on a POPIT takes one D9127U and its zone row says "double door contacts" |

### Owner's calls (fixes 162)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Labor for a POPIT spliced onto the loop | EDC's access calculator prices a monitor-only point's new wiring at 2 h (DPI ONLY: NEW WIRING) and its distance at 0.5 to 2 h; it has no row for a module on a bus. Ptarmigan round 1 priced 42 POPITs as home runs (339.7 h); the scorer judged 180 to 220 h by sense | The first POPIT on each loop takes the 2 h new wiring row and its distance; each one spliced on takes only its leg's distance row. Its mount, reconnect and set-up rows stay. Ptarmigan comes to about 225 h |

### Old tests updated with the owner's OK (2026-12-02)

| Test | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/device-status.test.ts:123 | `(owner furnished, EDC installs)` | `(owner furnished, contractor installs)` | SJPS bid set (set 7 jobs 03-04) names no company for owner-procured gear; Plot is sold to any contractor |
| test/kal612-fixes-117.test.ts:52 | `I4 ... (owner furnished, EDC installs)` | `I4 ... (owner furnished, contractor installs)` | Same |
| test/kal612-fixes-117.test.ts:55 | `I1 ... (owner furnished, EDC installs)` | `I1 ... (owner furnished, contractor installs)` | Same |

## KAL-612 fixes 163 (blind test set 10 round 1, item 163: doors and openings)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| A Mercury door Typical names its reader | Set 10 job 02 (round 1): 21 readers printed TBD on A48, A52 and A59 doors, whose row read only "Card Reader, OSDP". EDC buys the Schlage MT11 on its Mercury doors: OCVTS Jackson A33 (hub job 168), the Linden garage calculator (A38), the library's A49 | A47, A48, A50, A52, A55, A59, A60 and B9 to B12 buy a Schlage MT11 (Multi-Technology Mullion Card Reader, OSDP). `typical swap-part` still changes it per job |
| An operator opening with no reader | Set 10 job 02 (ASD multi-site, RSA Engineering) G001 hardware schedule: doors 101-A1, 101-B3 and A101-A3 take an automatic door operator and nothing else; G002 lands the ADO actuators on an "ADO Sequencer" that lands on the access panel. Ravenwood ES (job 03) E501: "incoming path ... inactive unless door unlocked and/or valid card read. Egress path always active". Camden CX-33 spec sheet 4465: 12 to 24 V AC/DC, 105 mA typical, 320 mA maximum, four dry inputs, three form C relays | D6: the buttons on a CX-33 in the junction box, powered from the operator's 12/24 VDC output (LCN 4640 cut sheet: "built-in 12/24 VDC power supply"); one D1 from a panel output closes the sequencer's enable; the exit button always opens the door |
| The operator door draws its sequencer, key switch and held open alarm | Job 02 G002: key switch "one per set (inner/outer)" on every reader door, note 7 "Local audible alarm through card reader to sound when door is propped open", note 9 ADO integration; Ravenwood E501 note 11 "Local audible alarm through card reader when door held open"; its main vestibule draws actuators, sequencer, exit device, reader, video intercom and key switch | A61 (A59 with the operator, buttons and CX-33; relay 2 back to a panel input unlocks before the operator moves) and A62 (A61 with an IX-DA released through a supervised input). The held open alarm is the reader's own beeper the panel sounds, so a note, not a part |
| A pair with a lock and power transfer on each leaf and a door station | Set 10 job 01 (Worcester South Division Fire Station, Perkins&Will Addendum 4) TY-500 detail 4 "DD-TYPE 1": "Dual with (2) DPS, CR, (2) PT, (2) EL/ELR"; TY-200 a video intercom "VI" at 121a.1. The pair Typicals with a station were all Verkada | A63: B9's pair (a lock and power transfer on each leaf, by others; contacts in series) with A52's IX-DA station on a supervised panel input |
| Who furnishes the door operator and buttons | 550 Madison D4, D5, E1 draw "Push to Open Button (By Others)" and the operator by others (the library's default). Job 02 J134-1 "Provide new wireless actuators for existing LCN 4600 series ADO" and Ravenwood E501's ADO actuators are the contractor's | `job operators <job> contractor` buys an LCN 4642 (push side mount, LCN 4630/4640 catalog) and Camden CM-45/4 push plates (4-1/2 in square, wheelchair symbol, "Push to Open"); default stays by others |

### Owner's calls (fixes 163)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| `--leaves 2` on a single-door Typical: what goes on each leaf | Job 02 G001 detail 2 draws a contact on each leaf of a pair, with the note "Other than main entry, all new electrified hardware shall be on one leaf". Job 01's main entry (DD-TYPE 1) puts a power transfer and a lock on each leaf | A contact on each leaf; one lock and one power transfer, and the reply says so and names B9 or A63 for a lock on each leaf. A Typical with no contact row is refused in words ("Plot can't make ... a pair") |
| The entry push button on a reader door: beside the reader or across the door | Job 02 G002: "install 48" AFF/AFG to top of box, next to VIC and/or CR"; the reader and station hold that spot, so Plot's mover sets the button under them (35 in on A61, 27 in under A62's station) | Beside the reader, under it, inside the 15 to 48 in reach range |

## KAL-612 fixes 164 (blind test set 10, item 164: cameras, paging and owner gear)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| A short schedule says where it prints | Set 10 job 01: the Camera Schedule printed on G01 under the Enclosure Schedule (its PDF page 9), but `schedule sheets <job> camera-grid` replied `changed: false` with no word, so the tester read it as never printing | A put-in that changes nothing names the Sheet and what shares it, and points at `--own-sheet` |
| A corner Typical for a camera that is not Verkada | Set 10 job 01: the engineer hangs five exterior cameras on "exterior corner mounting plates" at +10 ft (TY-501 detail 6, TY-600 camera schedule), model per spec. i-PRO's WV-QWL500-W takes the WV-S25xx outdoor domes on their attachment plate (operating instructions PGQX2359YAC6), and the WV-QCN500-W corner bracket takes the QWL500 with the camera on it (PGQX2393WAC1, method B) | N62: the WV-S25500-V3LN on the QWL500 over the QCN500, laid out as R11; the attachment plate comes with the camera and buys nothing. `block find` lists the job's own camera maker's Typicals first |
| The desk paging mic is a Block with its Typical | EDC's OWNCS design puts one NQ-ZPMS-G2 gooseneck in the main office on a CAT 6 home run, no admin phone (set 2 job 08, Nyquist PA p.6 and p.7, M-1-02); Bogen's NQ-ZPMS-G2 information sheet (one RJ45, PoE or PoE+, desk stand); set 10 job 03 placed one | A new job ships a PH Block (Paging microphone) on V41: the mic on its desk stand, a data outlet under the desk, one A1 home run |

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old | New | Evidence |
| --- | --- | --- | --- |
| test/systems-paging.test.ts:34 | V roster ends at V40 | V41 added | OWNCS Nyquist PA p.7 (set 2 job 08); Bogen NQ-ZPMS-G2 information sheet |
| test/new-project-defaults.test.ts:58 | no PH Block among a new job's Blocks | `PH: "lib-av-v41"` | as above |

## KAL-612 fixes 165 (blind test set 10, item 165: labor and measuring)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| Intercom mount and set-up once a site | EDC prices each school on its own quote tool: Beaufort's WHS and CMS calculators each carry M28 and M29 once. Anchorage (set 10 job 02, the engineer's one-line) has master stations at three schools; Plot priced one mount and one set-up | On a job whose sites are separate, `ac.intercom.mount` and `ac.intercom.setup` count once a site that has a master station; the hour a station past two counts within each site |
| Own labor line in an alternate | Anchorage ITB 2026-804, Add Alternate 2: a new pair of gym doors with no Device; `labor line` had no `--alternate` | `labor line --alternate N` prices the line in that alternate |
| Tier change in an alternate | Anchorage Add Alternate 1 (job 02 gaps, bug 3): "Controller, Mercury 1501 or 1502, qty -1, -1.5 h" beside the MR52 tier | The two fold into one line for the step between the tiers, which names the tier it replaces |
| Exterior door from its place | Worcester South Division fire station (set 10 job 01), door schedule TY-600: 121a.1 Vestibule (the outer pair), 100.9 Apparatus Bay (crew side door), T-1.2 Roof. All open outside; Plot counted them interior until "exterior" was typed | An entry door that is not inner, a vestibule's outer door or pair, and a roof door count exterior (C6 EXTERIOR) |
| Room items on the Demolition List | Ravenwood ES (set 10 job 03), demolition plans E101 to E105: 36 classroom intercom phones typed with `demo add --room`, priced as 36 head-end boxes (36 h) | A room row with no head-end words takes `demo.device` (0.5 h); a rack or other head-end gear in a room stays `demo.headend` |
| A detail measures at its own scale | Anchorage (set 10 job 02), the engineer's enlarged plans: one page holds details 1 to 9, detail 5 (Vestibule 101-A) printed at 1/8" = 1'-0" on a 1/4" page; drawings' viewports each keep their own scale. Plot had added views with their own scale (`viewport add --scale`) and floor areas for a page of several floors, but a placed PDF page read at one scale | `sheet area add/set --scale` gives a detail its printed scale; estimates and drawn home runs in it read at page scale times detail over page printed scale |
| No measuring across the page between details | Anchorage job 02: Plot measured vestibule doors 50 to 150 ft straight across the page to comm rooms in other details (gaps.md); the paper between details is no building | A closet in another detail, or outside the details, is not reached across the page; the length stays blank until pinned, drawn or typed |
| A route from a vestibule to its telecom room | Anchorage job 02: no route could run from a vestibule detail to its comm room, so every length was typed (175 ft). `sheet line-up` pins whole Sheets, not one detail | `sheet area set --pin x,y --ref B01 --to X,Y` lays the detail onto the floor plan; the cable measures across that plan to the closet's tag there or in another pinned detail ("across B01"). Plans with no details measure as before (set 1 and set 5 replays unchanged) |

### Owner's calls (fixes 165)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Hours for a kept speaker moved onto a new amplifier | No EDC paging calculator has a reconnect row (LENS PAGING 1.6 prices new speakers only; Nyquist E51 is per amp). EDC's access calculator prices an old point kept on its wire and landed on a new head end at 0.25 h (DPI ONLY, EXISTING, REUSE WIRING). Ravenwood ES keeps 44 speakers and horns on new NQ-A4060-G2 amps | 0.25 h a kept speaker on the LENS crew (`lens.keep`) |
| Hours for a door operator or a vestibule sequencer the job furnishes | No EDC calculator row; no maker's install guide found states install time (LCN 4600 guide; Locksmith Ledger's LCN 6400 and low energy operator write-ups; searched 2026-12-03). Anchorage's tester typed 8 h an operator and 3 h a sequencer, with no source | No hours: each is listed under No rate with its doors, and the hint says to add a `labor line`. An operator by others keeps only the door's own wiring rows |
| Exterior from an outside wall on the plan | Plot has no outside-wall line: traced Walls carry no inside or outside, and most jobs trace none | Read from the door's place words only; an outside-wall test waits for a building outline |

### Old tests updated with the owner's OK (2026-12-02), merge 53

| Test | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/device.test.ts:94 | default Stencil list ends paging at `"PA"` | adds `"PH"` after `"PA"` | Fix 164 ships the paging desk mic Block: set 10 job 03's real design buys a Bogen NQ-ZPMS-G2 desk paging station, and the agent doc names `device add --block PH` |

## KAL-612 fixes 166 (blind test set 10 round 2, item 166: doors and access)

| Rule | Evidence | Plot's pick |
| --- | --- | --- |
| Where A61's and A62's sequencer run lands | Job 02 and job 03 round 2 bug 1: "Output NO / Output C / Input / Input GND" are on no Mercury board (MERCURY_PORT: NO, C, NC, IN1 to IN4), so the panel check and `job check` failed every A61 and A62 | Red and Black on the board's NO and C, as A48's DO and D6 already land; White and Green on a spare panel input with no fixed name, as A59's key switch run. The relay is the door's own in Plot's port model, as for A48 |
| A kept operator on a door | Job 02 G001 Door Hardware Schedule: new operators at Begich 101-A (2), existing ones that stay at Romig R147 (2), West A126 (2) and C101; J134-1 "Provide new wireless actuators for existing LCN 4600 series ADO" | `--keep operator` (device status, or the Kept field): that door buys no operator; its push buttons stay bought. `all` still means reader, lock, contact and REX. A kept operator keeps no box and is no kept door for labor |
| A59's key switch | ASD G002 "Key switch, access control system, key switch by Div 28" (no model); Baxter E501 names none. A60 to A62 buy the Securitron KP1A (Securitron KP1 catalog) | Securitron KP1A on A59 too. This settles the fixes 150 owner's call's default the same way for A59; a job that wants the owner's cylinder types another model on the row |
| Held open alarm on every reader door | Job 02 task-full.md: "Per controlled door: ... local audible alarm at the reader when held open" (G002 sheet note 7); job 03 one-line note 11. Baxter (set 9 job 02, same engineer) says nothing either way; EDC's own A1 has no such note | A59 (the engineer's reader door) carries the plain note; A61 and A62 keep the note with the operator sentence; A63 takes the plain note (job 01 round 2 bug 3). A1 and the other library doors stay as they are |
| Panel findings with a shared tag | Job 02 round 2 bug 2: Begich's ACP-1-01 listed West's findings; `job check` printed "ACP-1-01:" with no school | Each finding carries its ACP Device; `panel show` and the hand edits filter by it, and `job check` leads with "West/ACP-1-01" when two buildings share the tag |
| A labor line covers No rate | Job 02 round 2 bug 3: seven sequencers stayed under No rate after "Install and program the ADO sequencer" | Your own labor line whose task or unit names "sequencer" (or "operator") takes that item off No rate |
| The intercom run's words | EDC's C34 reads "Cat6A field runs for intercom" (labor-rates.md), 1.5 h a run; job 02's stations run on A1, CAT 6 (round 2 bug 4) | The line names the cable pulled: "CAT 6 run ...", "CAT 6A run ...", or both joined by "or"; a run of no known cable keeps CAT 6A. Same hours |
| A view number before 1/32" = 1'-0" | Job 02 input page 4 (RSA WRR-E001): "1" then "1/32" = 1'-0"" read as 1" = 0'-11 5/8" | The fraction alone, as fixes for 1 1/16" already do; 1/32 and 1/64 count though they are past the standard list |

Open: a conduit drop to each door frame and a route from a vestibule detail to its telecom room (job 02 gap 5). No clean general command fits: the drop needs a per-door pathway with a length rule nobody's design gives, and the detail-to-closet route is a cross-Sheet cable length, which a merged test pins (bughunt-17, on the blocked list).

## KAL-612 fixes 167 (blind test set 10 round 2, item 167: NAPCO and intrusion)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| NAPCO single-point modules share the BSLC loop | Ptarmigan ES (set 10 job 04) E401 A1: six "1PT" on one line "TO ADDITIONAL DEVICES" from the panel's SLC OUT, cable 1 "multi-drop RS-485 communications cable"; E201 and E202 notes 1 and 9 "connect single point zone module to the BSLC bus"; E401 notes 4 and 5. Begich (set 9 job 03) E401 p12 the same. NAPCO tech FAQ 460: burglary SLC lengths are "per loop home run" (22 AWG: 126 devices at 250 ft, 84 at 500 ft, 42 at 750 ft; 18 AWG 625, 1,250, 2,000 ft; 16 and 14 AWG 1,000, 2,000, 3,000 ft). Round 2 measured 72 home runs, 17,265 ft | A NAPCO panel's GEMC-BSLC-1PT points chain nearest first from the panel, one run per closet and cable (a detector's 22/4 apart from a contact's 22/2); a module nearer the closet than the run's end starts a new run. Zones still number in tag order. The Cable Schedule runs each leg from the one before ("Estimate: BSLC loop from DPC-1-02"), the riser counts runs, labor prices legs by distance (fix 162's rule). `job check` notes a run past FAQ 460's length. Ptarmigan: G1 9,280 to 2,085 ft, D4 7,985 to 1,560 ft, labor 236 to 129 h with the tester's 1 h trim |
| A kept NAPCO point buys its module | Ravenwood ES (set 10 job 03) E505 note 7: "provide single-point module for door contacts and connect to SLC"; Ptarmigan E401 note 5: "each non-addressable device shall be connected to a single point zone module". Round 2: Ravenwood's 79 existing points sat on BSLC 1 and bought no GEMC-BSLC-1PT | An existing point on a new NAPCO panel's BSLC loop buys one GEMC-BSLC-1PT on the Bill of Materials and its mount in labor; its old wire stays, so it runs no new cable and is no leg of the loop. Ravenwood buys 79 |
| NAPCO batteries name a part and a count | NAPCO sells no battery: its supplies charge "sealed lead acid or gel" 12 V 7, 7.5 or 8 Ah batteries in pairs (GEMC-PS24V4A-R data sheet). The GEMC-NAC installation instructions' standby chart: two 12 V 7 Ah carry 254 mA at 24 V, four 505 mA (24 h, 10% de-rating); the HSKIT1416 holds two pairs. Ptarmigan E001 note 16: the contractor provides the battery calculations. Round 2 printed maker and part TBD | I43's batteries are the Altronix BT126 Plot buys for other board supplies; the BOM buys a second pair when the panel's own load (up to its 1.4 A) passes 254 mA. Ptarmigan buys 4 |
| A NAPCO cellular communicator when the set shows one | Ravenwood E505: "cellular communicator" on the one-line, note 9 "provide connection to cellular network". Ptarmigan E401: internal DACT on the existing phone line, no cellular; Begich (set 9 job 03) E001: "the DACT that is integral to the NAPCO burglary control panel". NAPCO StarLink data sheet A737: GEMC panels, dialer capture, 12 V and tip and ring, 71 mA | New Type I57: the I43 panel with a StarLink SLE-LTEV-CB on its dialer and aux. I43 stays the panel `job alarm napco` puts in (two of three NAPCO sets show no cellular) |
| A pair says it is two contacts; a BSLC plan's note runs the loop | Ptarmigan E201 and E202 note 1: "double door contacts shall be daisy chained together and connected to (1) single point zone module"; E401 note 9; note 1 "connect single point zone module to the BSLC bus using new wiring". Round 2: the zone row read like one contact, and every plan printed "Home run each cable to the closet" | A door contact on 2 leaves reads "Door Contact (GRI 4460A), 2 in series, one on each leaf" on the Intrusion Zone Schedule. General note 1 on a plan with a module on a NAPCO BSLC loop prints the loop words: each module's cable from the one before, the first back to the panel, every other cable home to its closet |
| Words on an alarm job | Ptarmigan round 2 gap 6: `--leaves 2` on I47 answered about a lock, a power transfer, B9 and A63; RO-1-01 printed Block Tag "BE"; `block find napco` suggested "Control Panel Head End (NAPCO GEMC-BURG256KT". E401 note 9: double door contacts daisy chained on one point | `--leaves 2` on an alarm contact (or a door Typical with no lock row) says Plot buys a contact a leaf, in series on one zone. An output module prints its own Block's prefix (RO), BE on the BE Block. A suggested Block name keeps its bracket closed |
| A NAPCO single-point module is a mount | Ptarmigan E201 and E202 note 1: "install new single point zone module in nearest accessible ceiling and reconnect door contact to module". Ravenwood round 2 gap 10: the 79 modules add no hours | Each NAPCO BSLC point adds one "single-point module" mount on the sensor mount row (0.25 h), kept or new |

### Owner's calls (fixes 167)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Which kept points get a module | Ravenwood E505 note 7 names door contacts only; Ptarmigan E401 note 5 gives one to every non-addressable device, and its E401 draws the old motion and glass break on a 1PT. Plot's NAPCO glass break, motion and monitor Typicals (I46, I48, I49) are non-addressable devices | Every kept point on a NAPCO single-point Typical (I46 to I51) buys one |
| NAPCO battery load | The only NAPCO standby chart found is the GEMC-NAC's (fire, 24 V); NAPCO's panel chart (WI1702) was not reachable. The 12 V aux comes off the 24 V supply, ratio unpublished | Read that chart, count the 12 V draw one for one as 24 V current (the safe side), and leave out the board's own draw. The owner may want 24 h or 4 h standby named |
| Which StarLink | A737 lists sole path SLE-LTEV, dual path SLE-LTEVI (cellular and IP) and the metal mercantile SLE-LTEV-CB; the GEMC already reports over IP on its NL-MOD | SLE-LTEV-CB, the commercial burglary model, cellular only beside the NL-MOD's IP path |
| BSLC loop wire size | The engineers call the bus an "RS-485 communications cable" with no size (Ptarmigan E401 cable 1); Plot's NAPCO contacts use G1, 22 AWG. NAPCO FAQ 460 allows a 22 AWG run only 500 ft with 43 to 84 modules on the loop, which a school's runs pass (Ptarmigan: 1,195 ft) | Keep 22 AWG (G1, D4) and note the long run in `job check` (not a fault), naming the 18 AWG length. The owner may pick 18 AWG as the NAPCO loop default |

## KAL-612 fix 168 (blind test set 10 round 2, item 168: cameras, closets, words)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| The i-PRO corner dome's surge protector | Set 10 job 01 (Worcester South Division fire station) round 2 gaps: N62 (corner) bought no surge protector while N9 (the same WV-S25500-V3LN on a wall) bought and drew a Ditek DTK-MRJPOES. i-PRO's WV-S25 outdoor dome Installation Guide (PGQX2433YAC6, "Protection from lightning"): "When cables are used outdoors ... install a lightning arrestor close to the camera, and make the length of the network cable between the camera and lightning arrestor as short as possible"; i-PRO knowledge base "Countermeasure for lightning surge": "A surge protector and a wiring box need to be installed close to the camera body" | N62 buys a DTK-MRJPOES (key 6) in its junction box, between the outlet and the camera, grounded, with note 3; its home run reads "To PoE Network Switch". Its wiring calls MK1 the attachment plate, as its part list does |
| One corner bracket a corner camera | Job 01 round 2 bug 2: 8 WV-QCN500-W for 4 N62 cameras; O01 draws one a camera. The "corner" words rule (hub job 159, System Surveyor) bought a second one on top of N62's own row | A Typical that buys its own WV-QCN corner mount (N62, R11) takes none more from a Device's corner words |
| `block find` on a job with no camera yet | Job 01 round 2: `block find corner` listed Verkada's R8, R13, R14, R23, N5 only; N62 showed only for "i-PRO corner" | With no camera placed, loose words that match more than one maker's cameras list up to 12 Typicals (corner: 11, five makers) |
| H01's board supply box words | Job 01 round 2 bug 1: "AL1012ULXB" ran past both sides of the DPS box and balloon 8 sat on "PD8UL" | A model word wider than the board's box sets the box's words smaller, down to 5 pt (job check's floor is 4.5), so they wrap inside it and the balloon goes under them |
| H01's battery count | Job 01 round 2 bug 4: Components said "BT126 (two)"; the page's Battery Standby table lists 4 on the Maximal33D and 2 on the AL1012ULXPD8 | The Components row counts the build's batteries of that model: "(six)" |
| The owner's switch on the riser | Set 10 job 03 (Ravenwood ES) E504: "PoE switch (ASD furnished, contractor installs)"; round 2 bug B3: after `gear set --by owner` the BOM said "owner furnished, contractor installs" but C01 drew "SW (by others)" | A switch set owner furnished prints "SW (Owner furnished, contractor installs)" in its closet's riser words, on two lines under SW |
| Furnish words name no company | Plot is sold to any contractor (builder rules; fix 160, rows above). Set 1 job 04 (Amity) replay: `gear set` usage still offered `--by edc`; the closet card read "By EDC", the riser "SW (By EDC)" | `gear set --by contractor`, `closet wall --network contractor`, `--patch-panels contractor` and `pathway --by contractor`; `edc` is still taken from older scripts and logs, and the stored value stays `edc`, so old job files read as before. The riser prints "SW (By Contractor)", an old job's "SW (By EDC)" included; the closet card and its words say "By you"; menus "Mark as yours" |

### Owner's calls (fix 168)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| A surge protector at every outdoor i-PRO dome | For: i-PRO's install guide and knowledge base (above); N9 already buys one. Against: Del Campo (blind 03) EDC's i-PRO calculator buys none for its exterior domes (row "The outdoor wall mount (N9)" above) | N62 buys one, as N9 and i-PRO's documents do. `typical edit --patch` takes it off a job that wants none |
| Riser word for the contractor's own switch | Schneider marks only what others furnish ("SW (By Others)"); an unmarked "SW" reads the same in Plot | "SW (By Contractor)", the word the BOM's "owner furnished, contractor installs" uses, so the riser says whose it is either way |
| `gear list`'s `by` value | It reports `edc` for yours; twelve merged tests read that value as data | Left as the stored value `edc`; the words around it say "you" |

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/first-use-2.test.ts:36, 57, 58, 82 | `SW (By EDC)` | `SW (By Contractor)` | Plot is sold to any contractor (fix 160's rows); set 1 job 04 replay typed `--by edc` |
| test/first-use-2.test.ts:61 | `Switch by EDC.` | `Switch by contractor.` | Same |
| test/closet-choices.test.ts:34 | `SW (By EDC)` | `SW (By Contractor)` | Same |
| test/closet-choices.test.ts:62, test/gear-overrides.test.ts:101 | `...: by EDC` | `...: by you` | Same; writing rules: speak to the reader as "you" |
| test/kal708-edc-network.test.ts:37 | `SW (By EDC)` | `SW (By Contractor)` | Same |
| test/agent-cli-closets.test.ts:33 | `SW (By EDC)` (typed by the user) | `SW (By Contractor)` (printed) | Same; old words read, new words print |
| test/kal612-fixes-164-gear.test.ts:80 | `--by is others, owner, edc or plot` | `--by is others, owner, contractor or plot` | Same |
| test/kal612-fixes-117.test.ts:119 | `--patch-panels edc.` | `--patch-panels contractor.` | Same |

## KAL-612 fix 169 (blind test set 10 round 3, item 169: intrusion, access, paging)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| A kept NAPCO point on new cable takes wiring hours, and its old wire comes out | Ptarmigan ES (set 10 job 04) E001: "replace all ... and all associated wiring", "existing raceway that contained security wiring may be reused"; E201 and E202 note 1: "connect single point zone module to the BSLC bus using new wiring", "reconnect door contact to module". Round 3: labor 135 h against the tester's 180 to 220 h; the note said kept sensors reuse their old wire while they took new cable | A kept point with a new cable takes the new wiring hours (as before) and the note says so. A kept point on a NAPCO BSLC loop also takes `demo.alarm.wire`, 1 h a run, to pull the old wire back to the old panel. Ptarmigan 134.85 to 200.85 h. Fix 167's row above ("its old wire stays") now holds only for a kept point with no new cable |
| A kept door operator leaves no hole in labor | Anchorage access (set 10 job 02) round 3: `labor show` listed 7 operators under No rate where 5 were kept | `labor show` skips an operator row a kept Device keeps, as the BOM does |
| Release and lockdown buttons have a part and a rate | Ravenwood ES (set 10 job 03) round 3: A57 and A58 printed TBD on the BOM and had no labor rate. Dortronics data sheet 0L-5211MGXE1 (5211 mushroom pushbutton: MP23 momentary 1 N.O. 1 N.C., /B black cap, xE6 engraved plate). STI product page SS2422LD-EN (Stopper Station, shield, blue, key to reset, LOCKDOWN, 2 form C); EDC's LENSLD1 is STI SS2400LD-EN, the same family (drawn-part-checks.ts). EDC access calculator (Mt Holly Brainerd calc xlsx) DPI ONLY column: H6 monitor only 0.25 h, H8 new wiring 2 h, H9 distance | A57 buys a Dortronics 5211-MP23/BXE6, A58 an STI SS2422LD-EN. Each button takes `ac.button.mount` (0.25 h, H6), `ac.button.wire` (2 h, H8) when it runs a new cable, and the distance step (0.5, 1, 2 h), plus the per-input set-up. Ravenwood 621.17 to 632.12 h, no rate holes |
| The NAPCO loop length reads the Devices' cable, and a run can be split | NAPCO tech FAQ 460 (18 AWG 2,000, 1,250, 625 ft). Ptarmigan round 3: E2 (18/2) typed on the contacts still read as 22 AWG; no way to split a 945 ft run | Each run takes its own thinnest wire, a Device's own cable before its Typical's, and its own length limit. New field BSLC Run (`--slcRun 1` to 99): modules with the same number chain on their own run. Ptarmigan: E2 on DPC-1-01 to DPC-1-21 clears that run; `--slcRun 2` on GB-1-01 to GB-1-08 splits 945 ft into 545 and 615 ft |
| One BSLC run is one riser group | Ptarmigan E401: one line from SLC OUT "to additional devices"; round 3: the riser split one run's G1 count between door contacts and monitor points | Door contacts and monitor points on one BSLC run share one riser group ("To Door Contacts and Monitor Points (Typ. of n):"), so the G1 count is the run's. Ptarmigan reads (3) G1 and (3) D4 |
| A bridged NQ-A G2 channel can run 25 V | Bogen spec sheets 740-00153C (NQ-A4060/4120/4300-G2) and 740-00152D (NQ-A2060/2120/2300-G2): "2-Ch. Bridged Mode 120W @ 70V/25V/8 ohms"; row "A Nyquist NQ-A G2 on one or two zones" above. Ravenwood round 3: 33 tap findings on kept 25 V speakers on a bridged channel | `job check` takes a channel's voltage from its zone's taps; only an unbridged channel is 25 V for sure. Ravenwood 33 findings to 0 |
| A kept speaker keeps its line's voltage | Ravenwood E-sheets give no voltage for the kept corridor speakers; Plot's 2 W @ 25 V default comes from new indoor zones (OWNCS, Schroth, New Hanover) | A speaker that is not new work takes no default tap; `device status existing` clears a 2 or 4 W @ 25 V tap Plot gave at add time and says so |

### Owner's calls (fix 169)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| Hours to take out a kept sensor's old wire | No EDC calculator row for alarm wire removal. Half of AC_DPI H8 (2 h new wiring) is 1 h; Mike Holt's guidance puts removal at a fraction of install | 1 h a run, on NAPCO BSLC points only. Bosch POPIT kept points (Begich, set 9 job 03) get none, so Begich's hours stay 446.25 |
| Which release button and lockdown station | Many makers fit; Ravenwood names no part. EDC sells STI stations as LENSLD1 | Dortronics 5211-MP23/BXE6 (stocked black mushroom, engraved) and STI SS2422LD-EN (the stocked LOCKDOWN Stopper) |
| A kept speaker's tap | Ravenwood shows none; a 25 V default would be a guess | Blank: the Typical's 1 W @ 70 V, field verify. Type `--tap` when known |

## KAL-612 fix 170 (blind test set 10 round 3: words, symbols and access)

| Rule | Evidence | Plot's rule |
| --- | --- | --- |
| A monitor point's plan symbol | Set 10 job 04 (Ptarmigan ES) round 3 gap 7: the MP Blocks (I49, door contact figure) printed "DPC" on B02, so a boiler relay read as a door contact. Coffman's E001 legend gives each relay its own code (BO boiler fail relay, PL phase loss relay) beside DC door contact | A monitor point Typical (I36, I37, I49, a copy, or MP-xx-yy) on the door contact figure prints its Block's code (MP) in both symbol sets; the Legend reads "Monitor point" |
| I57's Block in `block find` | Job 04 round 3 gap 7: I57 (NAPCO panel with StarLink) listed figure equipment, Other, EQ, where I43 listed alarmPanel, Intrusion, BP; I57's run is tagged BP-xx-yy | An alarm Typical with no role by code takes its cable rule's prefix role |
| A kept operator on the door detail | Set 10 job 02 (ASD three schools) G001 Door Hardware Schedule keeps the operators at Romig R147 and West C101 and A126; round 3 gap 3: A2/A3 keyed the LCN 4642 on every door though the BOM bought only Begich 101-A's | The operator row names the doors that keep theirs, "(existing at ...)", or "(existing)" when all do; the BOM was already right |
| `device status --help` and operator | Job 02 round 3 bug 2 | Usage and summary list operator |
| `gear list`'s `by` | Set 10 job 01 (Worcester) round 3: `gear list` still replied "by": "edc"; Worcester TY-010 marks the party "BY SECURITY SYSTEM CONTRACTOR". Fix 168 left this as an owner's call; this brief asked for it | `by` reads contractor; `--by edc` and old files still read as contractor |
| One Signo on A1 and A3 | Job 01 round 3: after two `swap-part --as` calls A1 read "..., OSDP, +24 VDC, 20NKS-00-000000" and A3 the same without "+24 VDC". HID Signo Install Guide PLT-03704 p3: terminal 1 "+VDC" at 12 V DC; "+24" was SE-011's own reader label | A Signo swap takes HID's words and carries no voltage from the old row |
| A QEL run homed to the lock supply | Job 02 round 3 bug 4: LPS1-1-01 read 0 mA on Begich ACP-1-01 though A2's L4 homes "To Lock Power Supply" and its note says "give it its own fused 24 V output"; the answer's G002 one-line puts the door lock power supply in the telecom room. Plot did not see the QEL run as a lock run (its terminals are QEL 1 and QEL 2, not + and -) and took every QEL as on a local PS914 | A door whose Typical homes its QEL run to the lock supply and draws no PS914 gets a lock output, and the lock supply counts the QEL. A Typical that draws a PS914 (550 Madison SEC-L07), or a door marked Exit Device Supply, stays as the 2026-10-02 ruling set it |
| The master station's run "in IDF" | Job 02 round 3 bug 5: K02 said the CAT 6 ends "to Patch Panel in IDF"; the job has no IDF and each school's master lands in its own main closet | A non-network Typical's "in IDF" words name the closet(s) its Devices land in (up to three, else "Telecom Room"), on a job with no IDF closet |

### Owner's calls (fix 170)

| Question | Evidence both ways | Plot's default |
| --- | --- | --- |
| QEL power on the closet lock supply or a local PS914 | For local: the 2026-10-02 ruling (550 Madison draws a PS914 at the door). For the closet: A61/A62 draw the QEL run to the lock supply, and job 02's one-line puts the lock supply in the telecom room | The drawing decides: a Typical that runs the QEL to the lock supply and draws no PS914 loads the lock supply; every other QEL door stays local |

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/kal875-engineering-parity.test.ts:176 | `expect(...).toContain(warning)` (an untyped bridged channel read as 70 V, so a 25 V tap warned) | `.not.toContain(warning)` | Bogen spec sheet 740-00153C: "2-Ch. Bridged Mode 120W @ 70V/25V/8 ohms"; the row above |

| test/kal612-fixes-135.test.ts:168 | `by: "edc"` | `by: "contractor"` | Worcester TY-010 "BY SECURITY SYSTEM CONTRACTOR" (set 10 job 01) |
| test/kal805-owners-panel.test.ts:50 | `"edc"` | `"contractor"` | Same |
| test/kal-677-nvr-by-edc.test.ts:29 | `"edc"` | `"contractor"` | Same |
| test/kal612-fixes-164-gear.test.ts:52, 80 | `"edc"` | `"contractor"` | Same |
| test/kal612-fixes-145.test.ts:132 | `"edc"` | `"contractor"` | Same |
| test/kal612-fixes-164.test.ts:117, 127, 134 | `"edc"` | `"contractor"` | Same |
| test/a39-relay-closet.test.ts:26 | `"edc"` (two rows) | `"contractor"` | Same |
| test/kal708-edc-network.test.ts:34 | `"edc"` | `"contractor"` | Same |
| test/rebuild-gaps-172-left.test.ts:97 | `/edc/i` | `/contractor/i` | Same |
| test/kal612-fixes-163-bugs.test.ts:43 | `..., OSDP, +24 VDC, 20NKS-00-000000` | `..., OSDP, 20NKS-00-000000` | HID Signo Install Guide PLT-03704 p3: "+VDC", 12 V DC; set 10 job 01 round 3 (A1 and A3 must match) |

## KAL-612 fix 171 (blind test set 10 round 4: Signo volts, loop cable, lock supply, symbols)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| A Signo swap's voltage | Job 01 round 4 bug 1: after fix 170 a typed Signo row named no volts, and `job check` failed "No voltage" on all 16 A1 doors. HID Signo reader family datasheet PLT-04831: "Operating Voltage 12V DC" for the Signo 20, 20K, 40 and 40K; A63's drawn reader already prints "+12 VDC" on its power terminal | A Signo by its HID number brings HID's words and "12 VDC", on every Typical alike: "HID, Signo 20 Mullion Card Reader, OSDP, 12 VDC, 20NKS-00-000000". iCLASS SE swaps keep their row's words, as before |
| The terminal rename hint on a typed swap | Job 01 round 4 bug 2: A3 (library A63, Schlage MT11) swapped to a Signo was told to rename "RS-485:A, RS-485:B, Power +, Power -". HID's own strip prints RS-485 A and B, +VDC and Ground (Signo install guide PLT-03704 p3) | RS-485 A/B, Data 0/1 and Power +/- are bus and supply names, never one maker's: no hint names them |
| Heavier cable on a loop module | Job 04 round 4 gap 3: E2 (18/2) on the 21 contacts of a 1,195 ft BSLC run took each one off the loop as its own home run, and Issue failed "E2 cable is not in Typical I47's wiring" 51 times; D1 on the D4 detectors the same. NAPCO tech FAQ 460 gives each BSLC run's length by wire size (22 AWG 750 ft, 18 AWG 2,000 ft at 42 devices); Bosch B299 guide 3.4 the same for POPIT loops (1,800 ft on 22 AWG, 4,600 ft on 18 AWG); the engineer's riser (E401) draws one multi-drop pair | A cable with the same conductors in a wire as thick or thicker (E2 for G1, D1 for D4) keeps a single-point module on its loop, from the module before it, and lands on the loop terminals of an alarm Typical. Fewer conductors or a thinner wire does not (loop-cable.ts) |
| `device set --cable ""` | Job 04 round 4: blank set the cable to "Not chosen yet", and only undo put the Typical's back | Blank stays "no cable": test/kal612-fixes-41-bugs.test.ts:78 pins `--cable ""` as the way to take a cable off, and no design says otherwise. `--cable default` goes back to the Typical's cable; the help and the guide now say both |
| The mount line for a monitor point | Job 04 round 4 gap 4: 78 mounts for 72 points; the six new MP points counted the point and its module. I49's note: "The controls contractor furnishes and sets each relay" | A monitor point on its own module mounts only the module: 72 for 72 |
| Plot's lock supply pick | Job 03 round 4 B3: `panel supply --plot` picked the Maximal33D at 9,800 of 11,000 mA (89 percent) once each QEL counted (fix 170), and the issue check refused it; the FPO250-M8 (16 outputs, 20 A at 12 VDC) carries it at 49 percent. Real sets: EDC's ClickUp jobs the AL600ULACM, Schneider 550 Madison a Maximal33D on 16-door panels, Schneider Galaxy one FPO250 a box (Package 4, SEC-J04 p. 26) | A supply Plot picked that its locks would load past 80 percent takes the next one up with as many outputs: AL600ULACM, Maximal33D, FPO250-M8. At 24 VDC only the Maximal33D (FlexPower manual P03-040: 250 W, so 20 A is at 12 VDC). A supply picked by hand stays |
| A1's reader prints TBD | Job 03 round 4 B2: A1 (library A5) printed "TBD / TBD" for its reader while nine other doors bought the Schlage MT11 | `job check` gives `readerModel`, a hint with the `typical swap-part ... --as "Schlage MT11"` line, when every other door Typical buys one reader. Plot never picks the reader itself (suite rules: plain rules, never a best guess) |
| A61's exit device by others | Job 02 round 4: A61's QEL defaults to by others. The engineer's set (RSA, G001 details 1 and 2): "New electrified exit device with latchbolt monitoring and request-to-exit switch. See Division 8 specs", each door's hardware group per spec 087100 | No change: the exit device is the door hardware supplier's (Division 8), as A61 has it. `device set --lockModel` or `job locks typical` buys it when the job says so |
| A monitor point named in words | Job 03 round 4 B1: a Block named "building alarm" (prefix MP) on I49 drew DPC until `block edit --symbol MP` | It prints its tag's letters (MP), else MP |

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/kal612-fixes-139.test.ts:118 | `..., OSDP, 20KTKS-00-000000` | `..., OSDP, 12 VDC, 20KTKS-00-000000` | HID Signo reader family datasheet PLT-04831, "Operating Voltage 12V DC"; set 10 job 01 round 4 (Issue failed "No voltage") |
| test/kal612-fixes-163-bugs.test.ts:43 | `..., OSDP, 20NKS-00-000000` | `..., OSDP, 12 VDC, 20NKS-00-000000` | Same |
| test/kal612-fixes-170.test.ts:121 | `..., OSDP, 20NKS-00-000000` | `..., OSDP, 12 VDC, 20NKS-00-000000` | Same (A1 and A63 still print one reader alike) |

## KAL-612 fixes 173 (blind test 11 jobs 01 and 04: Axis cameras, IR illuminator, owner mounts)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| The district's Axis cameras | NCC bid 8734-M7 Addendum 1 p.10-11 parts list (M3086-V x7, P3277-LV x6, P3287-LVE, P3748-PLVE x2, P4707-PLVE x2, Q1808-LE x2, Q4809-PVE x2; TP3108-E, T91H61, T91A64, T91E61, T94K01D); DLMS 8589-M6 p.3 and p.5 (P3818-PVE with IR at four spots, P3737-PLE on corners). Lens, power and size from each Axis datasheet (T10180096, T10214441, T10214434, T10209475, T10178522, T10193975, T10197090, T10162909) | Library N56, N57, N58, R54, R55, R56, P22, P23, Q24, each on the Schneider scene of its mount, buying the bid's mounts |
| The P3727-PLE and P3737-PLE lens | Axis datasheet T10165527: four 2 MP heads, 3-6 mm, 96° to 49° each, each head aimed on its own | Four heads (it was one 360° panorama), so `device view --outward` spreads them over the half circle away from a corner and the Camera Schedule prints "49° to 96° x 4" |
| An IR illuminator is no camera | DLMS 8589-M6 p.1 ("Cameras, mounts, and illuminators will be provided by the WPS"), p.3 ("Four (4) PoE IR-LED Illuminators"), p.5 ("P3818-PVE with IR Illuminator"); Q&A 2 "Should each IR emitter get its own cat 6 run? A: Please see the specifications" | Its own part kind and figure; no cone, off the Camera Schedule, the camera counts and the camera set-up hours; its own run, tag (IR-yy-zz) and riser and System Diagram words |
| Owner-furnished camera mounts | DLMS 8589-M6 p.1, as above | A mount from the camera's own maker prints "owner furnished, install only", no longer dropped |
| Two Devices on one cable tag | Job 04: IR-1-01's cable printed C-01-01 beside camera C-1-01's, and `job check` passed | `job check` fails `cables` with `sameTag` |

### Owner's calls (fixes 173)

- **Which illuminator.** The DLMS design names no model, only "PoE IR-LED Illuminators", and the district buys Axis. Plot's default is Axis's own PoE IR-LED, the T90D20 (01211-001; datasheet T10116709: 850 nm, 10° lens with 35°, 60° and 80° options, 802.3at Class 4, 20 W, IP66, 100 x 135 x 66 mm). The optional T90 wall and pole mount is not keyed: the unit's bracket comes on it. Change it with `typical swap-part` when a set names another.
- **The illuminator's plan symbol.** No design in the sets draws one: DLMS p.5 names it in words beside its camera. Plot letters it IR in a box, as legends letter a device with no glyph of its own (the boxed GB of fixes 151).
- **The P3748-PLVE and P3737-PLE corner kit.** The bid lists TP3108-E, T91H61 and T91A64 for the P3748-PLVE (Addendum 1 p.10-11); the P3737-PLE datasheet lists T94N01D, T91H61 and T91A64 for a corner, and the tester's DLMS corner used T91D61 in place of T91H61. Plot's R56 follows the datasheet's T91H61, as the bid does for its four-head corner.
- **Exterior labor class.** An illuminator takes the camera rule for indoor or outdoor hours; that rule reads Location words, and job 04's gap 6 (exterior cameras counted indoor) is left to its own fix.

## KAL-612 fix 176 (blind test set 11: structured cabling, BOM and labor)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| Copper drop labor | Job 01: 99 jacks, 0 h. Job 03: 66 data outlets and 15 WAPs under No rate. EDC Copper Calculator (Trenton McKnight, 6-11-2026): C157 misc 4 h, C158 drops by cable count x 16/15, 16/12, 16/9, 16/6 times (1 + A8:F8 + F9), C159 racks x 2 and ladder x 0.6, C160 ROUNDUP(jacks / 7.5), C161 Cablofil ft / 3, C23 rounds up | Calculator `cabling`: `cabling.copper.setup`, `cabling.drop.1` to `.4` by a wallplate's new data cables, `cabling.drop.factors` (average run past 120 ft, a warehouse), `cabling.test`, `cabling.rack` for a rack the drops land in (once, with the fiber rows), `cabling.tray`, `cabling.ladder`, `cabling.copper.round` |
| J-hooks | The calculator buys "J-hooks 2"" (ROUNDUP(runs / 3)) with no labor row; job 03 T-010 hangs them every 5 ft | The BOM buys a hook at each spacing along your own J-hook routes, plus one at the start; no hours of their own |
| Cable tray | Job 03 responsibility matrix, "Wire basket tray through corridors"; calculator C161 | BOM: basket tray in 10 ft sections by width; labor a third of an hour a foot |
| The jack and box at a WAP | Trenton BOM tab: 57 single-port surface-mount biscuits and 57 Cat 6A keystone inserts for 57 WAPs; job 03 T-010 SURF-1 surface box at each WAP; library W5 (ClickUp rebuild 172) | A WAP whose Typical's parts buy neither gets a Leviton jack a cable and a 41089 surface box. Data outlets already buy their faceplate and jacks |
| Ground bar, ladder rack, sleeves | Job 03 T-400 (busbar at 84 in. AFF, PBB and SBB, rack bonding), 18 and 24 in. ladder rack over the racks, 4 in. EZ-Path sleeves. Harger TIA-607 bars GBI14412TMGB and GBI14212TGB; CPI Universal Cable Runway 10250-712, -718, -724 (10 ft); STI EZ-Path Series 44+ EZDP44S2 | `gear add` offers TMGB, TGB, LADDER12/18/24 and SLEEVE |
| The owner's switch in a new building | Job 03 bug 4: a new fire station, a 42U rack the contractor buys, printed "the owner's existing PoE switch" | No "existing" when the closet's rack is one you picked and buy, its wall is new, and the job keeps nothing old. A rack Plot picked keeps the old words (bughunt 6, rebuild gaps 159 pin them) |
| A Device added with no Sheet | Job 03 bug 5: `device add --closet MDF` (floor 2) tagged AMP-1-01 | It takes `--floor`, else its closet's floor |
| An owner-programmed Nyquist device | Job 02 B4: the district programs its own system (Addendum 3 Q11); 570 owner devices at the set-up rate. Nyquist calculator E51 is 1 h set-up and 1 h install; EDC's Verkada calculator splits mounting (cabling crew $160) from set-up ($225) | An owner-furnished Nyquist device takes `nq.device.install`, 1 h at the Nyquist cabling crew |
| A line's words after its hours change | Job 02 B4: nq.device at 1 h still read "1 hour set-up and 1 hour install" | Such a line reads "set-up and install, 1 hour" once its hours differ from Plot's |
| Exterior cameras in labor | Job 04 gap 6: 11 cameras on exterior Typicals (N2, `exterior: true`) counted indoor for "gym", "playground" | A Typical with an exterior view, or the camera's own outdoor cable, counts outdoor unless the Location says inside, interior or indoor. The Camera Schedule's word stays the cameras' rule |
| A lift you ask for | Job 04 (the vendor pays for lifts), job 01 (added by hand) | `labor set --lift day|week|month|months|none` |
| A by-others switch typed a model | Job 02 B3 | Not reproduced on this code: the switch stays by others (pinned in test/kal612-fixes-176.test.ts) |

### Owner's calls (fix 176)

- **Hanging a WAP, 0.56 h.** The Copper Calculator prices the WAP's cable as a drop and has no row to hang the AP. The same book's "WAP removal & reinstall" (Bill of Materials D29, =175*8*4, 32 h for 57 WAPs) gives 0.56 h. Hanging alone may be less; a company sets its own with `labor set --rate cabling.wap`.
- **A copper backbone.** No EDC calculator has a row for a 25-pair riser, and no industry unit was found that we could cite (NSCA, NECA and forum sources gave pull rates only). Plot prices each 4 pairs as one single-cable drop (C158, 16/15 h), times 1 + the calculator's riser factor (D8: floor by floor 1.0, between buildings 0.2). Job 03's B1 (25 pairs, floor 1 to 2): 14.93 h.
- **Ground bars and sleeves take no hours.** The Copper Calculator book's only penetration line is a $6,600 lump for the whole job (Bill of Materials D28), and no calculator has a grounding row. They go under No rate for a `labor line`.
- **The Nyquist install hour at the cabling crew's $160**, not the set-up crew's $225: the Verkada calculator's split, since the Nyquist calculator prices E51 as one $450 line.
- **Run factors leave out what Plot can't see**: lifts (C8), voice terms (A8), data terms (B8) and the building's occupancy (D8 other than a warehouse). Short runs (F9's -0.1) take nothing off.

## KAL-612 fix 175 (blind test set 11: paging, station alerting, Axis audio)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| A speaker dropped on V11 by name | Job 03 bug: SPK split between LENSSPKR2 and the bare Bogen S86T725PG8WBR. A speaker dropped with `--typical V11` or along a path (`device along`) took no model, so the BOM bought both speakers. EDC's own number for that detail is LENSSPKR2 (KAL-776, NWR7 and Amity) | `--typical V11` and a speaker placed along a path take LENSSPKR2, as a plain drop does. Any other `--typical`, or a typed `--model`, keeps its own |
| Indoor horns priced as outdoor | Job 03: 7 horns in the apparatus bay and 1 in the compressor room took the outdoor horn row. The design's T-020 lists horns for "the apparatus bay and loud rooms"; only the 3 on the front apron are outside | A horn whose Location names an apparatus bay, compressor, mechanical, electrical or boiler room, corridor, lobby, loading dock or a room number takes the indoor row, unless an outdoor word (exterior, outside, roof, canopy, yard, parking) is also there. 176 owns the general labor rule |
| V36 strobe on a zone | Job 03 bug 3: each BCN home-ran with zone 2's tag and a "Type V35" home, and its U3 pair had no far end (576 ft). Bogen VAR1 sheet: it sits on the 70 V line and closes its relay; V36 draws the strobe on its own box beside it | V36's line is the zone's line ("ZN-yy-zz", To Amplifier, 70 V Zone Output): a strobe rides its zone's loop with that zone's tag. Its U3 pair is a local leg, relay to strobe, tagged BCN-1-01-U3, about 6 ft |
| SPT15A coverage | Job 03 bug: `paging coverage` had no chart for the Bogen SPT15A. Bogen SPT15A spec sheet: "121 dB @ four feet on axis with 15 watt input", its SPL table 97 dB at 64 ft on 15 W, taps 15/7.5/3.8/1.8/0.9 W at 70 V; on the table's 30 W footing that is 100 dB (the same 95 dB clear page as the BDT30A) | About 80 ft at 15 W, 57 ft at 7.5 W. Bogen loss-chart reading is unchanged |

### New library Typicals (fix 175, owner OK 2026-12-02)

V42 to V48 join the library. Each passes the circuit checker and draws every conductor (test/systems-paging.test.ts, test/typical-gen-av.test.ts, test/kal612-fixes-175-typicals.test.ts). Where no source gives a number or a voltage, the row or the note prints TBD; nothing is guessed.

| Typical | What | Evidence |
| --- | --- | --- |
| V42 (src/document/typical-gen/presets/av-axis.ts) | AXIS C1710 display speaker on one CAT6 PoE+ run (25.5 W), and its AXIS C8310 volume controller wired from the speaker's I/O block, no home run of its own | Job 02 bid pages 60 to 66 and Addendum 3 Q21 ("from an output on the display speaker to an input on the volume controller", at light switch height below the speaker). Axis C1710 and C8310 datasheets; Axis help: the C8310 takes pins 1 to 4 (GND, 12V, I/O, I/O) and its power from the host. The VC run is code U2 (CAT6): the default cable code list is pinned in test/typicals-model.test.ts:37, so no new code |
| V43 | AXIS C1720 mini display speaker on a TC1604 wall mount (TC1605 for a ceiling) | Axis C1720 datasheet |
| V44 | AXIS D4200-VE strobe speaker, TD4802-E weathershield outside | Axis D4200-VE datasheet; job 02 bid |
| V45 (av-purvis.ts) | Purvis 8 in recessed speaker with red/white LED ring (315-141001-131-RW) on mount 315-130360-131: the zone's 70 V line, plus an 18/2 light pair home to the ARXM | Job 03 T-020 "Loudspeaker with beacon light", 2x2 drop tile, conduit box to box; Purvis bills of material (Washoe County 2024, Worcester bid 8856-W7) for the numbers |
| V46 | Purvis Dorm Remote (Color) 315-410000-131-C at +48" in a 2-gang box, CAT6 to its DRG port | T-020 DR row; Purvis FSAS equipment page (the DRG serves the dorm remotes) |
| V47 | Ambient noise sensor at 12'-0", junction box above the ceiling, shielded pair (U4) to the ARXM | T-020 NS row; T-504 notes 9 and 10; Purvis FSAS equipment page |
| V48 | Purvis head end in its 18U rack: SCU (315-030004-131-NN) on the dispatch network (by others), 250 W amplifier (315-070304-131), ARXM 8 zone / 8 relay (315-442000-131-8/8) to the zone lines, beacon light pairs and noise sensors, DRG 8 port (315-400001-131-8) to the dorm remotes | T-020 "Station Alerting / Paging Combined-Use Purvis Symbol List", T-400 rack space; Purvis FSAS equipment page; the two bills |

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/kal612-fixes-150.test.ts:55 | `block find P3737` gives R50 | R50 and R56 | DLMS 8589-M6 p.3 and p.5: the P3737-PLE on the outside corners (blind test 11 job 04) |

## KAL-612 fix 174 (blind test set 11 job 01: Axis door controllers, the A8207 door station, Genetec licensing)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| An AXIS A1210 at its door | Worcester NCC bid 8734-M7 (set 11 job 01): Addendum 1 p.10-11 buys "Door Controller, Powered By Genetec A1210, Sy-A1210G", 5 for 5 doors; spec p.6: "mounted inside the building, directly above the door it controls". AXIS A1210 datasheet (459934): PoE 802.3at Class 4, reader 12 V 500 mA, lock 12/24 V by jumper at 900 mA on PoE, relay NO/NC, 2 OSDP readers or 1 Wiegand, one door. AXIS A12 wiring drawings (519201): READER A/D0, B/D1, LED, BUZZER, +12V, GND; DOOR IN DPS, REX; I/O 1, I/O 2; RELAY NC, COM, NO. Install guide (424913): "installed within the protected premises (secured area)" | Family Axis: `panel set --model A1210` or `Sy-A1210G`, one door, wet lock relay (no lock supply), no enclosure, bought once under Head End. `panel at-door --model A1210|Sy-A1210G`; an Axis door Typical, or a Mercury door on a job whose words name Genetec, takes one by default. A Mercury door fits it (the A12 drawings take any OSDP reader, a dry contact and a relay lock) |
| A64 and A65 | Bid p.10-11: HID Signo 40 40KTKS-00-000000 x5, Resideo 950W x10, AXIS A8207-VE Mk II 02026-001 x1, AXIS A9801 5801-141 x1; spec p.6: contacts on an NC input, strikes fail secure, "An output from the Video Station must be wired to an input on the door controller through the AXIS A9801 Security Relay", "The built-in card reader must be wired to the ... door controller". A9801 datasheet (509290) and guide (110607): 11-13 V from the station's 12 V output, 16-20 AWG at most 15 m, "placed on the secure side of the door" | A64: reader, contact, strike on the A1210 relay, no REX. A65: A64 plus the A8207 on PoE+ (CAT6 to the switch), its reader on G4 to the A1210, D1 from its 12 V and I/O to the A9801, E2 from the relay to the A1210's I/O 1. A third-party station door (A41) on an A1210 lands its release on I/O 1 too |
| A panel of any make at its door | Gap 2: a Mercury ACP placed at the door read Location "MDF" and measured its door's cables 95-145 ft to the closet | A placed ACP whose Location begins "At door" hangs there, and its doors' cables run to it |
| Genetec licensing | Bid p.3-4: GSC-Om-E-1C x21 for 20 cameras and the A8207; Addendum 1: x23 for 22 cameras and the A8207; no base package, no door license; Q&A 1 and 2: the district runs Genetec and provides the head end | A job is Genetec also when its Systems line or a Sheet note names it, or a panel is a Sy-A1210G. An AXIS door station takes one camera license. No GSC-Om-E when the words say the Security Center is existing or the owner's. An Axis door buys no Verkada license or card |
| B1: an intercom door and `panel at-door` | Gap B1: the A41 door was skipped ("its intercom runs it") and then landed on the platform exit's AC12 40 ft away with No port and Two systems | Only an intercom that runs its door itself (a Verkada TD, or every cable on its own parts) is skipped. Plot lands no door on a controller at another door by itself; a door named to it still goes |
| B2: inside the building | Gap B2: AC12s at x 31.4 and 13.6 outside the east and platform walls. Spec p.6 "inside the building" | The controller lands a step from the door toward the Devices nearest it |
| B3: an HID reader on a Verkada door | Gap B3: "Two systems" on 4 doors after `typical swap-part A6 2 --as HID ...`; the AC12 takes other makers' OSDP and Wiegand readers | A door whose cables land on Verkada's own port words (DPI, REX1) stays Verkada |
| B4: a controller at its door with a blank Cable | Gap B4: `job check` said no cable takes it home while the Cable Schedule listed its A1 | A blank Cable on a controller at its door is its CAT6; only none or an empty list warns. A panel outside the closet keeps the warning (test/kal-775-lopatcong-round-4.test.ts) |
| B5: the Pathway of a self-run intercom door | Gap B5: LU-01-04 and IC-D-01-04 read "to the controller at the door" beside 55 ft runs to the closet supply | A cable runs to a controller at a door only when its door lands there. A cable whose home is a switch runs to the closet |

### Owner's calls (fix 174)

- No REX on A64 and A65: the bid buys none, and its doors exit freely; the notes say to turn off forced-open alarms. A job with a REX picks another Typical.
- The strike is generic ("Electric Strike, Fail Secure, 12 VDC", no part): the bid leaves it to the vendor.
- One contact a door, not the bid's two (10 for 5 doors): the bid does not say why, and Plot's other door Typicals buy one.
- The A8207 face size (4.6 x 13.4 x 2.6 in) is as drawn, `check`: Axis prints none on its product page.
- On a job that does not name Genetec, a Mercury door still takes an AC12 at the door, as before (the Ringwood design); `--model A1210` puts an A1210 there.

| test/labor-estimate.test.ts:22, 70, 71, 101 | A WAP under `noRate` | A viewing station (VS) under `noRate`; the WAP now has hours | EDC Copper Calculator C158 (a drop 16/15 h) and the same book's Bill of Materials D29 (WAP hang); set 11 jobs 01 and 03 |

| test/systems-paging.test.ts:34 | V roster ends at V41 | V42 to V48 added | V42 to V44: blind test set 11 job 02's parts list (bid pages 60 to 66) and Addendum 3 Q21; Axis C1710, C8310, C1720, D4200-VE datasheets. V45 to V48: job 03's T-020 symbol list, T-400 rack, T-504 notes 9 and 10; Purvis's FSAS equipment page and two Purvis bills of material (Washoe County 2024, Worcester bid 8856-W7). TBD, not guessed: the noise sensor's part number (V47 row "Purvis, TBD"), the LED ring's voltage (V45 note 2, V48 note 5), the dorm remote's power (V46 note 2; test/spec-facts-library.test.ts, already failing, now also lists V46 "voltage"), and the elapsed timer's start / stop / reset controller (no Typical) |
| test/typical-gen-av.test.ts:77 (dashed box words) | no V44, V45, V47, V48 keys (default "Junction Box") | V44 "4\" Square Box", V45 "Recessed Speaker Mount", V47 "Junction Box Above Ceiling", V48 "Station Alerting Rack" | New keys only, as V37 and V38 were added: the D4200-VE's box (Axis bracket: 4 in square), Purvis's speaker mount 315-130360-131, T-504 note 9 (box above the accessible ceiling), T-400 rack space |

### Owner's calls (fix 175)

- Neither Purvis bill lists an ambient noise sensor: V47's row prints part number TBD until Purvis gives one, and its cable is Purvis's call.
- The LED ring's voltage and wire, and whether the ARXM relay feeds it or only switches it, are in no source found: V45 and V48 print it TBD.
- Whether the DRG port powers the dorm remote is in no source found: V46 prints its power TBD, and the spec-fact check asks for its voltage.
- Dorm remote to DRG on CAT6 follows the DRG's network ports on the FSAS page; no Purvis wiring sheet was found.
- The elapsed timer and its start / stop / reset controller (T-020 ET rows) are left open: the Purvis Turnout Timer (315-210006-131-TT) is on the bills, but no source names the controller or how the timer is wired, so no Typical was built.
- Job 03's speakers: the 18 placed with `--typical V11` now take LENSSPKR2 (Bogen S86T725PG8WVR), as KAL-776 gives every new V11 speaker, so the Bill of Materials buys one speaker. V11's drawing keys the library's S86T725PG8WBR (the same S86 cone and T725 transformer on Bogen's BR terminal strip; the WVR has a recessed volume control), a part EDC does not sell (KAL-776: NWR7's 24 rows and Amity's quote all buy LENSSPKR2). Making every speaker buy the drawn WBR would undo KAL-776 and break test/kal776-speaker-default-model.test.ts:27-30, so it stays the owner's call.

## KAL-612 fix 178 (blind test set 11 job 03: Purvis station alerting; the cable tag check)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| A paging zone loop shares its tag | Fix 173's `sameTag` check failed every zone loop (Amity set 1 replay, step 38: "ZN-01-01: AMP-1-01, SPK-1-01 ..."); merged tests bughunt-17:161, bughunt-28:86, existing-speaker-wire:52, cli-e2e-2:118 and kal612-fixes-143:170 pin that a zone's legs share its tag | `sameTag` skips Devices on one line: a zone's speakers and its amplifier, or one bus or coax chain. Separate home runs on one tag still fail. Amity's step 38 matches round 38 again |
| Tags restart per building | KAL-632 (Isaiah, 2026-11-16) and `tag-buildings.ts`; job 02 gaps B3 (one tag in two schools failed `job check`) | `sameTag` compares runs inside one Building; a Device with no Building is checked against all, as `tagTakenBy` does. A clash names its Building when the job has two |
| Purvis is its own head end | purvis.com FSAS page: the ARXM "adds audio zones and dry contact relays", 4 or 8 zones and 8 or 16 relays, more modules can be added; the DRG is the "communication path between the SCU and the Dorm Remotes". Washoe County bills: 2024 Reno airport (ARXM 8/8 x2, DRG 16-port x1 for 10 dorm remotes, one 250 W amp 315-070304-131); 2021 Truckee Meadows (ARXM 12/8 one a station, DRG 8-port x11 for 49 dorm remotes) | `closet amps` suggests the V48 head end, no Bogen amplifier; V48 has a channel for each zone it lists; `job check` asks for no Nyquist controller; the BOM buys one ARXM for each 8 zones or 8 beacon relays, one DRG for each 8 dorm remotes, one 250 W amplifier for each 200 W of speakers |
| Dorm remotes land on the DRG | V46's run goes "To Dorm Remote Gateway (DRG) Port"; FSAS page, as above | Land all puts each dorm remote on "PA-x DRG port n" of its head end, not on a switch, and measures it to the head end's closet |
| V48 prints only its own runs | Job 03 bug 4: "NS-02-01: ANS-2-01, PA-2-01" | V48's beacon, noise sensor and dorm remote runs are marked the far Device's (`fieldRun`); a job saved before opens healed |
| Purvis rows name Purvis | Job 03 bug 7; Purvis part numbers from the Washoe bills | The maker reads Purvis and the part number prints; only the noise sensor's unknown part prints TBD |
| A TBD on purpose does not fail Issue | V46's note "Dorm remote power: TBD. Get from Purvis ..." (fix 175 owner's call); job 03 bug 6 | The voltage fact counts a note that types power or voltage TBD. This replaces fix 175's "the spec-fact check asks for its voltage" |

### Owner's calls (fix 178)

- **The DRG size.** Purvis sells an 8-port and a 16-port DRG (Reno bought one 16-port for 10 remotes; Truckee Meadows 8-ports). Plot buys 8-ports, the part V48 keys, one for each 8 dorm remotes. Swap the part when a set names the 16-port.
- **Amplifiers by watts.** No Purvis source says how many speakers one 250 W amplifier carries (Reno: one for about 69 speakers). Plot loads it to 80% (200 W), as Bogen's rule does for its own amplifiers.
- **Purvis labor (Nightly).** Purvis's bills price the install as one lump sum (Reno $58,840; Truckee Meadows about $25,000 a station), with no hours, and no EDC calculator has a Purvis row. A dorm remote takes the LENS tool's per-item wall hang, 5/6 h (`lens.dormRemote`, as `lens.clock`), plus its CAT 6 run as one data drop, 16/15 h (`lens.dormRemote.run`, Copper C158, as the tester asked); a noise sensor takes 1 h with its pair (`lens.noiseSensor`, as `lens.volume`). They were Nyquist devices with a Nyquist CAT 6 run, 4.9 h each (job 03: 122 h for 22 remotes, 3 sensors and 4 strobes; now 44.8 h for the remotes and sensors).
- **Left open.** The VAR1 strobes still price as Nyquist devices; the Purvis head end still prices as a Nyquist controller with training on a job that also has a Nyquist head; a V45 on its own Block keeps the speaker cable rule (job 03 bug 9); paging mics stay Bogen.

## KAL-612 fix 179 (blind test set 11 round 2: jobs 01 and 04, access control and cameras)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| An AXIS A1210 has its own labor row | Job 01 gap 7 and bug B1: five Sy-A1210G read "Controller, Verkada AC12" and two "System set-up, Verkada" dollar lines on a job with no Verkada. EDC's access calculator picks its column by system, Verkada or i-Pro (every other system; labor-rates.md); row 26 is its 2-door controller (V2.1.3 B26 "2 Door" beside HEADEND.TROVE_4DOOR): Verkada AC12 1 h, i-Pro 1.5 h | `ac.board.axis`, "Controller, AXIS A1210 at its door", 1.5 h of the head-end tech, at its door or in a closet. Set-up and project management on the i-Pro rows as hours (1.2 h a door, 4.8 h a job, 0.2 h a door), worded "System set-up, Genetec" for a Sy-A1210G, else "System set-up, Axis" |
| Cameras added to an existing Genetec Security Center take hours | Job 01 gap 7: "Every recorder is by others, so the VMS set-up is theirs and adds no hours"; the tester typed 12 h for Genetec enrollment. NCC bid Q&A 1 and 2: the district runs Genetec and provides the head end. Plot already counts `ipro.vms.add` for other owners' existing recorders (blind test set 8 job 02, fixes 134) | When the job's words say the Security Center is existing or the owner's (the test the licenses already used, now `genetec-existing.ts`), the new cameras take `ipro.vms.add`, 8 h for each 32 |
| The recorder follows an existing Security Center | Job 01 bug B2: NVR-1 stayed "contractor" and asked for a model while the license count read the same note as existing; the tester set it by others by hand | Those words make each closet's recorder the owner's, as `job recorder owner` does. `gear set ... NVR-1 --by contractor` still wins |
| A surge protector is never owner furnished | Job 04 bug B5. DLMS bid 8589-M6 p.1: "Cameras, mounts, and illuminators will be provided by the WPS. All other materials will be provided by the Vendor." Yonkers School 35 (set 7 job 02, spec 1.01 b): the owner furnishes the devices and controllers, the contractor wire, conduit and boxes | On `job furnish owner`, a surge protector row (by its part kind or the word "surge") is bought, as the box and the wire are. The camera's own maker's mounts still print "owner furnished, install only" |
| The Axis corner detail names its mount | Job 04 nit: R56 read "Wall Mounted - Exterior". DLMS p.3 lists the spots as "Exterior Corner"; Schneider's Galaxy N14 captions the P3727-PLE on its corner kit "Corner Mounted - Exterior" | R55 and R56 read "Corner Mounted - Exterior" |

### Owner's calls (fix 179)

- The A1210 takes 1.5 h (the calculator's i-Pro 2-door row), not the AC12's 1 h beside it, though both are one-door PoE controllers over the door: the calculator chooses the column by system, and Plot already prices every system but Verkada on the i-Pro column.
- The P3737-PLE keeps "Panoramic Camera" in its key. Axis names it "AXIS P3737-PLE Panoramic Camera" on its product page and datasheet, and calls it a "4x5 MP multidirectional camera" only in its tagline (axis.com, read 2026-12-08), and test/kal612-fixes-130.test.ts pins Axis's name on R50. The evidence splits, so the word stays Axis's product name.
- The corner detail still draws P3's overhang labeled "Exterior Soffit" above the wall, where the conduit enters: the scene is P3's, and no source names the surface over a corner camera.
- Not built: a hint that offers P23 (the P3818-PVE panoramic) where a view looks panoramic. Plot has no plain rule for when a view is panoramic, and the brief says never guess; `block find <job> panoramic` lists it.
- Not changed: an A1210 job on an existing Security Center still prices its head end as a new access system (C23 NEW, a training half day). Synergis may be new on an existing Security Center; the bid does not say.

## KAL-612 fix 180 (blind test set 11 job 02 round 2: Axis network audio)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| The C8310's lead is no home run | Round 2 bug B1: each V42 volume controller's U2 measured to the closet (205 runs, 22,550 ft, 23 boxes, "Call Switch CAN Bus") and drawn "(31)U2" on the riser. Axis C8310 datasheet (02741-001): powered "from the device that the AXIS C8310 is connected to", on a 4-pin block "connected to a network audio device", "Recessed-mounted in single gangbox". Worcester Addendum 3 Q21 and bid page 66: wired from an output on the display speaker, at light-switch height directly below it | A cable with no home whose ends are the Device's own speaker and its own volume controller (volume-leg.ts) runs on the wall: Pathway "Estimate: on the wall, speaker to volume controller", the drop between the two mount heights plus a foot at each box (6 ft on V42), To "DS-1-01 Volume Controller". It stays off the riser and the closet counts. V42's lead takes its own on-demand code U8, "Volume Controller Lead (From Its Speaker)", CAT 6, so the BOM names it |
| A speaker with its own volume controller is the speaker | Round 2 bugs B2 and B4: a V42 Device counted as a wall volume control, so labor priced 205 display speakers on `lens.volume` ($300 an hour) with no run, and Issue asked "Feed Zone 1 from an amplifier" on an all-PoE zone | A Typical is a volume control only when it has its own attenuator and no speaker of its own (V9 keeps its rule). V42 is an IP speaker: no amplifier is asked for |
| Axis network paging labor | Round 2 bug B2. The Nyquist calculator's per-device row (E51) and CAT 6 run (E48) are EDC's only rows for a network paging device; the LENS rows price a 70 V speaker with its wire as parts | An Axis PoE paging device (V42 to V44, V49) takes `nq.device` (or `nq.device.install` when the owner furnishes it) and `nq.run` for its new CAT 6 on any job, not only a Nyquist one. Its volume controller is `nq.volume` |
| Outside speakers page the outside | Round 2 bug B5: 12 exterior strobe speakers (D4200-VE with visors) and "no horn outside" at all five buildings. Worcester bid pages 63 to 66: 19 exterior strobes with TD4802-E visors, no horns | A paging speaker whose Location says exterior, outside or outdoor counts as an outside horn for the hint |
| Jack, plate and boxes at a network paging device | Round 2 gap G2: the tester typed 365 jacks, 365 plates, 345 square boxes, 205 single gang boxes and 12 weatherproof boxes. Bid pages 66 to 69: the contractor furnishes "any required installation hardware not included with each device", keystone jacks and wall faceplates, IP66 / NEMA boxes outside. Fix 176's AP outlet rule (ap-outlets.ts) | Each new Axis network paging device buys a Leviton 61110-RW6 jack a run and a 41080-1WP plate (none outside, where the cable ends in the weatherproof box), unless its Typical buys an outlet. On a job the owner furnishes, the contractor also buys the back boxes the Typical draws by others, as contractorBox does (Yonkers spec 1.01 b.1), by size and with TBD maker and part |
| An Axis console Typical | Round 2 gap G1: the consoles sat on Bogen's V41. Bid page 64: 8 AXIS C6110 consoles and 8 TC6901 goosenecks; page 67: one new CAT 6 run each. Axis C6110 datasheet: PoE 802.3af/at Class 3, max 12.95 W, RJ45, XLR for the TC6901, desk or wall mount | V49, "Network Paging Console with Gooseneck Microphone (Axis)", in the library. It passes the circuit checker and draws clean |

### Owner's calls (fix 180)

- `nq.volume`, 0.25 h a volume controller at the Nyquist cabling crew: no paging calculator has a row for a network volume controller. The nearest EDC row for a small wall device with no run of its own is the access calculator's DPI ONLY, MONITOR ONLY mount (as `ac.button.mount`). Its few feet of lead are in that quarter hour.
- Only Axis network paging devices move to the Nyquist rows on a job with no Nyquist head end. Other makers' PoE speakers (Algo, Verkada) keep the rows they take today until a real job shows how EDC prices them.
- The back boxes a network paging device buys print TBD for maker and part: no design names a box. The plate is Leviton's QuickPort 1-port, to match the Leviton jack fix 176 buys; Worcester's own standard (FS keystones, FS N2FWHLP plates, Panduit CBXQ2IW-A surface boxes) is a district's choice, typed on that job.
- The U8 lead is measured from the Typical's mount heights (96 in and 48 in on V42), plus a foot at each box. A typed mount height on the speaker does not move it.

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/systems-paging.test.ts:34 | the library's paging roster ends at V48 | it ends at V49 | Worcester bid page 64 (8 AXIS C6110 consoles with TC6901 goosenecks) and Axis's C6110 datasheet (blind test set 11 job 02) |

## KAL-612 fix 182 (blind test set 11 job 02 round 3: Axis speaker guards and visors, owner switches, the 16U rack)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| A wire guard flag that buys nothing is refused | Round 3 bug B1: `device set ... SPS-1-01 --wireGuard yes` replied ok and the BOM bought nothing. Before this fix only STI's alarm guards (fix 155) read the flag | `--wireGuard yes` on a Device Plot has no guard for is refused in plain words; a clock is told to use its guarded Typical (the CWG Block, Z3, Z14, Z15). Blank still clears it anywhere (src/document/wire-guard.ts) |
| A cage over an Axis speaker | Round 3 gap G3. Worcester bid pages 60 and 61: "American Time Heavy-Duty Wire Guard Cage (D4200)" G2002, 1, and "(C1710)" G2018, 4; page 67: "center the American Time cage (G2018/G2002) over the unit with 1-2 inches of clearance". American Time PS03040 (Medium Multi-Purpose Guards): G2002 11 x 11 x 6 in deep inside, 3 gauge; american-time.com/product/g2018: 20 x 17 x 7 in deep, 3 and 6 gauge (read 2026-12-08). The D4200-VE is 7.2 x 7.2 x 5.7 in and the C1710 15.9 x 11.1 x 4.2 in (av-axis.ts) | `--wireGuard yes` on a D4200-VE buys a G2002, on a C1710 a G2018 |
| A weathershield on an outdoor strobe speaker | Round 3 gap G7. Axis D4200-VE page: "an optional sunshield is available for outdoor use", TD4802-E "Recommended for this product"; TD4802-E page (03007-001): the D4200-VE is its one compatible product, it keeps the strobe seen in direct sun and shields it from the sun's heat (axis.com, read 2026-12-08). Worcester bid page 66: "All outdoor units must be equipped with the TD4802-E Weather Visor"; pages 60 and 61 buy 19, one per exterior strobe | Each D4200-VE whose Location says exterior, outside or outdoor (or whose Typical's subtitle says exterior) buys one TD4802-E |
| Two closets' SW-2 are two switches | Round 3 gap G5: "Switch SW-2 feeds 535.5 W of PoE to ... 17 more; its budget is 124 W (JL681A)": Chandler's SW-2 (4 drops, an 8-port) and Rice Square's SW-2 (17 drops) added into one switch under Chandler's budget | The PoE check groups a Device's load by the switch of that name in its own closet, and names the closet when two share a name ("SW-2 in MDF, Rice Square") |
| An owner's switch Plot only assumed | Round 3 gap G5. Worcester bid page 60: the district furnishes its PoE switches (two CX 6300M at Chandler); the job was `job furnish owner`. Plot's port-count pick (JL681A, JL677A) failed PoE as a must-fix nobody on the job could act on. Fix 40 and blind test 2 job 09 (OWNCS) already ask the owner's IT for an owner's switch with no model | On a job the owner furnishes, a by-others switch whose model only Plot picked, and that would warn, is an owed note with a Pending RFI Log row asking the owner's IT for its budget. A model typed with `gear set` is checked as typed |
| A 16U wall rack | Round 3 gap G6: `closet wall ... --rack 16` was refused; the bid's Chandler swap is an EWR-16-22SD (bid page 61). Middle Atlantic's EWR data sheet (at CableOrganizer, read 2026-12-08): 8, 10, 12 and 16 spaces, 17 in and 22 in deep; the 16 is 35.0 H x 23.4 W in | `--rack 16` buys the EWR-16-17SD, and the EWR-16-22SD when the gear is deeper than 15 in, as the 12U does. Plot's own sizing (auto) is unchanged |

### Owner's calls (fix 182)

- On a Device the owner furnishes, the cage and the weathershield are listed "owner furnished, install only", as Worcester lists them under the devices the district provides (bid page 60). Fix 173 hands over an owner's camera mount only from the camera's own maker, and the Clifton rule keeps another maker's part the contractor's; the cage is American Time's, not Axis's, so the evidence splits. Worcester is the only design with a speaker cage, so it wins.
- No cage for the C1720 mini display speaker or for other makers' speakers: no design or maker sheet names one. They refuse the flag and point at `bom add`.
- The owner's-switch note asks only where Plot's pick would warn (over 80 % of its budget). A switch Plot's pick carries passes silently, as before.
- `--rack` still refuses sizes no rack line of Plot's holds (24U and the like): Plot would have to guess a maker's part. The test that pins the 24U refusal stands.

## KAL-612 fix 183 (blind test set 11 round 3: jobs 01 and 04, small Plot gaps)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| Every owner switch the wall layout draws is on the BOM | Job 01 bug B1: `gear list` showed SW-MDF, SW-2 and SW-3 (JL675A, by others) in the MDF for about 127 cables; Head End printed one "SW-3", Qty 1, Where "SW-3 in MDF". The Patch Panel row beside it counts PP-1 to PP-6 | The owner's switches Plot sized for a closet join one "Network Switch, the owner's ... PoE switch (by others)" row, counted one a box, each tag under Where ("SW-MDF, SW-2, SW-3 in MDF"). A closet with no wall layout still gives one line, as before |
| Patch panels and cable managers you buy take mount hours | Job 01 small gap: labor counted 99 jacks but nothing to mount the 6 patch panels and 3 cable managers Plot buys; the tester typed 9 x 1.5 h. EDC's Copper Calculator (Trenton McKnight, 6-11-2026) buys the panels (C126:C131) and Panduit wire managers (C153:C154) but its hours (C157:C161) have no row for them: terminating on a new modular panel is inside each drop's hours (B8: 0 for a panel, -0.2 for none). The Fiber Calculator in the same book gives a rack mount enclosure 0.5 h (C101) | `cabling.panel`, 0.5 h of the cabling crew for each patch panel or cable manager the job buys in a closet its data drops land in. An owner's call (below) |
| A door's side comes from its Typical first | Job 01 small gap: 4 of 5 doors on A64 counted "Door: interior" because their Locations say "Exit". NCC bid 8734-M7 spec p.6: "The door controller must be mounted inside the building, directly above the door it controls"; the A8207-VE door station goes "on the exterior of the building"; task: card access on the exterior doors staff use | A door Typical can say its side (`exterior` on its door view). A64 and A65 say exterior, so their doors take `ac.side.exterior` whatever the Location says. A Typical that does not say leaves the side to the Location, Door and Hardware words, as before |
| A camera row names a source for any maker | Job 01 small gap: Axis cameras' rows read "EDC i-PRO Video Surveillance Calculator 3.4 ... CORP PRICE!C3". The rows are the calculator's camera rows, used for every maker since blind test set 6 (calculator `video`) | On calculator `video` (Axis, Hanwha, generic), the i-PRO rows' source reads "EDC Video Surveillance Calculator 3.4 (Drinq Linq), ...". Hours, rate ids and the i-PRO cameras' own rows are unchanged |
| The Axis corner detail uses Axis's mount words | Job 04 nit: the R56 detail drew "Exterior Soffit" over its corner bracket and keyed the mounts "Wall Mounting Hardware" and "Corner Kit". Axis's product pages (read 2026-12-08): "AXIS T91H61 Wall Mount"; "AXIS T91A64 Corner Bracket", "Aluminum bracket for mounting ... on an external corner". Schneider's own corner detail, Galaxy N14, labels the wall alone | R55 and R56 key "Axis, Wall Mount, T91H61" and "Axis, Corner Bracket, T91A64" (the BOM rows read "Wall Mount" and "Corner Bracket" too), and draw no "Exterior Soffit" word over the corner. "Panoramic Camera" stays (Axis's product name, fix 179) |

### Owner's calls (fix 183)

- `cabling.panel`, 0.5 h a patch panel or cable manager. The evidence splits: the Copper Calculator buys both with no hours row (its drop hours include the panel's terminations), the Fiber Calculator in the same book gives a rack mount enclosure 0.5 h, NSCA's Labor Installation Standard (2022, p.8) has an "Install Patch Panel (RJ45), 24 Port" row whose hours could not be read here, and the tester typed 1.5 h. Plot takes EDC's own 0.5 h. A company changes it with `labor set --rate cabling.panel --hours`.
- The panel row counts only closets the job's data drops land in (the Copper Calculator's scope). A camera-only closet's patch panels stay inside the video calculator's cabling minimum, as before.
- A64 and A65 are outside-door Typicals for any job, from the bid they copy. A designer who uses them on an inside door picks another Typical; Location words no longer turn them inside.

## KAL-612 fix 181 (blind test set 11 job 03, round 3: Purvis loose ends)

| Rule | Evidence | Plot now |
| --- | --- | --- |
| A Purvis head end needs no Bogen telephone interface | Round 3 bug 1: a UTI1 hung on the MDF wall and labor priced it as a second Nyquist controller with training (16 h), though the BOM bought none. Purvis's bills buy no interface: the SCU plays the page into Purvis's amplifier (Washoe County 2024, Reno airport station; 2021, Truckee Meadows). V48 draws the SCU's audio pair to the amplifier | `ampInterface` gives a Purvis head end none: no UTI on the wall, no second controller in labor |
| A Purvis head end is no Nyquist controller | Round 3 gap 7: "Nyquist system controller, install and set up" on PA-2-01; the tester held 12 h fair for the SCU | Nightly labor prices it `lens.purvisHead`, "Purvis station alerting head end, install and set up", 12 h at the Nyquist install crew (as `nq.controller`), plus the half day of training and its network run, Nyquist mics or not |
| One cable run a zone | Round 3 bug 2: 27 rows of 20 ft "From PA-2-01 To Zone ... Speakers" beside each zone's own home run to "PA-2-01, Ch n". Job 03 T-020: each zone's line runs loudspeaker box to box, then to the accessible ceiling. The BOM already counted the line once (`ownZoneLine`) | The Cable Schedule leaves out a Purvis head end's own zone line when the zone's speaker row carries it. A Bogen amplifier keeps its row (decisions audit 5, bughunt 7) |
| Purvis's amplifier has one output | Purvis's bills: "Amplifier, 1 Channel, 25/70v, 250W" 315-070304-131 (Reno 2024: one for 69 speakers; Truckee Meadows 2021: one a station); the ARXM switches it onto the zones | The Amplifier Schedule lists each Purvis amplifier the BOM buys once: channel 1, 250 W, its zones "through the ARXM", the sum of their taps and its load, input "Purvis SCU" (was 27 rows of 250 W, input "Paging interface") |
| One amplifier output runs one line voltage | Bogen GA6A manual, Connections: "Do not use both the 25V and 70V terminals at the same time. Use only one type of speaker (25V or 70V) for all speakers." Purvis's amplifier and ARXM are both "25/70v" with one output | `job check`, `closet amps` and the Amplifier Schedule's Mode cell warn when 25 V and 70 V zones share one Purvis amplifier, and say to set one voltage or feed the 25 V zones from a second amplifier and ARXM |
| Purvis's own paging mic | Round 3 gap 8: two Bogen NQ-ZPMS-G2 beside a Purvis SCU, and nothing warned. Purvis bills: "Handheld Wall Mount/Clip Mount Microphone" 315-032003-131-E (Reno 2024, 1 for 1 station) and 315-032001-131-E (Truckee Meadows 2021, 11 for 11 stations). Job 03 T-020 "M" row: device on the work surface, 2-gang box at +18", 3/4" conduit, "route cable as required by system". V48 note 4: the mics plug into the SCU | V50, Purvis's paging mic on the work surface, its jack box at 18 in, U7 to the SCU's mic input. A PH dropped on a job whose only paging head end is Purvis's takes V50; a Nyquist mic placed there gets a `job check` warning. Nightly labor gives it the Nyquist per-device hours |
| `block find beacon` finds the beacon speaker | Round 3 gap 2: it listed only the LENS strobes ST-E and ST-I | A library Typical of another kind than the found Blocks' whose title holds every word is listed too, with the `block add` line |
| A diagram is titled by its systems | Round 3 gap 9: C03 "Security Systems Diagram" on a paging and clocks job. Job 03's engineer titles by system: T-020 "Synchronized Clock and Overhead Paging Legend" | A System Diagram with no access, video, intercom or intrusion on it reads "Paging and Clock Systems Diagram", "Paging and LENS Systems Diagram" and so on |

### Owner's calls (fix 181)

- **Purvis mic number.** The 2024 bill keys 315-032003-131-E, the 2021 bill 315-032001-131-E. V50 keys the newer one.
- **Purvis mic cable.** No Purvis source says what cable the mic takes or which SCU input it lands on. V50 shows the U7 balanced mic line and its note 1 prints TBD.
- **Purvis mic labor.** No calculator has a Purvis mic row; it takes the Nyquist per-device hours (2 h), its mic line in that hour.
- **Mixed voltages buy nothing more.** The warning tells you to pick one voltage or add an amplifier and ARXM; Plot does not buy a second amplifier on its own, since no Purvis source says whether one ARXM takes two amplifier inputs.
- **A Purvis job is no Nyquist job.** With the mics on V50, nothing on job 03 names Nyquist, so its speakers and volume controls price on the LENS rows by themselves, the LENS tool rounds them up to whole days, and the four VAR1 strobes, which no paging calculator prices outside a Nyquist job, move to "No rate" (they were on the Nyquist device row, which the tester called wrong).
- **Bogen amplifiers keep their zone row.** A Bogen amplifier's own "To Zone n Speakers" row beside the zone's home run stays, as decisions audit 5 and the merged tests (bughunt-17, kal612-fixes-143) pin.

### Old tests updated with the owner's OK (2026-12-02)

| Test (file:line) | Old value | New value | Evidence |
| --- | --- | --- | --- |
| test/systems-paging.test.ts:34 | the paging roster ends at V49 | it ends at V50 | Purvis's bills of material (Washoe County 2021 and 2024: the handheld paging mic, one a station); job 03 T-020 "M" row |
| test/kal612-fixes-178.test.ts:128 | PA-1-01 prints A1 and U1 rows | PA-1-01 prints its A1 row only | Job 03 round 3 bug 2 and T-020 (one zone line, speaker box to box); the BOM already counts the line once |
