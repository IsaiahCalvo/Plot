# Agent-native Plot, round 2

## Audit rounds

Fresh agents added three products using only the command line and skills. A separate reviewer checked each drawing against the maker's drawings. Logs: `proof-*.md`. Reviews: `reviews/`.

| What | Rounds | Result |
|---|---|---|
| Algo 8301 paging adapter (V11) | 4 | Pass |
| HALO 3C vape sensor (M1) | 3 | Pass |
| Verkada TD63 intercom door (A10; A9 fixed to match) | 5 | Pass |
| Lock supply box vs Schneider Galaxy B5 | 3 | Not passed |

Three of four pass.

## What I fixed

- About 40 steps where agents got stuck:
  - A dry-run save wrote the library.
  - A save could hide a shipped typical.
  - New typicals lost their notes and code.
  - Scripts took a web page for a PDF.
  - There was no way to give PoE watts or name a jack.
  - Sensors hid their terminals.
- A door typical draws the lock power supply as a box at the end of L4.
- Parts can show their factory wiring, which the checker follows.
- New battery and audio roles.
- The stencil script drops dimension marks; tested on three maker drawings.
- Commands for closets, risers, pathways, schedules, front sheets and panels, each tested. A test fails if `plot actions` misses any desk action.
- Browser tests find Chromium. All 2,174 tests pass.

## What is left

- The supply box's audit-3 fixes have no fresh audit yet.
- Equipment and cable runs have only `plot act`.
- An automated note relayed two rulings: no supply box, and maglocks on the header. They undo part of this task, so I did not apply them.

## Questions for Isaiah

1. Should door typicals drop the supply box, as the relayed note says? I recommend keeping it until you confirm.
2. If it stays, should it print the model and rating, or "(by others)"? I recommend model and rating.
3. Should HALO use shielded CAT6 with its own code? I recommend plain A1.
4. Should Verkada doors keep their 19 note lines? I recommend yes.
5. Should the REX stay on REX1 only? I recommend yes.
6. Should the Algo 8301 sit on the rack shelf? I recommend yes.
