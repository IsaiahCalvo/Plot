---
name: plot
description: Add, revise, move and check things in a Plot job (Eastern DataComm shop drawings): Devices, Sheets, Typicals, cables and wiring, through the `plot` command line. Use when asked to change a .plt job, place or move devices, set a device's Typical or cable, edit a Typical's wiring, or run the circuit checker.
---

# Plot: everyday job edits

Read `docs/agents/plot-for-agents.md` first: the model, every command, the fidelity rules, Isaiah's cabling rules and the writing rules. This file is the short loop.

## Set up

```sh
cd <Plot repo>
export PLOT_JOBS_ROOT=<jobs folder>   # a throwaway folder unless Isaiah names a real job
alias plot="node bin/plot.mjs"        # or: npm run plot --
plot jobs
```

If the app is running and Isaiah has the job open, also `export PLOT_URL=http://127.0.0.1:5173`: commands then run in the app's server and the desk shows each step as "Outside edit: …" with Ctrl+Z.

## The loop

1. **Look before you write.** `plot job show <job>`, `plot sheet list <job>`, `plot device list <job> [--sheet B01]`, `plot typical show <job> <code>`. Name things the way the drawing does: Sheet `B01`, Device `C-1-01`, Typical `A1`, Block `CR`, cable `L4`.
2. **Write one step at a time.** Each command is one undo step and replies with `label` and `changes`. Read them: if `changes` is not what you meant, `plot undo <job>`.
3. **Try first when unsure:** add `--dry-run`.
4. **Check typicals after any wiring change:** `plot check <job>`. Fix every open finding; read its `steps` to see the path. Crossings and moved heights are advice for the visual check, not failures.
5. **Look at the result:** `plot typical render <job> <code> --out x.svg --png x.png`, then read the PNG.

## Which command

- Place a Device: `plot device add <job> --block C --sheet B01 --at 12,8 [--location Lobby --typical A1 --cable A1]`. No `--sheet`: it goes on the Schedule only.
- A new job (`plot job new`) has A01 Cover, A02 Legend, A03 Drawing List and B01, as the desk makes it. Its Blocks carry EDC defaults: a C gets N1 and A1, a CR (the door) A6 and L, an IC A9, a WAP W1. The library Typical comes into the job with its first Device.
- Move: `plot device move <job> C-1-01 --by 2,0` or `--to 14,8`. Place an unplaced one: `--to x,y --sheet B01`.
- Facts, Typical, cable, patching: `plot device set <job> C-1-01 [--description --location --model --mountHeight --door --hardware --tag --typical --cable --switch --switchPort --patchPanelPort --vlan --ip --subnetMask --gateway --mac]`.
- Typical from the EDC library: `plot typical new <job> --from-library A1`. From a wiring file: `--kind door --wiring file.json`.
- Change wiring: `plot spec from <job> A1 --out a1.json` → edit → `plot spec check a1.json` → `plot typical wiring <job> A1 --wiring a1.json`. One landing or terminal: `plot typical terminal <job> A1 --edit '<json>'`.
- Typical words: `plot typical edit <job> A1 --subtitle … --ingress … --egress … --fireAlarm … --note …`.
- Anything the desk does that has no command: `plot actions <word>` to find it, then `plot act <job> --action '<json>'` (ids, not tags).
- Print the set: `plot job issue <job>`.

## Rules you must keep

- Terminals carry roles from the maker's sheet; never guess. `plot part check` and `plot spec check` say what is missing.
- Isaiah's cabling rules (REX four conductors, lock two, reader four or six, CAT 6 = A1, lock home run by system) override copying old drawings.
- Words written into a job follow `docs/ui/writing-rules.md`.
- Never write makers' art, PDFs or real jobs into the repo. Never push to `main`.

## When to stop and ask Isaiah

A fidelity difference from Schneider, a cabling choice the rules do not settle, deleting Sheets or Devices he did not name, or anything on a real job folder he did not point you at. Ask one sentence per decision, with your recommendation.
