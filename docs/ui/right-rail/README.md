# Right rail, before and after (2026-10-07)

The rail had too much in it and scrolled without saying so. Now it has one job (the thing you picked, or this page), and it never scrolls on a 1366 x 768 laptop or anything bigger. `npm run test:rail` checks every state below and fails if one scrolls. Audit: `docs/research/right-rail-audit.md`. Research: `docs/research/right-rail-research.md`. Rulings: `docs/spec/v2/typicals-decisions.md`, "Right rail redesign".

- `before/`: the audit's pictures at 1440 x 900 (`shot-*.png`, with `-bottom` where the rail had to be scrolled to see the rest), and the side-by-side worst cases.
- `after/rail-1366/`: the rail in every state at 1366 x 768, from `npm run test:rail -- --shots <dir>`.
- `after/`: the whole window at 1440 x 900 and 390 wide, with each new door open (More, the Project window, Tool sets on the dock, the Legend rows window, Search), from `node scripts/rail-look.mjs`.

## Height of the rail's contents at 1366 x 768

The rail's body shows 679 px at this size. Before, anything over 679 px scrolled.

| State | Before | After |
|---|---|---|
| Floor plan B01, nothing picked | 1618 | 369 |
| Floor plan B01, Viewport mode, nothing picked | 1588 | 369 |
| Card reader CR-1-01 | 1202 | 595 |
| Camera C-1-02 | 1608 | 647 |
| WAP-1-01 | 1216 | 398 |
| Switch SW-1-01 | 1080 | 364 |
| Access panel ACP-1-01 | 1495 | 636 |
| Several Devices (3) | 617 | 296 |
| Three pole cameras, B02 (follow-up) | none | 405 |
| Pole camera, Typical set by hand, B02 (follow-up) | none | 663 |
| Line tool armed | 336 | 143 |
| Wall tool armed | 109 | 109 |
| A Wall picked | 482 | 430 |
| Title block mode, B01 | 2213 | 611 |
| Line shape (B02) | 420 | 368 |
| Text or Callout (B02) | 485 | 467 |
| Cover A01 | 1547 | 637 |
| Legend A02 | 2975 | 600 |
| Drawing List A03 | 1529 | 572 |
| Riser C01 | 1368 | 394 |
| Schedule D01 | 1129 | 360 |
| Detail G01 | 1147 | 424 |
| Detail G02 | 1143 | 342 |
| Cable Schedule G04 | 1258 | 360 |
| BOM G06 | 1145 | 376 |
| ACP Schedule I01 | 1145 | 376 |
| Door Details L01 | 1323 | 538 |
| Camera Schedule N01 | 1129 | 360 |
| Camera Detail O01 | 1275 | 424 |
| Network Detail T01 | 1143 | 374 |
| Device picked from a schedule row (N01) | 1499 | 647 |
| Title block mode, N01 | 1724 | 611 |

States that scrolled: 24 of 31 before, none after. "Before" heights are the audit's (they do not change with the window); "after" heights are measured by `npm run test:rail`.
