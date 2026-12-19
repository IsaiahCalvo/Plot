# UI audit, round 37

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 36's Left items 2 and 3 (History steps that still read as code or named both ways), then a fresh pass on an area no round had looked at closely: the Stencil's Libraries tab (the free plan symbols), its search and filters, and placing a symbol from it. Libraries is compared with Rayon's Blocks > Libraries (`docs/research/rayon-live-study.md` and its pictures in `docs/ui/build-v3/scroll-design-system/rayon-libraries-*.png`; Rayon itself is not on this VM), History with round 36's Layer names, and the words with `docs/ui/writing-rules.md`. Nothing printed changes, and the Legend layout is left to bughunt 34. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 37").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`). Driven by `scripts/audit-ui-37-look.mjs` at 1366 x 768, 1024 x 768 and 390 x 844 (touch), and 1440 x 900 for the bar's width: on C01's page card it locks and unlocks the page, hides a riser system, picks the main closet and takes the Sheet out of the set and back; on B01 it changes the cable rounding; then it reads History. On the Stencil it opens Libraries, searches "desk" and "zzqx", ticks a category, hovers a card, clicks one to arm it and presses Esc. No page errors at any size, and no sideways scroll at 390. The "before" History pictures ran the same build with round 36's `history.ts`. Server restarted after each edit; server and jobs folder deleted after.
- **Pictures** are in `round-37/`. `after-*` is after; `*-pair.png` shows before on the left (or top) and after on the right (or under) the red bar. `a*` History, `b*` Libraries.

## Round 36's Left list

| # | Round 36 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | Some History steps read as code: "Place Sheet Table", "Move Sheet Table" (also a resize), "Put Schedule On Sheets", "Lock Pages", "Update Pages", "Detach Page", "Set Floor Rule", "Set Main Closet", "Set Riser Systems", "Set Cable Rounding", "Set Mounting Height". | **Fixed.** Each says what changed: "Place the Camera Schedule on B01", "Move the Camera Schedule on B01" or "Resize …" when its size changed, "Put the Demolition List on" and the new Sheets, "Lock C01" (or "Lock 2 pages for Revision 2"), "Unlock C01", or "Update C01" when the page's card offered Update, "Detach C01", "Send 1st Floor to IDF 1" or "… back to the nearest closet", "Make IDF 1 the main closet", "Hide Video on the riser" or "Show …", "Round cable lengths to the nearest foot", "Set the card reader to 44 in" ("… 6 in above the door frame" for a REX). **Made by Claude.** | `document/plain-step-names.ts` (new, the approach of `layer-step-names.ts`), `document/history.ts` | `a-history-pair`, `after-a-history-1366`, `-1024`, `-390` |
| 3 | "Put Sheet in or out of the set", "Turn For Record on or off" and "Hide or show board" name both ways. | **Fixed.** "Take C01 out of the set", "Put C01 in the set" (the Sheet tab menu's own words), "Turn For Record on" or "off", "Hide board C on ACP-1-01", "Show board C …", and "Take out board D …" for a board you added. **Made by Claude.** | same | `a-history-pair` |
| 1, 4, 5 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel. | **Left**, as asked. | | |

## Fresh pass: the Stencil's Libraries tab

### Found and fixed

- **With Libraries open at 1366, the placing bar ran past both edges of the canvas.** Libraries widens the left panel to 522 px, as Rayon's does, which leaves the canvas 535 wide; the bar kept its 578, so its block mark sat under the panel, Done under the right rail, and "Loop" was cut to "Loo". The bar now fits the canvas there (519 wide, 8 px in from each edge) and stays 578 wherever the canvas has room (1024 with the panel closed, 1440). The phone's bar is unchanged. **Made by Claude.** (`styles/chrome.css`.) Picture: `b-armed-1366-pair`, `after-b-libraries-armed-1366`.
- **Arming a symbol toasted what the bar already said, and at 1024 the panel stayed over the plan.** Clicking a card put "Placing Bed, double. R turns it, Esc stops." in a toast above the bar's "Click the plan to place Bed, double · R turns it". A Block says it on the status line only, so the symbol now does too: "Click the plan to place Bed, double. R turns it, Esc stops." At 1024 the Libraries panel lies over the plan's left half; it now steps aside when a symbol is armed, as the Blocks panel does since review 8. **Made by Claude.** (`sheet/library-place.ts`.) Picture: `b-armed-1024-pair`, `after-b-libraries-armed-1024`.
- **A card's tip read "…or click then click the Viewport."** Now "Bed, double. Drag it onto the Viewport, or click it and then click the Viewport." The Blocks search's library hits say the same. **Made by Claude.** (`sheet/library-panel.ts`, `sheet/stencil-search.ts`.) Picture: `b-tip-pair`.

### Looked at and working

- **Against Rayon**: the panel is 522 px wide with a 139 px Category column (Rayon: about 523 and 139), the Blocks / Libraries tabs on top, a library picker beside the search box, cards on the soft fill with the name in 12 px and the real size under it in feet and inches (`after-b-libraries-1366`, `-1024`). At 1024 the panel lies over the canvas, as round 26 left it.
- **Search** filters as you type: "desk" leaves Desk, corner, Desk, corner 2, Table and Workstation (`after-b-libraries-desk-1366`). "zzqx" says "Nothing in the libraries matches “zzqx”." (`after-b-libraries-none-1366`). The caret stays in the field.
- **A category** ticks and leaves its 20 cards; on a phone the categories are chips in one scrolling row (`after-b-libraries-category-390`).
- **Esc** disarms the card, and the dock comes back. No card name is cut at any size.

## Gates

- `tsc`: clean.
- Full vitest, one worker, after merging bughunt 34: 4259 passed, 3 skipped, none failed (423 files). New: `test/ui-audit-37.test.ts` (each step's name both ways on the Sample School, no code-like name left in the list, the bar's width rules, the quiet arm and the panel stepping aside, the tip's words). `test/bughunt-1.test.ts` follows the bar's new min-width.
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.86 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **On a phone, the Stencil sheet shrinks when a search finds nothing**, so the search field drops about 240 px while you type (`after-b-libraries-none-390`). I recommend the sheet keep its height while a search is open.
3. **The category counts do not follow the search**: with "desk" typed, Furniture still says 20 while 4 cards show. Rayon shows no counts. I recommend counting what the search leaves.
4. **A few riser and height steps are still named from the action**: "Reset Mounting Height", "Set Sheet Building", "Move Riser Label", "Reset Riser Labels". I recommend the same plain names ("Put the card reader back on 42 in", "Move the MDF label on the riser").
5. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
6. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel**: left, as asked.
