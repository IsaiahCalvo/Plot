# Decision ledger, part 4: app-wide decisions from the chat, AGENTS.md and Linear

Statuses and sources as in part 1. Chat numbers are Isaiah's own messages, 2026-09-28 to 2026-10-02.

## Stencils (chat #20, #21, #26, #38–#45)

| # | Decision | Source | Status | Evidence |
|---|---|---|---|---|
| P1 | Copying maker art is fine; it is for internal drawings | chat #21 | Built | `scripts/typical-gen/extract-*.py`; vendor art outside the repo via `PLOT_VENDOR_ART` |
| P2 | Stencils are crisp vectors, transparent, never blurry | chat #22 | Built | No `<image>` or raster in 141 rendered typicals; test enforces it |
| P3 | No logos or wordmarks on stencils | chat (stencil rounds), summary #37 | Built | `f135227`; `test/vendor-art.test.ts` |
| P4 | One stencil per look: CD43, 43E, 53, 53E, 63, 63E share one; CM42/CM22; CB53E/CB53TE; 22/32 share | chat #26 | **Differs** | `dome-cd43` covers CD43/43E/53/53E, but stencil fixes round 3 (`cd73166`) split CD63/CD63-E back out as `dome-cd63`, "with the lens bracket's vertical lines", the very look Isaiah said he is not a fan of. `VERIFY.md` still says one drawing covers all six |
| P5 | Current products only; no outdated stencils | chat #26 | Built | No CB52/CB62 or other retired models in `products/verkada` |
| P6 | Better CH53, CY53 and two-lens art (Verkada's own drawings) | chat #38, #39, #26 | Built, not yet re-shown to Isaiah | `multi-ch53`, `dual-cy53` refitted from Verkada datasheet drawings; AUDIT-3 found extra lens rings on CH53, fixed in round 3 |
| P7 | A recessed strike is needed | chat #26 | Built | `assa-abloy/hes-1006`, `hes-9600` |
| P8 | Stencils from switches, APs and other gear EDC installs (Visio libraries) | chat #43–#45 | Built | vendor import (`docs/ui/build-v3/stencils/vendor-import.md`): APC, Fortinet and others |
| P9 | KAL-496: how a Visio stencil becomes Plot Blocks (grilling) | AGENTS.md, Linear | **Not built** as a decision | KAL-496 is Backlog with no comments; the import was built without the grilling round. See conflict C3 |

## Writing, spelling and voice

| # | Decision | Source | Status | Evidence |
|---|---|---|---|---|
| U1 | Every word the app shows follows `writing-rules.md` | chat #51 (2026-10-02) | **Differs** | Checker, link and issue words follow it. About 100 file-check errors still read "PLT Sheet Layer state is invalid" style, and they reach the user as the damaged-file tip in the Open list (`chrome-ui.ts:226-235`) |
| U2 | American spelling ("color") | chat #25 | Built | See T29 |
| U3 | App name "Plot", not "Eastern DataComm Plot"; Plot is not EDC-specific | chat #21 | Built | `index.html` title "Plot"; EDC stays only in the title-block template |

## Desk and UX (chat #2–#11, KAL-497, KAL-498)

| # | Decision | Source | Status | Evidence |
|---|---|---|---|---|
| D1 | Rayon parity for chrome; Lucide icons; Plot's features | chat #2, AGENTS.md | Building (KAL-498 In Progress) | `docs/ui/rayon-parity-audit.md`, `tokens.css` |
| D2 | One wheel rule: scroll pans, pinch or Ctrl+wheel zooms, inside and outside the Viewport | chat #6 | Built | KAL-498 comment 2026-09-28 |
| D3 | Click or double-click outside, Done or Esc leaves the Viewport | chat #6 | Built | same |
| D4 | Vertex editing on polylines and polygons | chat #6 | Built | `vertex-edit.ts` |
| D5 | Viewport highlight on the Viewport only; the PDF never paints over its border | chat #7 | Built | `viewport-frame.ts` |
| D6 | Add, remove and drag-reorder Sheets; undo and redo everywhere | chat #8 | Built | `sheet-delete.ts`, `history.ts` |
| D7 | Scrollbars match Rayon everywhere | chat #9 | Built | `scroll-area.ts`, design-system guard test |
| D8 | Open-source engines, not hand-built kernels (Survey, draw.io, LibreCAD, Jspreadsheet) | chat #6, AGENTS.md | Built | Jspreadsheet CE, pdf-lib, polygon-clipping |

## Agent-native, view cones, research (chat #41, #48–#52)

| # | Decision | Source | Status | Evidence |
|---|---|---|---|---|
| N1 | An agent can add, revise, move and check anything in a job | chat #52 | Built, with one gap | `bin/plot.mjs` (60+ commands), `.claude/skills/plot`; gap: A1 above (`job new` has no front Sheets) and T5 |
| N2 | An agent can take on a new system alone: research, stencil, parts, typical | chat #52 | Building: v4b/agent-native | `plot-new-system` skill; proof logs for HALO 3C, Verkada TD63, Algo 8301 |
| N3 | Agents on every part of the set in parallel, plus linking between them | chat #52 | Built / Building | nine v4 branches merged; six v4b branches open |
| N4 | View cones: infrastructure only, vendor-neutral, from the camera's Typical, turnable | chat #41, #42 | Built, off by default | `view-cones.md`; `view-cone-*.ts` |
| N5 | Study EDC's real projects in ClickUp for the systems and hardware used | chat #48, #49 | Built (research) | ClickUp findings cited in the typical-gen question docs |

## Process rules (AGENTS.md "Learned User Preferences")

| # | Decision | Status | Evidence |
|---|---|---|---|
| M1 | Prove each slice in the app, desktop and phone width, not only `npm test` | Built in reports | every v4 and v4b REPORT lists a walk and screenshots |
| M2 | Playwright walks use a throwaway jobs root, never OneDrive | Built | `scripts/lib/walk-env.mjs`; integration used scratch roots |
| M3 | Bugs Isaiah reports get fixed directly | Built | B4 short, REX-on-lock demo dropped (circuit-tracing "Bugs found") |
| M4 | KAL-495: Isaiah's real-job test of v1 | **Not built** | Backlog, `ready-for-human`; waits on Isaiah |

## Linear (read 2026-10-02 through the Linear connector)

KAL-494 children: KAL-495 Backlog, KAL-496 Backlog (no comments), KAL-497 In Progress, KAL-498 In Progress (two progress comments), KAL-499 Backlog (wall photo, from G3). No grilling comments hold decisions beyond the repo docs.
