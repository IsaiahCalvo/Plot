# UI audit, round 39

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 38's Left item 2 (the phone's File drawer left open behind the Issue dialog), then a fresh pass on an area no round had looked at closely: printing one page. That is Issue's Page range set to a single page, and Print this draft on a draft's page card and in the Sheet menu. Round 28 typed a bad range once; no round had looked at what the range says about the pages it prints. Compared with Rayon's export (`docs/ui/rayon-parity-audit.md`, "Import / export"; Rayon is not on this VM) and with the Schneider guide's Drawing List, which names each page by its drawing number. Words checked against `docs/ui/writing-rules.md`. Nothing printed changes. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 39").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School and its "Messy" copy (`scripts/audit-ui-38-job.ts`: B02 out of the set, four Devices with TBD Typical and Cable). Driven by `scripts/audit-ui-39-look.mjs` at 1366 x 768, 1024 x 768 and 390 x 844 (touch). On the phone it opens each File drawer row that opens a dialog (Issue a PDF, About Plot, Open another job, New Project), measures the drawer, then presses Esc once. Then it opens Issue, picks Page range, and types 3 to 3, a blank From, 40 to 40, 5 to 2 and 2 to 4, reading the line beside Cancel and the Lock row each time. Then it opens B02 and presses Print this draft on its page card (on the phone, Layers > Properties) and opens B02's Sheet menu. No page errors at any size, and no sideways scroll at 390. The "before" pictures ran the same script on round 38's code. Server restarted after each edit; server and jobs folder deleted after.
- **Pictures** are in `round-39/`. `after-*` is after; `*-pair.png` shows before on the left (or top) and after on the right (or under) the red bar. `a*` File drawer, `b*` Page range, `c*` Print this draft. `scripts/audit-ui-39-pairs.py` makes the pairs.

## Round 38's Left list

| # | Round 38 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | On a phone, the File drawer stays open behind the Issue dialog, and its edge shows at the dialog's left side. | **Fixed.** Opening Issue closes the drawer first, as About Plot already did. New Project and Open another job had the same fault and close it too. The drawer also took the first Esc: one press closed the drawer and left the dialog open. Now one Esc closes the dialog. Save now and Rename open no dialog, so the drawer stays. **Made by Claude.** | `main.ts` | `a-drawer-issue-390-pair`, `a-drawer-new-390-pair`, `after-a-drawer-issue-390`, `after-a-drawer-open-390` |
| 1, 3, 4 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel, floor-change renumbering. | **Left**, as asked. | | |

## Fresh pass: printing one page

### Found and fixed

- **A page range did not say which Sheets it prints.** Typing 3 to 3 read "1 Sheet on 11x17 in one PDF." Page 3 is A03, but nothing on screen said so, and with drafts left out the page number and the drawing number drift apart. The line now names them first: "A03: 1 Sheet on 11x17.", or "A02 to B01: 3 Sheets on 11x17." It updates as you type. "In one PDF" is dropped for a range so the line still fits beside Cancel and Issue PDF at 1366 and 1024. The Whole set line is unchanged. **Made by Claude.** (`sheet/print-ui.ts`.) Pictures: `b-range-one-1366-pair`, `after-b-range-one-1366`, `-1024`, `-390`.
- **A range Issue would refuse read as if nothing was wrong.** A blank From or 40 to 40 read "That range has no Sheets in it." Typing 1 to 40 read "23 Sheets on 11x17 in one PDF.", and then Issue PDF refused it as past the last Sheet. The line now says what to type: "Type pages from 1 to 23." for a blank, a 0 or a page past the end, and "Type the lower page first." for 5 to 2. These are the same checks Issue makes, so the line and Issue PDF now agree. **Made by Claude.** (`sheet/print-ui.ts`.) Pictures: `b-range-past-1366-pair`, `b-range-empty-390-pair`.
- **The Lock row counted the whole set for a one-page range.** With 3 to 3 it read "Lock the 22 pages Plot draws that go out", but Issue locks only the pages in the range. It now counts the range's own pages as you type ("Lock the 2 pages …" for 2 to 4). If the range has no page Plot can lock, the row hides. For one page it reads "Lock the page Plot draws that goes out"; before, it said "go out". **Made by Claude.** (`sheet/print-ui.ts`.)

### Looked at and working

- **Print this draft**, at all three sizes. On B02's page card it sits under the grey draft note. While it prints, the status line says "Printing B02 as a draft" and Issue greys out. It then downloads "Messy B02 Draft.pdf" and says "Printed B02 as a draft · Messy B02 Draft.pdf" with Open PDF (`after-c-draft-done-1366`, `-390`, `after-c-draft-card-1024`). The Sheet menu offers the same item under In the set, and only for a draft.
- **The phone's Issue dialog**: the From and To boxes sit side by side under their label, and the line and the buttons stay pinned at the foot (`after-b-range-one-390`).

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4295 passed, 3 skipped, none failed (431 files). New: `test/ui-audit-39.test.ts`. It covers: the three dialogs closing the drawer; a range naming its Sheets; the line for a blank, past-the-end or reversed range; the page numbers and lockable flags on the dialog; and the Lock count and wording for a range.
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.86 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **Print this draft stays pressable while it prints.** A second press does nothing, while Issue greys out. I recommend greying it out too while Plot is busy. That needs the page card to know when Plot is busy.
3. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
4. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel, floor-change renumbering**: left, as asked.
