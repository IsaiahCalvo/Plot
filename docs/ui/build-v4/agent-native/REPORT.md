# Agent-native Plot: report

## What I built

- **`plot` command line** (`node bin/plot.mjs`): jobs, Sheets, Devices, Cable Types, Typicals, wiring, checks, library parts and stencils. `plot act` applies any of the 136 desk actions. Every write goes through the desk's own `applyAction` as one undo step, named as History names it. Replies are JSON, and a mistake writes nothing. `plot undo` and `plot redo` work too.
- **The same commands in the local API** (`POST /api/agent/run`).
- **The open desk follows an agent.** It shows "Outside edit: …", and Ctrl+Z in the desk undoes it. If you have an edit waiting, your save stops and asks first.
- **Guide and skills:** `docs/agents/plot-for-agents.md`, `.claude/skills/plot/` and `.claude/skills/plot-new-system/`. The second one runs from the maker's PDF through the stencil, parts and typical to the checker and an independent review.

## How I proved it

- Typecheck is clean and all `vitest` tests pass. Five browser test files needed this VM's browser path fixed first.
- `scripts/agent-follow-walk.mjs` passes 5 of 5, at desktop and phone width.
- A separate agent added an **Altronix AL600ULACM with a Securitron M62D maglock**, using only the CLI and skills:
  - facts in `docs/reference/products/altronix.md`
  - a stencil from Altronix's vector drawing, kept outside the repo
  - two library parts and Door Type B1, linked to a door
  - `plot check` passes, and no step needed a human (`proof-log.md`, `altronix-b1.png`).
- A second agent reviewed the render beside Altronix's wiring page (`visual-review.md`). It confirmed the lock is fail safe on OUTPUT 1 and the panel relay lands on TRIGGER INPUT 1. I fixed its wording notes with the CLI.

## What is left

- A door typical cannot draw the supply as a box yet. It shows only as "To Lock Power Supply" and two notes.
- A part cannot show its own factory wiring, and there is no battery role.
- The stencil script leaves a few dimension marks.

## Questions for Isaiah

1. Should a door typical draw the lock power supply as a box? I recommend yes, at the far end of L4.
2. Should a library maglock sit on the header, as Securitron says, instead of at 42 in on the latch jamb? I recommend the header.
3. Should new maglock doors use EDC's OSDP reader instead of SE-011's reader with its "+24DV" typo? I recommend the OSDP reader.
4. Should agents edit real jobs only while the app is running, so you see each step? I recommend yes.
