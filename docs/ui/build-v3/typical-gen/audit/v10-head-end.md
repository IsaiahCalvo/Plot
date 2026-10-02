# V10 head-end: one rack, no MVP130BG pair

Date 2026-10-02. Settles the open ruling "V10's two racks" from av-fixes-3 through av-reaudit-6.

## For Isaiah (plain English)

1. The phone system has a trunk port set aside for paging. A cord from that port plugs into the **UTI1**.
2. The **UTI1** is the go-between. It supplies talk battery to the phone system's trunk port, the way a phone company line does, and passes the caller's voice out on two screws (PAGE ONLY). It also plays the alert tone and closes the relay that starts the siren.
3. Two wires run from those screws to the **TPU60B**, the amplifier. It makes the voice loud enough to drive a 70 V speaker line.
4. The 70 V line leaves the rack and runs to the ceiling speakers in the zone.
5. All of this sits in one rack in one room. The **MVP130BG** is only needed to send a page to a second building over the network, so V10 no longer shows it.

## The answer

1. **No MVP130BG pair in a one-building system.** The normal path is phone system → UTI1 (trunk or page port) → TPU amplifier → speaker zone. The MVP130BG is only for linking two sites.
2. **V10 now shows that one-rack head-end by default.** The two-site version is a separate typical. It is not drawn yet, because no job has needed it. The old two-rack preset is at commit e47e8ff (`presets/av-head-end.ts`) if a job ever needs it. Note 8 on V10 says this.

## Evidence

| Claim | Source |
|---|---|
| MVP130BG is a site-to-site link | MVP130BG guide (mvp130.pdf, Doc Bogen03), p. 3: "a Bogen PCM/ZPM Zone Paging unit at the Corporate site connected through MultiVOIPs to amplifiers and speakers at each of two branch sites". Fig. 1 is Corporate to Branch A and B. Every step (p. 4 IP plan, p. 6 FXS Pass Through, p. 10 Auto Call to the *remote* MultiVOIP, p. 12 cords at each site) assumes two units on two sites. No page shows one MVP130BG, or an MVP130BG and an amplifier in the same room as the source. |
| The TPU's TEL input takes the phone side directly | TPU manual 54-5900-01F, p. 6: "The telephone input is a 600-ohm, dry-loop, balanced input available at the T and R terminals." Fig. 4 runs TEL T and R "TO PBX PAGEPORT OR TELEPHONE PAGING ACCESS DEVICE". |
| The UTI1 is that access device, and its output feeds an amplifier | UTI1 manual p. 5: outputs "also compatible with 70V amp inputs". p. 11, "Paging Output Connections": "intended to connect to amplified speakers, but are also compatible with amplifier inputs as well. The Tip (T) and Ring (R) connections are transformer-isolated audio outputs." p. 18: output −10 dBm nominal; TPU TEL sensitivity is −20 dBm (TPU-B spec sheet), so the level is enough. |
| Why the UTI1 is needed on a trunk port | UTI1 manual p. 7, "PBX Loop Start Trunk Port": "the unit supplies a 24V talk battery and loop current detection". The TPU's TEL input is "dry-loop" (supplies nothing), so it cannot answer a trunk port by itself. The UTI1 also carries V10's tone trigger and the siren's AUX contact (p. 11, p. 13). |
| Bogen draws an interface straight onto TPU TEL | Bogen "UTI312 to TPU Amplifiers" (2012): each zone's T and R onto a TPU-60B's TEL screws, Blue on T, Black on R, COM and GND ringed (clip). Bogen "Core 8X8 w/ UTI1 and M Class Amp": UTI1 PAGE ONLY T and R as the feed to the amplifier chain, all in one room. |
| One rack | Elyon's Rock Center AV set (RCH_AV_PDF) has no Bogen or telephone paging head-end. It is a QSC/Crestron system. Page 15 is its rack elevation: Rack 1 and Rack 2 each hold their own DSP and amplifiers, which is a capacity split, not a network link. It gives the form of the elevation only. |

## V10 now, connection by connection

| Connection | Page |
|---|---|
| Telephone system loop start trunk port → UTI1 TRUNK/PAGE PORT, modular cord; GS/LS to LS, TRUNK/STATION to TRUNK; GND STRT open | UTI1 manual p. 7 (and p. 8 for GND STRT, ground start only); Bogen "PBX to UTI1 switch set up" |
| UTI1 PAGE ONLY T → TPU60B TEL T (Blue), R → TEL R (Black); PAGE ONLY + and − unused | UTI1 manual p. 11; TPU manual p. 6, Fig. 4; Bogen "UTI312 to TPU Amplifiers" |
| Levels set with the UTI1 setup tone (dial 00 in programming mode) | UTI1 manual p. 14 ("Setup Tone") |
| TPU60B 70 V and COM → zone speakers (U1), clip COM–GND left in, GND → ground bar | TPU manual p. 8 (shorting clip); Bogen "UTI312 to TPU Amplifiers" (COM, GND ringed) |
| Alert contact → UTI1 TN and C; UTI1 AUX COM and N.O. → siren (V4) | UTI1 manual p. 11 (AUX contacts), p. 13 (tone trigger); unchanged from re-audit 6 |
| Rack: TPU60B on the RPK82 at the top, 2" open, the UTI1 (12-3/16 x 5-1/4 x 2-1/2 in) standing on a shelf, power strip, ground bar, receptacle. Patch panel removed: nothing in the rack has a network port. | TPU manual p. 5 (amplifier at the top, 2" below); UTI1 manual p. 18 (size); RPK82 listing; RCH p. 15 for the elevation form |

## Changed files

- `src/document/typical-gen/presets/av-head-end.ts`: one rack, UTI1 PAGE ONLY → TPU TEL, notes 1, 2, 6 and 8 rewritten.
- `src/document/typical-gen/presets/av-head-parts.ts`: MVP130BG parts removed; TPU60B in `RACK`.
- `presets/av-alerts.ts`: V4's head-end box reads "Equipment Rack" (there is no "Source End" now). The v4 renders changed only in that word.
- `test/typical-gen-av.test.ts`: the V10 test now checks PAGE ONLY → TEL, Blue and Black, one rack, no MVP130BG.
- Checks: `npx tsc -p tsconfig.json --noEmit` is clean. `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 1468 passed, 17 skipped. Three files that start a dev server (notes-typing, title-block-pixels, viewport-mode) fail in this worktree because it has no `node_modules/vite`. That has nothing to do with this change.
- Comments in `av-head.ts`, `av-rack.ts`, `av-view.ts`; `docs/reference/typicals/component-primer.md` head-end section.
- `scripts/typical-gen/review-av-regions.mjs`: v10-wiring now compares against Bogen's "UTI312 to TPU Amplifiers".
- Review renders rebuilt with `REVIEW_ONLY=av`, `SCHNEIDER_DIR=references/schneider`, `BOGEN_DIR=<scratchpad>/stencil-downloads/stencils/bogen/connectivity-drawings`, `RCH_AV_PDF` set to the Rock Center AV PDF. Only the V10 files changed. I looked at `v10-wiring-plot.png`, its reference, `v10-rack-plot.png` and the whole V10 sheet: one rack, eight keyed parts, Blue and Black from PAGE ONLY to TEL, nothing overlapping.

## Not settled here

- The A1 code for CAT6 is still an open ruling. V10 no longer uses it.
