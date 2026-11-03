# Decision ledger, part 3: the set beyond typicals

Front of the set, risers, wall fields, panel layouts, schedules, model linking and floor plans. Statuses and sources as in part 1. "v4b/x" means the branch `origin/plot-v4b/x`, still being built; its new tests pass and `tsc` is clean on every v4b branch (run 2026-10-02).

## Front of the set (`front-of-set-decisions.md`, 2026-09-30; chat #15, #17)

| # | Decision | Status | Evidence |
|---|---|---|---|
| A1 | New Project starts with A01 Cover, A02 Legend, A03 Drawing List | **Differs** | Desk: yes (`main.ts:4447`). Agent path: `plot job new` makes a job with 0 Sheets; no v4b branch fixes it |
| A2 | Legend and Drawing List may share one Sheet; two by default | Built | `setFrontCombine`, `withCombinedFront` |
| A3 | Legend lists only symbols placed; add or hide a row | Built | `front-data.ts:105` |
| A4 | Revisions belong to the whole set | Built | `revisions.ts`, issue record |
| A5 | Issue records revision, description, basis line and Sheets sent | Built | Issue dialog fields; front-of-set walk |
| A6 | Drawing List: one column per issue, X per Sheet sent | Built; cloud on newest column in v4b/front-of-set | `front-layout-list.ts` |
| A7 | Job number only when real; typed once; prints on the cover **and the title block** | **Differs** | Cover prints it (`front-layout-cover.ts:27`); no title block field anywhere, also not on v4b/front-of-set. See conflict C2 |
| A8 | Submittal number optional; blank does not print | Built | `front-data.ts:66` |
| A9 | Set-wide notes in a numbered Notes frame on the cover; no General Notes Sheet | Built | cover leaves the bottom for Notes (`front-layout-cover.ts:10`) |
| A10 | Status pick list Submitted, For Record, As Built, None, Custom (Custom becomes a text box) | Built; status word in every strip in v4b/front-of-set | `front-matter.ts:8`, `front-panel.ts:41` |
| A11 | Abbreviations from one master list; print only those used; one-offs allowed | Built | `abbreviations.ts` |
| A12 | Legend carries the cable-types table | Built | `front-layout-legend.ts` |
| A13 | Type site, address and Systems once for every title block (report question 1) | Building: v4b/front-of-set | report 2 "Title facts" |
| A14 | PDF named by revision, older ones kept (workflow-ux question 2) | Building: v4b/front-of-set | report 2 "PDF names" |

## Risers (`riser-decisions.md`, 2026-09-30)

| # | Decision | Status | Evidence |
|---|---|---|---|
| R1 | More than one Closet gets a riser in Section C; since Nov 3 also one Closet with Devices placed (ClickUp rebuilds S13/S16/S27) | Built | integration E2E built C01 with MDF + IDF 1 |
| R2 | Riser generated; his labels and Shapes survive regeneration | Built; label drag in v4b/risers | `f17c3e3` |
| R3 | Closet is its own thing on the Project | Built | `Project.closets` (model-linking) |
| R4 | Home closet: floor rule, group override, device override; override shows, one action clears | Built; home-run closet fix in v4b/risers | `homeClosetOf`, `setHomeCloset`; building-aware fix pending (integration "Left open") |
| R5 | Each kind has a default cable; the Typical's wins | Built | `syncDeviceLinks` |
| R6 | Groups show "C-4-01 thru C-4-04" with gaps | Built | `riser-words.ts:35` |
| R7 | IP devices left, access control right | Built | riser report |
| R8 | One combined riser; a filter hides a system | Built | `setRiserSystems` |
| R9 | No generated system diagram; ship a starter sheet he arranges | **Not built** | No starter sheet in any branch. Nobody owns it |
| R10 | Patching Schedule grouped by Closet, header row per Closet | Building: v4b/risers | `5168d92` |
| R11 | Arch D full size; half-size prints 11x17; one size per set | **Differs** | Arch D built. No half-size (11x17) print option in any branch. Nobody owns it |

## Wall fields, racks, panel layouts (`wall-fields-and-racks-decisions.md`, 2026-10-01; chat #26)

| # | Decision | Status | Evidence |
|---|---|---|---|
| G1 | Unknown closets print "Existing conditions, field verify" with only EDC's gear | Built | `wall-fields/columns.ts:86` |
| G2 | Panel layouts: Verkada, i-PRO, LENS | Built (LENS names only, "to be confirmed") | `panel-layout/` |
| G3 | Photo of a wall to a look-alike wall field: later, in Linear | Built as a ticket | KAL-499, Backlog |
| G4 | Letters G (walls, racks) and H (panel layouts) | Built | integration E2E G01, H01, H02 |
| G5 | Four to six layouts per Arch D sheet | Built (four) | wall-fields report |
| G6 | Real sizes; printed scale "None" with dimensions | Built | wall-fields report |
| G7 | Each rack item by others or by EDC, with maker and model | Built | `draw-tables.ts:17` |
| G8 | 24-port patch panels around 48-port switches | Built | `wall-fields/gear.ts` |
| G9 | Equipment list from NetBox plus EDC's usual parts | Built | `wall-fields/catalog.ts:2` |
| G10 | One wall layout per room, generated | Built | – |
| G11 | Every wall layout carries the amps table | Built | wall-fields report |
| G12 | Rack faces as plain labeled bars | Built | `draw-rack.ts` |
| G13 | A panel on the plan is the same Device on wall layout, riser and schedules | Building: v4b/closets | HEAD: G picks two AC42s for 5–8 doors, H picks one AC62 (`panel-layout/build.ts:77` vs `wall-fields/gear.ts:64`); v4b/closets shares one model |
| G14 | Enlarged closet plans at 1/2" = 1'-0" as a second zoomed Viewport | **Not built** | A Sheet has one Viewport; no branch adds one. Nobody owns it |
| G15 | Panel layouts Q1–7 (`panel-layouts.md`) | Built per `defaults.md` | Q5 differs from the standing recommendation: Verkada gets a termination table though the question recommended skipping it, without Isaiah's word |

## Schedules, model linking, floor plans

| # | Decision | Status | Evidence |
|---|---|---|---|
| S1 | Unified Patching Schedule, Excel next to the PLT plus Arch D sheets in the PDF, 21 rows a sheet (v1) | Built | `patching.ts:13`; `xlsx.ts` |
| S2 | Access, Camera, Cable, AV, BOM schedules from the model, on Sheets, in step with the plan | Built; closets and pathway lengths in v4b/schedules | `set-schedules/` |
| S3 | Model linking: one truth for Devices, cable runs, ends, closets, equipment | Built | `src/document/links/`, `test/links/` |
| S4 | Second run of one code ends "-2" | Built (recommendation) | model-linking, schedules reports |
| S5 | Floor plan bubbles touch the Device or take a leader; draggable tags; pathways; match lines | Built; print polish in v4b/floor-plans | floor-plans report |
| S6 | Text on dark or color underlays gets a white back | Built | `text-background.ts`, `halo.ts` (chat #7) |
| S7 | Home run closet uses the job's closets, not "IDF-1" | Building: v4b/risers | `home-run-closet.ts` |
