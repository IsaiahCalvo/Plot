# Agent-native Plot: report

## What I built

- **`plot` command line** (`node bin/plot.mjs`). It covers jobs, Sheets, Devices, Cable Types, Typicals, wiring, checks, library parts and stencils. `plot act` applies any of the 136 desk actions, and `plot actions` lists them from the source. Every write goes through the desk's own `applyAction`, so it is one undo step named as History names it. It saves with the file's revision. Replies are JSON; a mistake names what is there and writes nothing. `plot undo / redo / history` work from the command line.
- **The same commands in the local API**: `POST /api/agent/run`, used when `PLOT_URL` is set.
- **The open desk follows an agent.** With nothing unsaved, it takes each outside step into History and shows "Outside edit: …". Ctrl+Z in the desk undoes it. If you have an edit waiting, your save stops and asks first.
- **Docs and skills**: `docs/agents/plot-for-agents.md`, `.claude/skills/plot/` and `.claude/skills/plot-new-system/`. The second one covers the maker's PDF, a stencil kept outside the repo, the parts, the typical, the checker and an independent visual review.

## How I proved it

- Typecheck is clean. `vitest`: 1,877 pass. Five browser test files could not find this VM's browser; with the browser path fixed, all 23 of their tests pass.
- `scripts/agent-follow-walk.mjs` passes 5 of 5 checks, at desktop and phone width.
- A separate agent added an **Altronix AL600ULACM with a Securitron M62D maglock**, using only the CLI and skills. It wrote the facts file `docs/reference/products/altronix.md`, lifted a stencil from Altronix's vector drawing, saved two library parts, built Door Type B1 and linked a card reader door to it. `plot check` passes. No step needed a human. Render: `altronix-b1.png`. Log: `proof-log.md`.
- A second agent reviewed the render beside Altronix's wiring page (`visual-review.md`). It confirmed the landings: L4 on OUTPUT 1 NC/COM (fail safe), and the panel relay on TRIGGER INPUT 1. I fixed its wording notes through the CLI. The rest of its notes come from the shipped B4 preset (see the questions below).

## What is left

- A door typical cannot draw a head-end box yet. The Altronix shows only as the home run, which the drawing labels "To Lock Power Supply", plus two notes. The cable's output-terminal words do not print on the drawing.
- A part cannot show factory wiring inside it, and there is no battery role.
- `pdf_stencil.py --drop-dims` leaves a few dimension marks behind.
- Maker art is used only where the generator draws product art (racks, access points).

## Questions for Isaiah

1. Should a door typical draw the lock power supply as its own box in the wiring? I recommend yes, at the home end of L4.
2. On EDC library maglock doors, should the maglock sit on the header, as Securitron says, instead of B4's 42 in latch jamb? I recommend the header.
3. Should new library typicals built from B4 use EDC's 4-wire OSDP reader instead of SE-011's reader block, with its "+24DV" typo? I recommend the OSDP reader.
4. Should agents edit real jobs only with the app running (`PLOT_URL`), so you see each step? I recommend yes.
