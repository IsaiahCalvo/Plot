# CLI-E2E: a whole job from the command line

An agent with only `.claude/skills/plot/SKILL.md`, `.claude/skills/plot-new-system/SKILL.md` and `docs/agents/plot-for-agents.md` built a complete job headless, with `plot` commands only (no app, no hand edits to the `.plt`), then revised it. Every gap it hit is below, with what was fixed. Branch `claude/gallant-brahmagupta-12ilw6`, 2026-10-03.

## The job

Oak Ridge Middle School, a throwaway jobs root. A two-page PDF made with PyMuPDF (36 x 24 in pages, a 240 x 120 ft building, "SCALE 1/8" = 1'-0"" printed on it) went under B01 and B02.

What it holds, all from `plot`:

- A01 to A03, B01 and B02 with the floor plan placed at 3/32" = 1'-0" (the largest standard scale that fits), general notes plus one added note with its marker, north arrow at 30°, set-wide site, address and Systems Description.
- MDF and IDF 1 with backbones (one edited to `N1, (4)A1`), a floor rule, wall settings (new and existing wall, EDC and others), the clock system hidden on the riser.
- Cameras (N1), Verkada doors (A6, A7, B5 from the library), an ACP (H01, H02), Wi-Fi (W1, W2), paging speakers in zone 1 with an amplifier and paging cabinet (V11, V17), clocks (Z2, Z1), LENS (X1, X5, LENS IP head end), wireless locks (C1) with a gateway Block (M4, reach typed to 70 ft), two point-to-point radios (M9) aimed at each other, the Coverage Layer shown.
- Tray, J-hooks, a home run and conduit; a match line to B02; patching facts on cameras.
- Every set schedule on its Sheets (access, camera, cable, BOM, AV, LENS), the Door Schedule as a table on I02.
- Two recorded issues (0 Issued for Submittal, 1 Revised per comments), job number, submittal number, status Submitted, a PTP abbreviation, Chair hidden from the Legend.
- `plot check` passes; `plot job issue` printed 27 Arch D pages.

Then the revision pass: devices moved (`--by`, `--to`), a door's Typical changed, B5 renumbered to B4, a Sheet retitled, a Sheet duplicated to floor 3 and deleted, devices deleted (the rest renumbered), a Typical deleted, a Cable Type added and deleted, a second revision recorded, `undo`, `redo`, `undo`, `history`.

The recipe in `plot-for-agents.md` ("A whole job, start to finish") was replayed on a fresh job, command for command, and works.

## Looked at

- Issued PDF pages rendered with PyMuPDF and read: B01 (plan, bubbles, tray and home runs, match line, notes, marker, gateway circle, radio beam, revisions and stamp in the strip), G02 (MDF wall layout and rack), the cover. All read right.
- The job opened in the dev app (`scripts/cli-e2e-look.mjs`, desktop 1440 and phone 390): the cover, then B01 with its PDF, scale 3/32" = 1'-0", Devices, pathways and the coverage circle. No page errors.

## Gaps found and fixed

| # | Gap | Fix |
|---|---|---|
| 1 | No way to place a floor plan: `placeUnderlay` through `act` needs the PDF as base64 in JSON. | `plot sheet plan <job> <sheet> --file … [--page] [--printed] [--scale \| --fit] \| --remove`. Reads the page size and printed scale with pdf.js in Node. Replies with `plan.box`, `pointIn`, `drawingScale`. |
| 2 | No way to set the Drawing Scale. | `plot sheet scale … --from --to --length [--snap] [--pages this\|all]`. `sheet list` shows each plan's box and scale. |
| 3 | `device set --typical A7` failed when A7 was only in the library ("not in this Project"); `block add --typical M4` too. | `device add/set`, `block add`, `block typical` copy a library code in first. |
| 4 | `block find "wireless lock"` returned the clocks ("lock" inside "clock"). | Whole-word matching. |
| 5 | No command for a gateway's reach, a radio's beam or Aim at. | `plot device range` (shows coverage and gaps with no flags). |
| 6 | The M4 gateway counted as a wireless lock ("Wireless Lock Gateway"). | `partRole` reads a "wireless lock gateway" as the gateway. |
| 7 | No way to show the Coverage Layer (it starts hidden) or any Layer. | `plot sheet layer <job> <sheet> [<layer> --show\|--hide\|--lock\|--unlock]`. |
| 8 | `sheet notes` on a Sheet with notes failed; notes could not be read, added, edited or marked without ids nothing showed. | `sheet notes --list \| --add \| --edit N --text \| --delete N \| --marker N --at x,y`. |
| 9 | A typo flag (`--zoen`) was silently ignored. | Every command refuses a flag its usage does not name, and lists the ones it takes. A test holds every usage to the flags its code reads. |
| 10 | `device set` help did not list `--zone` and five other device fields. | Listed. |
| 11 | `sheet title --field bogus` wrote a bogus field and said "changed". Set-wide fields were not documented. | Refused with the field list; the summary says which fields are set-wide. |
| 12 | `job issue` said nothing about the gaps the desk's Issue lists. | Its reply carries `warnings`. |
| 13 | `undo` and `redo` replies listed every record in the job as changed. | Changes compare contents. |
| 14 | `undo --dry-run` and `redo --dry-run` really undid and redid. | They show what they would do. `job new/rename/issue`, `part save` and the renders refuse `--dry-run`. |
| 15 | `front add` on a job with A01 to A03 saved an empty undo step. | Refused with the Sheets it has. |
| 16 | The Door Schedule and Camera grid could only go on a Sheet in the desk; `schedule sheets` help listed 5 of 10 set schedules. | `schedule sheets <job> door --sheet I02 [--remove]`; usage lists all. |
| 17 | `spec presets maglock` found nothing (the wirings say "Magnetic Lock"). | Synonyms: maglock, REX, PTZ, AP, WAP, PIM. |
| 18 | A terminal edit naming a missing part said only "That part is not in this Typical". | Missing part, cable or terminal errors list the ones there are. |
| 19 | A riser or schedule Sheet made after the site and Systems Description were typed came out blank (Issue warned on C01). | They copy the set-wide lines like every other new Sheet. |
| 20 | Camera schedule sync said "is a Axis". | "an Axis". |

Tests: `test/agent-cli-e2e.test.ts`, `test/agent-cli-e2e-2.test.ts` (both on `test/agent-cli-kit.ts`), `test/range.test.ts`.

## Help against behavior

Every command was run with `--help`, with no words, and with only the job. Each prints its usage; each error says what to give. The unknown-flag check makes the usage the contract: a flag that works is in the usage, and one that is not is refused.

## Left, for Isaiah or later

- **Wireless locks take ACP door ports.** C1 doors land on the ACP like wired doors (`panel show` filled the AC42's four ports with them). Recommendation: a door whose Typical is a wireless lock lands on its gateway, not a panel port.
- **Radios on two Sheets cannot be aimed** (the desk says "Put both radios on one Sheet"). Between buildings that means a site plan with both. Recommendation: keep it; say so in the guide (done).
- ~~**Spec-fact warnings** (no back box, voltage, label, termination) on Devices whose Typical has no drawing yet (C1, M4, M9, AMP).~~ Done 2026-10-03: C1, M4, M8, M9 are drawn and the AMP Block takes V18 (`TYPICALS-GAPS.md`).
- **Wall layout equipment** beyond `closet wall` (moving a cabinet, adding a box) still goes through `act` with ids (`addEquipment`, `editEquipment`).
- `job issue` with `--dry-run` is refused rather than giving a page count without printing.

## Checks run

`npx tsc --noEmit` clean. `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 227 files, 2758 tests pass (3 skipped). `npm run test:walk`: 97 steps, 0 failures. `npm run site:build`: built.
