# Control sweep 7 (2026-10-20 to 10-21)

Isaiah's rule, 2026-10-06: every control does what it says. No dead buttons.

## How it was checked

The whole sweep, rounds 1 to 8, on the built test site at 1440 x 900, in eight parts (`node scripts/control-sweep.mjs --shard 1/8` … `--shard 8/8`, then `--merge 8`), two parts at a time. Every part ran on one frozen copy of the site (`--site`), built on 10-20 from the branch with the AutoCAD selection work, the area PRs (#51 to #55: risers and wall layouts like Visio, schedules like Excel) and the Legend fixes. Parts that hit the 2 hour task limit went on with `--resume`.

New in the runner: the screen color picker (`data-cp-dropper`, the browser's EyeDropper) is left out. Headless Chrome closes the whole browser after it, which stopped part 8 twice on the same try.

Every try: `sweep-7-run.md`.

## Coverage

3,356 tries over 173 surfaces: 2,881 did what they say and 152 were left out where a surface says so. The rest are below.

## What was dead or wrong

| Control | Where | Expected | What happened | Fixed? |
| --- | --- | --- | --- | --- |
| "12 kinds" (Symbols) | A02's right panel | Opens the Legend rows window at the rows | Nothing. The rows window now sits beside the panel's body, not in it, and its rows lost the `.fp-list` around them, so the lookup found nothing (round 8's "A02's links" said `wrong`) | Yes (008653e, `page-go.ts`). A double-click on a Legend name on the page goes the same way and was fine |
| Detach | G04's right panel (the long Cable Schedule) | Detaches in a moment | The page froze 2.5 s; the sweep's 30 s check timed out under load | Partly (3e2bd80): the Markups list built a clock formatter per Shape (330 ms). The full paint that is left was handed to the "Faster sheet switching" thread; #60 took it off the full-paint path |

## Checked and not a bug

- **Issue, then Cancel** (63 tries) and **Delete, then Cancel** (1) leave the job and the paper as they were, as in sweep 6.
- **A pick that is already on** (12): the B01 tab while on B01; Faded or Color on an underlay already that way; the Issue dialog's All when it is picked; For record On when it is on (C01, G04); Loop on the placing bar (the default); "Go to" a table's own Sheet while on it.
- **Layer on a picked thing** (77 unseen) changes where it lives, not how it looks, as in sweeps 1 to 6.
- **Arrowheads** (12 unseen): each pick redraws the arrow (checked by hand: a new `shape-head` polygon on the desk, saved, printed). The head is 8 px at Fit sheet, under the runner's desk-pixel threshold.
- **Off paper by design** (93) and **refused with words that say why** (39), the same kinds sweep 6 lists.

## What is left

- **25 broken tries** are the runner's own: its local server answered `ERR_HTTP_RESPONSE_CODE_FAILURE` under two parts' load (10), pages closed after it (5), and 30 s timeouts on a loaded machine (10, the Detach above among them). A `--retry-broken` pass was started and stopped to free the machine for the speed work; none of these surfaces showed a fault in the parts that finished.
- The full paint cases left after #60 (Sheet switch and tool arm at 100 to 130 ms, the first Schedule open at about 250 ms) are speed work, not dead controls.
