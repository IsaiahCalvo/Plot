# Agent-native Plot, round 2: report

## The three new systems

Three fresh agents each added a product with only the `plot` command line and the skills. A reviewer that had not built the drawing then checked it against the maker's own drawings. The proof logs are `proof-*.md`, and the reviews are in `reviews/`.

| System | Typical | Review rounds | Result |
|---|---|---|---|
| Algo 8301 paging adapter | V11 | 4 | Pass |
| HALO 3C vape sensor | M1 | 3 | Pass |
| Verkada TD63 keypad intercom | A10 (and the shipped A9 fixed to match) | 5 | Pass |
| Lock power supply box (Schneider fidelity audit) | B4 + Altronix | 3 (a 4th was stopped) | Not passed yet |

## What I fixed

- **Where agents got stuck (about 40 steps):**
  - A dry-run save wrote the library, and a save could hide a shipped typical. Both are fixed.
  - `typical new` lost the wiring file's notes, default cable and code. It keeps them now.
  - The scripts work as plain commands, and refuse a web page posing as a PDF. A new script reads HTML manuals.
  - Parts can say their PoE class and watts, plug a cord into a named jack, use `xlr` and `3.5mm` jacks, and leave a screw unlabelled.
  - Sensors print every jack and screw. New Paging blocks: Speaker, Amplifier, Paging adapter.
- **The "What is left" list:**
  - A door typical draws the lock power supply as a box at the far end of L4, measured against Galaxy B5.
  - Parts can carry their own factory wiring, and the checker follows it.
  - New battery and audio-direction roles, which the checker uses.
  - The stencil script drops dimension marks on evidence. It passed on three real maker drawings, with a self-check.
- **CLI coverage:** commands for closets, risers, pathways, schedules, front sheets and panels, each with a test. A test fails if any desk action is missing from `plot actions`.
- The five browser tests now find Chromium. The full suite passes.

## What is left

- Equipment and cable runs have only `plot act`, no named commands.
- `keyedParts` still packs maker and model into the description.
- The network J2 label box touches its junction box.
- The supply box failed audit 3: its terminal words sat too close to the circles, and an overlap-check change moved two other typicals. I fixed both. All 143 shipped wirings render as before except A9's notes. No fresh audit has checked it since.
- A routine note relayed later rulings: no supply box on door typicals, and maglocks on the header. They came by an automated message, not from you, and they undo part of this task, so I did not apply them.

## Questions for Isaiah

1. Do door typicals really never draw the lock power supply box, as the relayed ruling says? If so, I remove it and keep the label "To Lock Power Supply".
2. If the box stays, should it print the model and rating, or "(by others)" as Schneider does? I recommend model and rating.
3. Should HALO run on shielded CAT6 with its own code, as the maker asks? I recommend plain A1 unless the job spec says shielded.
4. Should Verkada intercom doors keep their long controller notes (19 lines)? I recommend yes.
5. Should the REX stay on REX1 only, not also wired in parallel with the strike? I recommend REX1 only.
6. Should the Algo 8301 sit on the rack shelf, or on its wall bracket? I recommend the shelf, as drawn.
