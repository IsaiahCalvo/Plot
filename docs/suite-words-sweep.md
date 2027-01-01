# Suite words on screen (KAL-592)

Plot's screen text moves to the Kal Voe suite words. Only words a person reads change. Code, stored files and the command line keep their old words until the rename audit (KAL-574).

## What changes

Text a person reads in the desk or in what Plot writes out:

- labels, buttons, menus, tabs, tooltips (`tip(...)`, `aria-label`, `placeholder`), dialog and panel text, empty states;
- status lines, toasts, confirm prompts, error messages shown to the user (including "… is damaged" open errors);
- Undo / Redo step names;
- Schedule and table column headings, Excel and CSV export headings;
- printed PDF words: page labels, Drawing List, Legend headings, title block field labels.

## What does not change

- identifiers, types, function and file names, CSS classes, `data-*` attributes, element ids;
- stored JSON keys and values, action `type` strings, saved ids;
- the agent command line (`src/agent`, `bin/`, `src/cli`): command names, flags, help and reply text stay as they are;
- comments (fix only the comment beside a string you changed if it would now mislead).

## Word map

| Old (screen) | New (screen) | Notes |
| -- | -- | -- |
| Sheet / Sheets | Page / Pages | "Add Sheet" → "Add Page", "Duplicate Sheet" → "Duplicate Page", "Sheet in Set" → "Page in Set", "Patching Sheet" → "Patching Page". A manufacturer **cut sheet**, an Excel **worksheet** and **sheet metal** stay. |
| Template (paper + title block a Page is born from) | Layout | |
| Stencil (the left panel of Categories and Blocks) | Template | |
| Shape (a drawn thing that is not a Device) | Annotation | Plain-English "shape" (the shape of a room) stays. |
| Zone (a named room found inside Walls) | Location | "Zone divider" → "Location divider". **Paging zone, intrusion/alarm zone, fire zone, time zone stay "zone".** |
| Device / Devices | Block / Blocks | Anything dropped is a Block. "IP Device" → "IP Block", "Find a Device" → "Find a Block". Where a sentence names both the drop and its library entry, reword so it reads cleanly ("Swap this Block for another", "this Block's symbol"), never "Block's Block". |
| Marker (triangle + number) and Note (numbered entry it points at) | Keynote | The Notes frame is "Keynotes". **General Notes, cell notes, a Callout and a Text box stay.** |
| Building floor | Floor | |

Keep each word's capital where the old one had it (Page, Block, Annotation, Location, Keynote, Layout, Template).

## Old files and old words still work

- Any reader that matches words a person or Excel typed must take both the old and the new word: Excel / paste column headings ("Sheet" and "Page", "Device" and "Block", "Zone" and "Location"), CSV headings, typed searches.
- A default name Plot makes for a new thing uses the new word ("Page B02"). Anything that recognizes a stock name (Duplicate keeping a typed name, auto titles) must accept both "Sheet B02" and "Page B02".
- Saved files never change shape.

## Checks

- `npx tsc -p tsconfig.json --noEmit` is clean.
- Update test expectations to the new words; run every test file that names a string you changed (`grep -rl "<old string>" test`), plus `test/american-spelling.test.ts`.
