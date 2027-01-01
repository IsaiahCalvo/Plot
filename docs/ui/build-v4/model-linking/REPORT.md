# Model linking: report

## What I built

- **One source of truth.** The job holds closets, equipment and cables with two ends, linked by id. Spec: `docs/spec/v2/model-linking.md`.
- **Each cable in a Device's list is a real cable.** Change A1 to A4 and it keeps its far end.
- **Patching cells move the cable**, by typing or Excel. Rename a switch once and every row follows.
- **Cable tags** come from the Typical's label rule and legend.
- **Old jobs open unchanged**; Plot builds their cables from your patch text.
- **Links pane** (left rail; Links tab on the phone) lists problems with **Show** and **Land on**. Issue lists them too.
- **The checker finds** ids that point at nothing, cables with no far end or port, cables the Typical's wiring lacks, two cables on one port, a port past a switch's last one, the wrong closet, a door Typical on a camera, duplicate tags, and cables set by hand.

## How I proved it

- 22 new tests; every built-in Typical has no findings. Type check is clean. All other tests pass except browser tests, which need a browser this VM lacks.
- Walk `scripts/model-links-walk.mjs`: 15 of 15 checks pass at 1440 wide and on a 390-wide phone. It opens an old job with two PLTs in one folder and finds a row copied without its port changed. It lands a door cable on the panel and enters a blank port. It puts a camera on a switch port a cord already uses, then undoes it. It saves, reloads and opens Issue. Screenshots: `walk/`.

## What is left

- You cannot draw cable pathways on the plan yet; only the data is ready.
- No screen yet adds closets or floor rules; the riser session owns that.
- Location text and the Zone still both exist.

## Questions for you

1. Should the Zone a Device sits in win over typed Location text? I recommend yes, with typed text only when there is no Zone.
2. Should Plot make one patch panel per switch until the rack session splits them? I recommend yes.
3. Should a Device's second cable of one code end in "-2" (C-01-02-2)? I recommend yes, unless EDC labels them A and B.
4. Should cables with no far end block an Issue? I recommend no: list them, as Issue does now.
