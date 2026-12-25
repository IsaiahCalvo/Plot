# Job 44: Paramus Public Schools, two camera poles on wireless bridges (ClickUp 17tn9e9qk92)

- ClickUp: read only. Originals in 44-paramus-poles/originals/: westbrook.pdf and highschool.pdf (System Surveyor layouts on Google aerials, John Melluso, Oct 27), p2p.xlsm (calculator). Not downloaded: the two customer PNGs (the same aerials before the survey).
- Job: jobs/Paramus Schools Poles/ ("Paramus Public Schools Camera Poles.plt", "Paramus Schools Camera Poles.pdf"). Built Nov 14 on 0f45956b.
- 16 pages on 11x17. `job check` passes 11/11. 8 cable rows, all measured.
- The ask: a new light pole at each school. High School: bridge to the school, an LPR camera and a companion camera. West Brook MS: bridge, a Wi-Fi AP and a Verkada CH52-E. The owner has the cameras on hand.
- The design (calculator): 2 Altronix NETWAY5BTWPX, 2 Viper 150-i11t transmitters, 2 Viper 150-i11r receivers, 1000 ft CAT6 for 2 runs. Labor only otherwise.

## How it was built
1. Plans: each aerial (one JPEG in the export) cropped to the school and pole, scaled at 4.4 px/ft off the tennis courts (my measure; 120 ft enclosures at West Brook, a 78 ft court at the HS). West Brook goes on at 1" = 80', the HS at 1" = 50'. The owner's red circle (pole) and blue line (likely the power route; my guess) stay in the picture. Each Sheet has its own site name.
2. Per school: an IDF in the school (room TBD, wall existing, owner network and rack) and a pole enclosure (`closet add --kind pole --backbone none`) with the switch typed NetWay5BTWPX (Altronix).
3. Radios: a PTP Block (figure equipment, Typical M1). The transmitter sits at the survey's spot on the school wall and the receiver at the pole, aimed at each other, reach 350 ft. Cameras and AP sit on the pole.
4. Owner-furnished cameras and AP: the camera or AP key row is marked by others, so the BOM buys their mounts and surge protection but not the units.
5. LPR models are my guess: CB62-TE (LPR) and CB62-E (companion). The ask names no models.

## Plot gaps and faults
Broken
1. A Block made with `--figure repeater` (the only radio-like figure) prints on the System Diagram as "Clock Repeaters". `block edit` can't change a figure, so I deleted the Block and its Devices and redid them as "equipment". The new tags started at PTP-1-05 until `device renumber`.
2. Radio beams are hidden until `sheet layer B01 Coverage --show`, and they start at 1,000 ft, so they run off the Sheet. A two-ended aimed link could stop at the far radio.
3. The BOM's Devices section still lists the owner's units (CB62-E, CB62-TE, CH52-E, AP-635) with qty 1, while Parts says "(by others)".

Missing
4. No "owner furnished, EDC installs" status. Device status has new, existing, relocate, remove and future. I marked the key row by others on each Typical instead, which hits every Device on that Typical.
5. No wireless link on the riser. Each school's riser draws the IDF and the pole as two islands with no link between them (shared S21-6).
6. No pole-end radio detail. M1 draws a roof mast and a PoE injector in the IDF. On a pole the radio is on the pole arm and takes PoE from the enclosure's switch.
7. No outdoor or pole Wi-Fi AP Typical. W1 is a ceiling AP (grid or hard lid) on an Aruba AP-635, but this AP is on a pole.
8. No light pole as a thing: the pole itself (height, base, power by the electrician) is only a closet. The ask is two new light poles.
9. The pole enclosure page says "Uplink into the SFP", but here the uplink is the radio on a PoE port.

Awkward
10. A closet gets "IDF (field verify)" in its label twice: "West Brook IDF (IDF (field verify))" (name plus room).
11. "Junction Box, TBD" again on R1 (CH52-E arm).

## Open (EDC's picks, logged, never asked)
- Scale 4.4 px/ft off the tennis courts. IDF spots inside each school near the transmitter. Radio reach 350 ft.
- LPR camera models. The blue line read as the owner's power route.
- Not judged in a separate look pass yet.

## Fixed in Plot (lead thread, Nov 14, branch claude/project-thread-bud67g, PR #383)
- Gap 1: `block edit <job> <block> --figure equipment` changes a Block's figure in place; its Devices keep their tags. `block find radio` now finds the equipment figure, and "wireless" no longer finds the clock repeater.
- Gap 3: the BOM Devices row of a Typical whose key row is by others reads "(owner furnished, EDC installs)".
- Gap 4: new Device status `owner` (`device status <job> C-1-01 owner`): owner furnished, EDC installs. Counts as EDC's work (cable, riser, patching, power, mounts), prints solid with "OF", and the BOM lists it without buying the unit.
- Gap 11: bare "Junction Box" buys as a generic 4" square weatherproof box.
- Handed on: gap 5 (wireless link on the riser) to the riser thread.
- Left: 2 (beam stops at the far radio), 6 to 10.
- Gap 2 (Nov 14 later, PR #386): a beam aimed at its paired radio (`device range --aim`) stops at that radio instead of running its full reach off the Sheet.
