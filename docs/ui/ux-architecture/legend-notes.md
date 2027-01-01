# Legend (A02) and notes

**In short:** the Legend is a good model of "generated page with his edits on top": Plot lists only what the job uses, and he hides or adds a row, and those choices survive every change. Notes are the opposite: hand lists per Sheet, with Markers pointing at them. The gaps are where the two meet: general notes that copy a Sheet number once and go stale, cable facts edited far from the Legend that prints them, and no company list of standard notes.

## 1. What drives it today

| Part | Comes from | Edited where |
|---|---|---|
| Symbols | Blocks with a placed Device (`front-data.ts`), words from the Block (`plan-symbols.ts`, `modelOf`) | Right panel on A02: press a row to show or hide (`front.legendHidden`, `legendAdded`); `plot front legend <job> C hide` |
| Abbreviations | Company master list (`abbreviations.ts`) filtered to codes the set uses, plus one-off codes | Right panel on A02: Code and Meaning; `plot front abbreviation` |
| Device Labeling box | The Series' tag grammar (`front-data.ts`) | Not editable here; the tag grammar cannot be edited in the app yet (workflow map, step 4) |
| Cable Types table | Cable Types any Device or Typical uses (`front-data.ts` line ~154) | Typicals pane, "Cable Types" list; `plot cable add|edit|delete` |
| Typicals table | The job's Typicals and the detail Sheet each lands on | Typicals pane; `plot typical edit` |
| Sheet Notes frame | `sheet.notes` (`notes.ts`), one per Sheet, page space | Notes pane, the frame on paper; `plot sheet notes` |
| Markers | `sheet.markers`, each points at a note number | Drawn in the Viewport; `sheet notes --marker` |
| General notes on a new plan | `general-notes.ts`, three fixed sentences | Like any Notes frame once placed |

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Legend: works. General notes: placed once on a new floor plan, with the riser's Sheet number typed into note 3 at that moment. | Legend: same. Notes: a note can hold a live reference ("See {riser}") that prints the current drawing number, so renumbering never leaves "See C01" pointing at a page that moved. |
| **From scratch** | Notes: yes, any Sheet, any words. Legend: no blank legend; the generated one is the only kind. | Notes: add a **company notes library** (like the EDC Typicals library, saved in the jobs root) so his standard notes ("Field verify all existing conditions") drop in by name. Legend: no blank one needed. |
| **Modify** | Legend: hide or add a row, add or hide an abbreviation. Cannot reword a symbol row or reorder rows. Notes: full editing; renumbering updates Markers. | Legend: allow a **row override** (his words for a symbol, his order), stored by Block id like `legendHidden` today, shown with a "set by hand" dot and a reset. This is the general override store (README). |
| **AI-pointed** | `front show`, `front legend`, `front abbreviation`, `cable add|edit`, `sheet notes --add|--edit|--marker`. | Same, plus `plot notes library list|add` and `plot front legend <job> C --words "Fixed dome camera"` for the row override. |

## 3. Navigation and flow

- Legend rows should link out: a Symbol row to the Devices of that Block (selects them, "20 placed" is already counted); a Cable Types row to that Cable Type in the Typicals pane; a Typicals row to its detail Sheet.
- **Edit once, shows everywhere:** a Cable Type's description prints on the Legend, in the Cable Schedule, in the typical's wiring and on the riser callouts. It is edited only in the Typicals pane. The Legend's right panel should show the Cable Types table as an editable table (same component as schedules, README) so he edits it where it prints.
- A Marker on a plan should show its note's words on hover, and the Notes pane should list which Sheets carry Markers for each note.

## 4. Tables

Three tables print on the Legend (Abbreviations, Cable Types, Typicals). Abbreviations are edited as a list in the right panel; Cable Types as a list in the Typicals pane; Typicals not at all here. Under the target, Cable Types and Abbreviations open in the shared table component (sort, paste from Excel, fill-down), because Isaiah keeps a company cable list in Excel.

## 5. Gaps found while walking it

1. **General note 3 freezes a Sheet number.** `generalNoteTexts` writes "See C01 for the riser…" when the plan is made. If the riser arrives later the note says "See the riser…"; if risers renumber it still says C01.
2. **Cable Types are edited in the Typicals pane**, three clicks from the Legend that prints them. The Legend's right panel lists Symbols and Abbreviations only.
3. **Legend symbol words cannot be changed.** A symbol row reads from the Block. Renaming the Block is the only route, and that changes the Stencil too.
4. **Device Labeling box follows a tag grammar he cannot edit** (waits on the Visio stencil grilling, KAL-496).
5. **No company notes list.** Each job retypes standard notes, or copies a Sheet.
6. **Legend subtype marks** ("T: P-Panic; R-Door Release") are deferred until plan symbols carry subtype letters (Schneider fidelity, round 3).

## Target for this page

- Recipe `legend` (exists, `front-layout-legend.ts`). Page key: `legend`.
- Overrides keyed `legend/symbol/<blockId>`: `{ hidden?, words?, order? }`; `legend/abbr/<code>`: `{ hidden?, meaning? }`. The two lists on `FrontMatter` migrate into this.
- Notes gain a token form for live references (`{sheet:riser}`, `{sheet:typical:A1}`), resolved at draw and print time, stored as the token.
- CLI: as above, plus `page show A02` listing every row with its source and any override.
